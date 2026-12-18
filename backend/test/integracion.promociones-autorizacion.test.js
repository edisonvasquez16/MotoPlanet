// Integración: flujo de autorización de promociones con pérdida (precio_costo/precio_venta,
// estado de promociones, visibilidad pública y seguridad de rol en /autorizar).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const bcrypt = require('bcrypt');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_promos_');

const { cerrar, ejecutar, obtener, listar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let adminCliente;
let vendedorCliente;
let productoId;
const VENDEDOR_EMAIL = 'vendedor-prueba@motoplanet.test';
const VENDEDOR_PASSWORD = 'ClaveVendedorPrueba123';

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  adminCliente = crearClienteConCookies(urlBase);
  vendedorCliente = crearClienteConCookies(urlBase);
  await adminCliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  // Crea un usuario vendedor directo en BD (más simple que pasar por el CRUD de usuarios para este test)
  const hash = await bcrypt.hash(VENDEDOR_PASSWORD, 10);
  await ejecutar(
    `INSERT INTO usuarios_admin (nombre, email, password_hash, rol_id)
     VALUES ('Vendedor Prueba', ?, ?, (SELECT id FROM roles WHERE nombre = 'vendedor'))`,
    [VENDEDOR_EMAIL, hash]
  );
  await vendedorCliente.post('/api/admin/auth/login', { email: VENDEDOR_EMAIL, password: VENDEDOR_PASSWORD });

  // Producto de prueba con costo y venta conocidos: costo 100000, venta 150000
  const categoria = await adminCliente.post('/api/admin/categorias', { nombre: 'Categoría Promos Prueba' });
  const producto = await adminCliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Producto Promos Prueba',
    precio_venta: 150000,
    precio_costo: 100000,
  });
  productoId = producto.json.datos.id;
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('promoción rentable (sin pérdida) queda ACTIVA sin autorización', async () => {
  // 10% de descuento sobre 150000 = 135000, sigue por encima del costo (100000): rentable
  const r = await adminCliente.post('/api/admin/promociones', {
    titulo: 'Promo Rentable Prueba', tipo: 'porcentaje', valor: 10,
    fecha_inicio: '2020-01-01', fecha_fin: '2999-12-31',
    productos: [productoId],
  });
  assert.strictEqual(r.status, 201, JSON.stringify(r.json));
  assert.strictEqual(r.json.datos.estado, 'ACTIVA');
  assert.strictEqual(r.json.datos.requiere_autorizacion, 0);

  const pendientes = await listar(
    "SELECT * FROM autorizaciones_promocion WHERE promocion_id = ? AND estado = 'PENDIENTE'", [r.json.datos.id]);
  assert.strictEqual(pendientes.length, 0);

  // Aparece en el API público de promociones
  const publico = await adminCliente.get('/api/promociones');
  assert.ok(publico.json.datos.some((p) => p.titulo === 'Promo Rentable Prueba'));
});

