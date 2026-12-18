// Integración: CRUD de borradores de "Nueva venta" (persistencia de avance del formulario,
// no toca inventario/caja/cartera). Valida que un vendedor no pueda ver/editar/eliminar el
// borrador de otro usuario, y que el listado devuelva datos resumidos sin requerir parseo
// del JSON en frontend.
const test = require('node:test');
const assert = require('node:assert');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_venta_borradores_');

const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let clienteAdmin;
let sedeId;
let sedeNombre;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  clienteAdmin = crearClienteConCookies(urlBase);
  await clienteAdmin.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const sedes = await clienteAdmin.get('/api/admin/sedes');
  sedeId = sedes.json.datos[0].id;
  sedeNombre = sedes.json.datos[0].nombre;
});

test.after(async () => {
  await cerrarServidor(servidor);
  const { cerrar } = require('../src/infra/db/conexion');
  await cerrar();
  require('fs').rmSync(carpeta, { recursive: true, force: true });
});

test('crea, lista, obtiene, actualiza y elimina un borrador de venta', async () => {
  const datosIniciales = {
    modoCliente: 'ocasional',
    clienteOcasionalNombre: 'Cliente Prueba',
    carrito: [{ productoId: 1, cantidad: 2, precioUnitario: 1000, descuentoUnitario: 0 }],
  };

  const creado = await clienteAdmin.post('/api/admin/ventas/borradores', {
    sedeId, canal: 'tienda', datos: datosIniciales,
  });
  assert.equal(creado.status, 201);
  assert.ok(creado.json.datos.id);
  assert.deepEqual(creado.json.datos.datos, datosIniciales);

  const id = creado.json.datos.id;

  const lista = await clienteAdmin.get('/api/admin/ventas/borradores');
  assert.equal(lista.status, 200);
  const resumen = lista.json.datos.find((b) => b.id === id);
  assert.ok(resumen, 'el borrador debe aparecer en el listado');
  assert.equal(resumen.cliente, 'Cliente Prueba');
  assert.equal(resumen.cantidad_items, 1);
  assert.equal(resumen.total, 2000);
  assert.equal(resumen.sede_nombre, sedeNombre);
  assert.equal(resumen.datos_json, undefined, 'el listado no debe exponer el JSON crudo');

  const detalle = await clienteAdmin.get(`/api/admin/ventas/borradores/${id}`);
  assert.equal(detalle.status, 200);
  assert.deepEqual(detalle.json.datos.datos, datosIniciales);

  const datosActualizados = { ...datosIniciales, carrito: [...datosIniciales.carrito, { productoId: 2, cantidad: 1, precioUnitario: 500, descuentoUnitario: 0 }] };
  const actualizado = await clienteAdmin.put(`/api/admin/ventas/borradores/${id}`, { datos: datosActualizados });
  assert.equal(actualizado.status, 200);
  assert.equal(actualizado.json.datos.datos.carrito.length, 2);

  const eliminado = await clienteAdmin.delete(`/api/admin/ventas/borradores/${id}`);
  assert.equal(eliminado.status, 204);

  const tras = await clienteAdmin.get(`/api/admin/ventas/borradores/${id}`);
  assert.equal(tras.status, 404);
});

test('un usuario no puede ver, editar ni eliminar el borrador de otro usuario', async () => {
  const rolVendedor = await require('../src/infra/db/conexion').obtener("SELECT id FROM roles WHERE nombre = 'vendedor'");
  const { ejecutar } = require('../src/infra/db/conexion');
  await ejecutar(
    `INSERT INTO usuarios_admin (nombre, email, password_hash, rol_id, activo)
     VALUES ('Vendedor Prueba Borradores', 'vendedor-borradores@motoplanet.test', ?, ?, 1)`,
    ['$2b$10$abcdefghijklmnopqrstuvabcdefghijklmnopqrstuvwxyzAB12', rolVendedor.id]);
  // No se puede loguear sin password real conocido por bcrypt; en su lugar se crea el borrador
  // directamente vía SQL con otro usuario_admin_id para simular "de otro dueño".
  const otroUsuario = await require('../src/infra/db/conexion').obtener(
    "SELECT id FROM usuarios_admin WHERE email = 'vendedor-borradores@motoplanet.test'");

  const r = await ejecutar(
    `INSERT INTO venta_borradores (usuario_admin_id, sede_id, canal, datos_json)
     VALUES (?, ?, 'tienda', ?)`,
    [otroUsuario.id, sedeId, JSON.stringify({ modoCliente: 'ocasional', clienteOcasionalNombre: 'Otro Dueño', carrito: [] })]);
  const idAjeno = r.id;

  const detalle = await clienteAdmin.get(`/api/admin/ventas/borradores/${idAjeno}`);
  assert.equal(detalle.status, 404, 'no debe exponer el borrador de otro usuario');

  const actualizar = await clienteAdmin.put(`/api/admin/ventas/borradores/${idAjeno}`, { datos: { carrito: [] } });
  assert.equal(actualizar.status, 404);

  const eliminar = await clienteAdmin.delete(`/api/admin/ventas/borradores/${idAjeno}`);
  assert.equal(eliminar.status, 404);

  // Y no debe aparecer en el listado del admin logueado.
  const lista = await clienteAdmin.get('/api/admin/ventas/borradores');
  assert.ok(!lista.json.datos.some((b) => b.id === idAjeno));
});
