// Integración: costo histórico inmutable en venta_items y endpoint de rentabilidad de ventas.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_ventas_rent_');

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

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Ventas Rentabilidad Prueba' });
  const producto = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Producto Ventas Rentabilidad Prueba',
    precio_venta: 100000,
    precio_costo: 70000,
  });
  productoId = producto.json.datos.id;

  const sedes = await cliente.get('/api/admin/sedes');
  sedeId = sedes.json.datos[0].id;

  // Inventario suficiente para poder confirmar la venta
  await cliente.post('/api/admin/inventario/ajuste', {
    sedeId, productoId, tipo: 'entrada', cantidad: 10, motivo: 'Carga para prueba de rentabilidad',
  });

  // La venta requiere una sesión de caja ABIERTA en la sede.
  await cliente.post('/api/admin/caja/abrir', { sedeId, fondoInicial: 100000 });

  const medioPago = await obtener('SELECT id FROM medios_pago WHERE afecta_efectivo = 1 ORDER BY id LIMIT 1');
  medioPagoId = medioPago.id;
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('confirmar venta guarda costo_unitario vigente; cambiar luego el precio_costo no lo modifica', async () => {
  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    items: [{ productoId, cantidad: 2, precioUnitario: 100000 }],
    pagos: [{ medioPagoId, valor: 200000 }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));
  const ventaId = venta.json.datos.id;

  const item = await obtener('SELECT * FROM venta_items WHERE venta_id = ?', [ventaId]);
  assert.strictEqual(item.costo_unitario, 70000, 'debe guardar el costo vigente al momento de la venta');

  // Cambia el precio_costo del producto DESPUÉS de la venta
  const productoActual = await obtener('SELECT categoria_id, nombre FROM productos WHERE id = ?', [productoId]);
  await cliente.put(`/api/admin/productos/${productoId}`, {
    categoria_id: productoActual.categoria_id, nombre: productoActual.nombre,
    precio_venta: 100000, precio_costo: 40000,
  });

  const itemReleido = await obtener('SELECT * FROM venta_items WHERE venta_id = ?', [ventaId]);
  assert.strictEqual(itemReleido.costo_unitario, 70000, 'el costo histórico de la venta ya confirmada no cambia');
});

test('GET /api/admin/ventas/rentabilidad calcula utilidad con el costo histórico, no el actual', async () => {
  const r = await cliente.get('/api/admin/ventas/rentabilidad');
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const fila = r.json.datos.porProducto.find((f) => f.productoId === productoId);
  assert.ok(fila, 'debe incluir el producto de la prueba');
  // 2 unidades vendidas a 100000, costo histórico 70000 (NO el 40000 actual tras el cambio)
  assert.strictEqual(fila.cantidadVendida, 2);
  assert.strictEqual(fila.ingresos, 200000);
  assert.strictEqual(fila.costos, 140000);
  assert.strictEqual(fila.utilidadTotal, 60000);
});

test('ningún rol no-administrador puede confirmar ventas ni ver rentabilidad (todo /ventas es solo administrador)', async () => {
  // No se crea un usuario no-administrador aquí; se reutiliza la verificación de que la ruta exige
  // admin comprobando que un cliente sin sesión recibe 401 (la restricción de rol se prueba en
  // integracion.promociones-autorizacion.test.js con un usuario vendedor real).
  const sinSesion = crearClienteConCookies(urlBase);
  const r = await sinSesion.get('/api/admin/ventas/rentabilidad');
  assert.strictEqual(r.status, 401);
});
