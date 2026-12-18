// Integración: IVA configurable en facturación de ventas. El precio de venta NUNCA cambia; el IVA
// es un desglose informativo incluido dentro del precio final, calculado y guardado como snapshot
// histórico en venta_items (no se recalcula si luego cambia la configuración de la tienda).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_ventas_iva_');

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

  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Ventas IVA Prueba' });
  const producto = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Producto Ventas IVA Prueba',
    precio_venta: 119000,
    precio_costo: 70000,
  });
  productoId = producto.json.datos.id;

  const sedes = await cliente.get('/api/admin/sedes');
  sedeId = sedes.json.datos[0].id;

  await cliente.post('/api/admin/inventario/ajuste', {
    sedeId, productoId, tipo: 'entrada', cantidad: 10, motivo: 'Carga para prueba de IVA',
  });

  await cliente.post('/api/admin/caja/abrir', { sedeId, fondoInicial: 100000 });

  const medioPago = await obtener('SELECT id FROM medios_pago WHERE afecta_efectivo = 1 ORDER BY id LIMIT 1');
  medioPagoId = medioPago.id;
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

let ventaConIvaId;

test('a) activar IVA en tienda y confirmar venta con 2 items (uno hereda 19%, otro explícito 5%)', async () => {
  const putTienda = await cliente.put('/api/admin/tienda', { calculaIva: true, ivaPorcentajeGeneral: 19 });
  assert.strictEqual(putTienda.status, 200, JSON.stringify(putTienda.json));
  assert.strictEqual(putTienda.json.datos.calcula_iva, 1);
  assert.strictEqual(putTienda.json.datos.iva_porcentaje_general, 19);

  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    items: [
      { productoId, cantidad: 1, precioUnitario: 119000 }, // hereda 19%
      { productoId, cantidad: 1, precioUnitario: 119000, ivaPorcentaje: 5 }, // explícito 5%
    ],
    pagos: [{ medioPagoId, valor: 238000 }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));
  ventaConIvaId = venta.json.datos.id;

  // El total de la venta NO suma IVA aparte: sigue siendo cantidad * (precio - descuento) sumado.
  assert.strictEqual(venta.json.datos.total, 238000);
});

test('b) GET /api/admin/ventas/:id trae items con iva_porcentaje/base_gravable/iva_valor coherentes', async () => {
  const r = await cliente.get(`/api/admin/ventas/${ventaConIvaId}`);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const items = r.json.datos.items;
  assert.strictEqual(items.length, 2);

  const item19 = items.find((it) => it.iva_porcentaje === 19);
  assert.ok(item19, 'debe existir el item que heredó el 19%');
  assert.strictEqual(item19.iva_valor, 19000);
  assert.strictEqual(item19.base_gravable, 100000);

  const item5 = items.find((it) => it.iva_porcentaje === 5);
  assert.ok(item5, 'debe existir el item con IVA explícito del 5%');
  assert.strictEqual(item5.iva_valor, 5667);
  assert.strictEqual(item5.base_gravable, 113333);
});

test('c) GET comprobante trae ivaPorcentaje/baseGravable/ivaValor por item y subtotalBase/totalIva; total no cambia', async () => {
  const r = await cliente.get(`/api/admin/ventas/${ventaConIvaId}/comprobante`);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const datos = r.json.datos;
  assert.strictEqual(datos.total, 238000);

  const item19 = datos.items.find((it) => it.ivaPorcentaje === 19);
  assert.strictEqual(item19.ivaValor, 19000);
  assert.strictEqual(item19.baseGravable, 100000);

  const item5 = datos.items.find((it) => it.ivaPorcentaje === 5);
  assert.strictEqual(item5.ivaValor, 5667);
  assert.strictEqual(item5.baseGravable, 113333);

  assert.strictEqual(datos.subtotalBase, 100000 + 113333);
  assert.strictEqual(datos.totalIva, 19000 + 5667);
});

test('d) desactivar IVA después de crear la venta no recalcula el snapshot histórico', async () => {
  const putTienda = await cliente.put('/api/admin/tienda', { calculaIva: false });
  assert.strictEqual(putTienda.status, 200, JSON.stringify(putTienda.json));
  assert.strictEqual(putTienda.json.datos.calcula_iva, 0);

  const r = await cliente.get(`/api/admin/ventas/${ventaConIvaId}`);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const item19 = r.json.datos.items.find((it) => it.iva_porcentaje === 19);
  assert.ok(item19, 'el snapshot histórico de IVA no debe cambiar al desactivar la config actual');
  assert.strictEqual(item19.iva_valor, 19000);
  assert.strictEqual(item19.base_gravable, 100000);
});

test('e) con calcula_iva=false una venta nueva no tiene iva_valor (comportamiento idéntico al actual)', async () => {
  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    items: [{ productoId, cantidad: 1, precioUnitario: 119000 }],
    pagos: [{ medioPagoId, valor: 119000 }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));
  assert.strictEqual(venta.json.datos.total, 119000);

  const item = await obtener('SELECT * FROM venta_items WHERE venta_id = ?', [venta.json.datos.id]);
  assert.strictEqual(item.iva_porcentaje, null);
  assert.ok(item.iva_valor === null || item.iva_valor === 0);
  assert.ok(item.base_gravable === null || item.base_gravable === 0);
});

test('f) PUT /api/admin/tienda con iva_porcentaje_general fuera de rango (150) rechaza con 422', async () => {
  const r = await cliente.put('/api/admin/tienda', { calculaIva: true, ivaPorcentajeGeneral: 150 });
  assert.strictEqual(r.status, 422, JSON.stringify(r.json));
});
