// Integración: módulo bd (backups y purga total) contra la app Express real y una BD SQLite
// de pruebas aislada. No se prueba restaurarBackup porque invoca process.exit(0) tras cerrar
// la conexión y reemplazar el archivo de BD: terminaría el proceso de pruebas, por lo que no
// es verificable de forma segura en este contexto (se documenta en lugar de testearse).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const bcrypt = require('bcrypt');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_bd_');

const { cerrar, ejecutar, obtener, listar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial, rutaBackups } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let adminCliente;
let vendedorCliente;
const VENDEDOR_EMAIL = 'vendedor-bd-prueba@motoplanet.test';
const VENDEDOR_PASSWORD = 'ClaveVendedorPrueba123';

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  adminCliente = crearClienteConCookies(urlBase);
  vendedorCliente = crearClienteConCookies(urlBase);
  await adminCliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const hash = await bcrypt.hash(VENDEDOR_PASSWORD, 10);
  await ejecutar(
    `INSERT INTO usuarios_admin (nombre, email, password_hash, rol_id)
     VALUES ('Vendedor BD Prueba', ?, ?, (SELECT id FROM roles WHERE nombre = 'vendedor'))`,
    [VENDEDOR_EMAIL, hash]
  );
  await vendedorCliente.post('/api/admin/auth/login', { email: VENDEDOR_EMAIL, password: VENDEDOR_PASSWORD });
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('generar backup dos veces el mismo día reemplaza el archivo (un solo archivo en el listado)', async () => {
  const primero = await adminCliente.post('/api/admin/bd/backups');
  assert.strictEqual(primero.status, 201);
  assert.ok(primero.json.datos.archivo.match(/^motoplanet_\d{4}-\d{2}-\d{2}\.db$/));

  const segundo = await adminCliente.post('/api/admin/bd/backups');
  assert.strictEqual(segundo.status, 201);
  assert.strictEqual(segundo.json.datos.archivo, primero.json.datos.archivo);

  assert.strictEqual(fs.readdirSync(rutaBackups).length, 1);
});

test('listar backups devuelve el array con el backup generado', async () => {
  const r = await adminCliente.get('/api/admin/bd/backups');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.datos.length, 1);
  assert.ok(r.json.datos[0].archivo);
  assert.ok(typeof r.json.datos[0].tamanio === 'number');
});

test('rol vendedor recibe 403 en backups y purgar', async () => {
  const listado = await vendedorCliente.get('/api/admin/bd/backups');
  assert.strictEqual(listado.status, 403);

  const crear = await vendedorCliente.post('/api/admin/bd/backups');
  assert.strictEqual(crear.status, 403);

  const purgar = await vendedorCliente.delete('/api/admin/bd/purgar');
  assert.strictEqual(purgar.status, 403);
});

test('purgar con confirmación incorrecta responde 400 (sin borrar datos)', async () => {
  const antes = await obtener('SELECT COUNT(*) AS total FROM categorias');
  assert.ok(antes.total > 0);

  const respuesta = await fetch(`${urlBase}/api/admin/bd/purgar`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: await cookieDeAdmin() },
    body: JSON.stringify({ confirmacion: 'texto incorrecto', password: adminInicial.password }),
  });
  assert.strictEqual(respuesta.status, 400);
  const json = await respuesta.json();
  assert.strictEqual(json.codigo, 'CONFIRMACION_INVALIDA');

  const despues = await obtener('SELECT COUNT(*) AS total FROM categorias');
  assert.strictEqual(despues.total, antes.total);
});

test('purgar con contraseña incorrecta responde 401 (sin borrar datos)', async () => {
  const antes = await obtener('SELECT COUNT(*) AS total FROM categorias');
  assert.ok(antes.total > 0);

  const respuesta = await fetch(`${urlBase}/api/admin/bd/purgar`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: await cookieDeAdmin() },
    body: JSON.stringify({ confirmacion: 'ELIMINAR TOTAL', password: 'clave-incorrecta' }),
  });
  assert.strictEqual(respuesta.status, 401);
  const json = await respuesta.json();
  assert.strictEqual(json.codigo, 'CONTRASENA_INVALIDA');

  const despues = await obtener('SELECT COUNT(*) AS total FROM categorias');
  assert.strictEqual(despues.total, antes.total);
});

test('purgar con confirmación y contraseña correctas elimina los datos operativos y conserva categorías, usuarios y datos de la empresa', async () => {
  const conteoPreservadoAntes = {};
  for (const tabla of ['categorias', 'subcategorias', 'sedes', 'tienda']) {
    const { total } = await obtener(`SELECT COUNT(*) AS total FROM ${tabla}`);
    conteoPreservadoAntes[tabla] = total;
    assert.ok(total > 0, `la tabla ${tabla} debería tener datos sembrados antes de purgar`);
  }
  const usuariosAntes = await listar('SELECT id, email FROM usuarios_admin');
  assert.ok(usuariosAntes.length >= 2, 'debería haber al menos el admin y el vendedor sembrados');
  const rolesAntes = await listar('SELECT nombre FROM roles');

  const respuesta = await fetch(`${urlBase}/api/admin/bd/purgar`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: await cookieDeAdmin() },
    body: JSON.stringify({ confirmacion: 'ELIMINAR TOTAL', password: adminInicial.password }),
  });
  assert.strictEqual(respuesta.status, 200);
  const json = await respuesta.json();
  assert.ok(json.mensaje);

  const tablas = [
    'marcas', 'colores', 'productos', 'producto_colores',
    'producto_variantes', 'producto_imagenes', 'promociones', 'eventos', 'hero_slides',
    'inventario', 'movimientos_inventario', 'contactos', 'ventas', 'venta_items',
    'cajas', 'medios_pago', 'guias_tallas',
  ];
  for (const tabla of tablas) {
    const { total } = await obtener(`SELECT COUNT(*) AS total FROM ${tabla}`);
    assert.strictEqual(total, 0, `la tabla ${tabla} debería quedar vacía`);
  }

  for (const tabla of ['categorias', 'subcategorias', 'sedes', 'tienda']) {
    const { total } = await obtener(`SELECT COUNT(*) AS total FROM ${tabla}`);
    assert.strictEqual(total, conteoPreservadoAntes[tabla], `la tabla ${tabla} debería conservar sus datos`);
  }

  const usuarios = await listar('SELECT * FROM usuarios_admin');
  assert.strictEqual(usuarios.length, usuariosAntes.length);
  assert.ok(usuarios.some((u) => u.email === adminInicial.email.toLowerCase()));
  assert.ok(usuarios.some((u) => u.email === VENDEDOR_EMAIL.toLowerCase()), 'el vendedor sembrado debería seguir existiendo tras la purga');

  const roles = await listar('SELECT * FROM roles');
  assert.strictEqual(roles.length, rolesAntes.length);
  assert.ok(roles.some((r) => r.nombre === 'administrador'));
  assert.ok(roles.some((r) => r.nombre === 'vendedor'));
});

// Helper: obtiene la cookie de sesión actual del adminCliente (ya autenticado en test.before)
// reutilizando una petición simple que no la invalida.
async function cookieDeAdmin() {
  const r = await adminCliente.get('/api/admin/auth/yo');
  assert.strictEqual(r.status, 200);
  // La cookie ya la gestiona crearClienteConCookies internamente; para fetch crudo
  // necesitamos su valor, así que reautenticamos directo con fetch y devolvemos su set-cookie.
  const login = await fetch(`${urlBase}/api/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: adminInicial.email, password: adminInicial.password }),
  });
  const setCookie = login.headers.get('set-cookie');
  return setCookie.split(';')[0];
}
