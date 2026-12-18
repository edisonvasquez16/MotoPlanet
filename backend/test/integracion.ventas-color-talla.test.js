// Integración: el detalle (GET /:id) y el comprobante (GET /:id/comprobante) de una venta deben
// exponer el nombre del color y la talla del ítem vendido (no solo los IDs internos), con el mismo
// criterio usado al armar el carrito en Nueva Venta: el color implícito "Único" no se muestra.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_ventas_color_talla_');

const { cerrar, obtener } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;
let sedeId;
let medioPagoId;
let productoConVarianteId;
let productoColorId;
let productoVarianteId;
let productoSimpleId;
let ventaId;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Ventas Color Talla' });

  // Producto con color y talla reales (Negro / M).
  const colorNegro = await obtener("SELECT id FROM colores WHERE slug = 'negro'");
  const productoConVariante = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Chaqueta con Color y Talla',
    precio_venta: 150000,
    precio_costo: 90000,
    colores: [{ colorId: colorNegro.id, variantes: [{ talla: 'M', precioVenta: 150000, precioCosto: 90000 }] }],
  });
  productoConVarianteId = productoConVariante.json.datos.id;
  const colorFila = await obtener('SELECT id FROM producto_colores WHERE producto_id = ? AND color_id = ?', [productoConVarianteId, colorNegro.id]);
  productoColorId = colorFila.id;
  const varianteFila = await obtener('SELECT id FROM producto_variantes WHERE producto_color_id = ? AND talla = ?', [productoColorId, 'M']);
  productoVarianteId = varianteFila.id;

  // Producto simple sin colores/tallas (usa el color implícito "Único" y no tiene variante).
  const productoSimple = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Producto Simple Sin Variantes',
    precio_venta: 50000,
    precio_costo: 30000,
  });
  productoSimpleId = productoSimple.json.datos.id;

  const sedes = await cliente.get('/api/admin/sedes');
  sedeId = sedes.json.datos[0].id;

  await cliente.post('/api/admin/inventario/ajuste', {
    sedeId, productoId: productoConVarianteId, productoColorId, productoVarianteId, tipo: 'entrada', cantidad: 10, motivo: 'Carga para prueba',
  });
  await cliente.post('/api/admin/inventario/ajuste', {
    sedeId, productoId: productoSimpleId, tipo: 'entrada', cantidad: 10, motivo: 'Carga para prueba',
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

test('a) confirmar venta con un item color+talla y un item simple', async () => {
  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    items: [
      { productoId: productoConVarianteId, productoColorId, productoVarianteId, cantidad: 1, precioUnitario: 150000 },
      { productoId: productoSimpleId, cantidad: 1, precioUnitario: 50000 },
    ],
    pagos: [{ medioPagoId, valor: 200000 }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));
  ventaId = venta.json.datos.id;
});

test('b) GET /api/admin/ventas/:id trae color_nombre/talla reales y null para el item simple', async () => {
  const r = await cliente.get(`/api/admin/ventas/${ventaId}`);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const items = r.json.datos.items;
  assert.strictEqual(items.length, 2);

  const itemConVariante = items.find((it) => it.producto_id === productoConVarianteId);
  assert.strictEqual(itemConVariante.color_nombre, 'Negro');
  assert.strictEqual(itemConVariante.talla, 'M');

  const itemSimple = items.find((it) => it.producto_id === productoSimpleId);
  assert.strictEqual(itemSimple.color_nombre, null);
  assert.strictEqual(itemSimple.talla, null);
});

test('c) GET comprobante trae colorNombre/talla reales y null para el item simple', async () => {
  const r = await cliente.get(`/api/admin/ventas/${ventaId}/comprobante`);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));
  const items = r.json.datos.items;
  assert.strictEqual(items.length, 2);

  const itemConVariante = items.find((it) => it.productoId === productoConVarianteId);
  assert.strictEqual(itemConVariante.colorNombre, 'Negro');
  assert.strictEqual(itemConVariante.talla, 'M');

  const itemSimple = items.find((it) => it.productoId === productoSimpleId);
  assert.strictEqual(itemSimple.colorNombre, null);
  assert.strictEqual(itemSimple.talla, null);
});
