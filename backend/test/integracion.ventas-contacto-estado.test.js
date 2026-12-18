// Integración: al confirmar una venta asociada a un contacto, este debe transicionar
// automáticamente a VENTA_CONCRETADA e insertar su fila en contacto_historial. No bloquea
// una segunda venta sobre el mismo contacto (reventa), ni afecta a otros contactos.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_ventas_contacto_estado_');

const { cerrar, obtener } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;
let productoId;
let sedeId;
let medioPagoId;
let contactoId;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Ventas Contacto Prueba' });
  const producto = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Producto Ventas Contacto Prueba',
    precio_venta: 50000,
    precio_costo: 30000,
  });
  productoId = producto.json.datos.id;

  const sedes = await cliente.get('/api/admin/sedes');
  sedeId = sedes.json.datos[0].id;

  await cliente.post('/api/admin/inventario/ajuste', {
    sedeId, productoId, tipo: 'entrada', cantidad: 10, motivo: 'Carga para prueba de contacto',
  });

  await cliente.post('/api/admin/caja/abrir', { sedeId, fondoInicial: 100000 });

  const medioPago = await obtener('SELECT id FROM medios_pago WHERE afecta_efectivo = 1 ORDER BY id LIMIT 1');
  medioPagoId = medioPago.id;

  const contacto = await cliente.post('/api/admin/contactos', {
    nombre: 'Contacto Ventas Prueba', telefono: '3000000000', sedeId,
  });
  contactoId = contacto.json.datos.id;
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('a) confirmar venta con clienteId transiciona el contacto a VENTA_CONCRETADA e inserta historial', async () => {
  const contactoAntes = await obtener('SELECT estado FROM contactos WHERE id = ?', [contactoId]);
  assert.strictEqual(contactoAntes.estado, 'NUEVA');

  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    clienteId: contactoId,
    items: [{ productoId, cantidad: 1, precioUnitario: 50000 }],
    pagos: [{ medioPagoId, valor: 50000 }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));

  const contactoDespues = await obtener('SELECT estado FROM contactos WHERE id = ?', [contactoId]);
  assert.strictEqual(contactoDespues.estado, 'VENTA_CONCRETADA');

  const historial = await obtener(
    `SELECT * FROM contacto_historial WHERE contacto_id = ? AND estado_nuevo = 'VENTA_CONCRETADA' ORDER BY id DESC LIMIT 1`,
    [contactoId]);
  assert.ok(historial, 'debe existir fila de historial con la transición automática');
  assert.strictEqual(historial.estado_anterior, 'NUEVA');
  assert.strictEqual(historial.comentario, 'Venta confirmada automáticamente al generar la factura');
});

test('b) una segunda venta sobre el mismo contacto (reventa) no duplica historial ni rompe nada', async () => {
  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    clienteId: contactoId,
    items: [{ productoId, cantidad: 1, precioUnitario: 50000 }],
    pagos: [{ medioPagoId, valor: 50000 }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));

  const contacto = await obtener('SELECT estado FROM contactos WHERE id = ?', [contactoId]);
  assert.strictEqual(contacto.estado, 'VENTA_CONCRETADA');

  const total = await obtener(
    `SELECT COUNT(*) AS n FROM contacto_historial WHERE contacto_id = ? AND estado_nuevo = 'VENTA_CONCRETADA'`,
    [contactoId]);
  assert.strictEqual(total.n, 1, 'no debe re-insertar historial si ya estaba en VENTA_CONCRETADA');
});

test('c) venta a cliente ocasional (sin clienteId) no toca ningún contacto', async () => {
  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    clienteOcasional: { nombre: 'Ocasional Prueba' },
    items: [{ productoId, cantidad: 1, precioUnitario: 50000 }],
    pagos: [{ medioPagoId, valor: 50000 }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));
  assert.strictEqual(venta.json.datos.contacto_id, null);
});