test('promoción con pérdida queda PENDIENTE_APROBACION, no aparece en público y no afecta precio efectivo', async () => {
  // precio_fijo de 50000, por debajo del costo (100000): genera pérdida de 50000/unidad
  const r = await adminCliente.post('/api/admin/promociones', {
    titulo: 'Promo Con Perdida Prueba', tipo: 'precio_fijo', valor: 50000,
    fecha_inicio: '2020-01-01', fecha_fin: '2999-12-31',
    productos: [productoId],
  });
  assert.strictEqual(r.status, 201, JSON.stringify(r.json));
  assert.strictEqual(r.json.datos.estado, 'PENDIENTE_APROBACION');
  assert.strictEqual(r.json.datos.requiere_autorizacion, 1);
  const promocionId = r.json.datos.id;

  const pendientes = await listar(
    "SELECT * FROM autorizaciones_promocion WHERE promocion_id = ? AND estado = 'PENDIENTE'", [promocionId]);
  assert.strictEqual(pendientes.length, 1);
  assert.strictEqual(pendientes[0].perdida_estimada_unidad, 50000);

  // No debe aparecer en el listado público de promociones
  const publico = await adminCliente.get('/api/promociones');
  assert.ok(!publico.json.datos.some((p) => p.titulo === 'Promo Con Perdida Prueba'));

  // El precio efectivo público del producto NO debe verse afectado por ESTA promoción pendiente
  // (puede haber otra promoción previa ya ACTIVA afectando el precio; lo importante es que el
  // precio efectivo no caiga al nivel del precio_fijo de la promoción pendiente: 50000).
  const repo = require('../src/modules/catalogo/catalogo.repositorio');
  const { hoyIso } = require('../src/shared/validacion');
  const fila = await obtener(
    `SELECT p.id, p.precio_venta, ${repo.PRECIO_EFECTIVO} AS efectivo FROM productos p WHERE p.id = ?`,
    [hoyIso(), productoId]);
  assert.notStrictEqual(fila.efectivo, 50000, 'promoción pendiente no debe afectar el precio efectivo');

  // vendedor intenta autorizar -> 403
  const comoVendedor = await vendedorCliente.post(`/api/admin/promociones/${promocionId}/autorizar`, { aprobar: true, motivo: 'intento vendedor' });
  assert.strictEqual(comoVendedor.status, 403);

  // administrador rechaza
  const rechazo = await adminCliente.post(`/api/admin/promociones/${promocionId}/autorizar`, { aprobar: false, motivo: 'No autorizado por política' });
  assert.strictEqual(rechazo.status, 200, JSON.stringify(rechazo.json));
  assert.strictEqual(rechazo.json.datos.estado, 'RECHAZADA');
});

test('administrador aprueba una promoción con pérdida y pasa a ACTIVA y aparece en público', async () => {
  const r = await adminCliente.post('/api/admin/promociones', {
    titulo: 'Promo Con Perdida Aprobada Prueba', tipo: 'precio_fijo', valor: 60000,
    fecha_inicio: '2020-01-01', fecha_fin: '2999-12-31',
    productos: [productoId],
  });
  assert.strictEqual(r.json.datos.estado, 'PENDIENTE_APROBACION');
  const promocionId = r.json.datos.id;

  const aprobacion = await adminCliente.post(`/api/admin/promociones/${promocionId}/autorizar`, { aprobar: true, motivo: 'Aprobado: campaña especial' });
  assert.strictEqual(aprobacion.status, 200, JSON.stringify(aprobacion.json));
  assert.strictEqual(aprobacion.json.datos.estado, 'ACTIVA');

  const publico = await adminCliente.get('/api/promociones');
  assert.ok(publico.json.datos.some((p) => p.titulo === 'Promo Con Perdida Aprobada Prueba'));
});

test('GET /api/admin/promociones/:id y el listado devuelven productos aunque esté PENDIENTE_APROBACION', async () => {
  // Reproduce el bug reportado: el formulario de admin no debe depender de la API pública
  // (que solo expone promociones ACTIVAS) para cargar los productos asociados.
  const r = await adminCliente.post('/api/admin/promociones', {
    titulo: 'Promo Pendiente Con Productos Prueba', tipo: 'precio_fijo', valor: 40000,
    fecha_inicio: '2020-01-01', fecha_fin: '2999-12-31',
    productos: [productoId],
  });
  assert.strictEqual(r.json.datos.estado, 'PENDIENTE_APROBACION');
  const promocionId = r.json.datos.id;

  const uno = await adminCliente.get(`/api/admin/promociones/${promocionId}`);
  assert.strictEqual(uno.status, 200, JSON.stringify(uno.json));
  assert.deepStrictEqual(uno.json.datos.productos, [productoId]);

  const lista = await adminCliente.get('/api/admin/promociones');
  const fila = lista.json.datos.find((p) => p.id === promocionId);
  assert.ok(fila, 'la promoción debe aparecer en el listado admin');
  assert.deepStrictEqual(fila.productos, [productoId]);
});

test('autorizar sin autorizaciones pendientes responde error de validación', async () => {
  const r = await adminCliente.post('/api/admin/promociones', {
    titulo: 'Promo Sin Pendientes Prueba', tipo: 'porcentaje', valor: 5,
    fecha_inicio: '2020-01-01', fecha_fin: '2999-12-31',
    productos: [productoId],
  });
  const respuesta = await adminCliente.post(`/api/admin/promociones/${r.json.datos.id}/autorizar`, { aprobar: true, motivo: 'x' });
  assert.strictEqual(respuesta.status, 422);
});
