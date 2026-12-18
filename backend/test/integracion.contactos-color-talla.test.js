// Integración: el detalle de un contacto (GET /api/admin/contactos/:id) debe exponer el
// color/talla GUARDADOS en la cotización original (contacto_productos), no resueltos contra
// el stock actual. Reproduce el bug donde "Nueva venta" perdía color/talla al convertir una
// cotización de WhatsApp cuya variante ya no tenía stock en la sede.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_contactos_color_talla_');

const { cerrar, ejecutar, obtener } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;
let contactoId;
let productoConVarianteId;
let productoSinVarianteId;
let productoColorId;
let productoVarianteId;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Color Talla Prueba' });

  // Producto con variante: color "Negro" (slug distinto de "unico") y talla "M".
  const productoConVariante = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Chaqueta Color Talla Prueba',
    precio_venta: 150000,
    precio_costo: 90000,
  });
  productoConVarianteId = productoConVariante.json.datos.id;

  await ejecutar(
    "INSERT OR IGNORE INTO colores (nombre, slug, hex_referencia) VALUES ('Negro', 'negro', '#000000')");
  const color = await obtener('SELECT id FROM colores WHERE slug = ?', ['negro']);
  const rColor = await ejecutar(
    'INSERT INTO producto_colores (producto_id, color_id, orden) VALUES (?, ?, ?)',
    [productoConVarianteId, color.id, 0]);
  productoColorId = rColor.id;
  const rVariante = await ejecutar(
    'INSERT INTO producto_variantes (producto_color_id, talla, precio_venta, activa) VALUES (?, ?, ?, 1)',
    [productoColorId, 'M', 150000]);
  productoVarianteId = rVariante.id;

  // Producto sin variantes (sin color/talla).
  const productoSinVariante = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Casco Sin Variante Prueba',
    precio_venta: 80000,
    precio_costo: 50000,
  });
  productoSinVarianteId = productoSinVariante.json.datos.id;

  const contacto = await cliente.post('/api/admin/contactos', {
    nombre: 'Contacto Color Talla Prueba', telefono: '3000000001',
  });
  contactoId = contacto.json.datos.id;

  await cliente.post(`/api/admin/contactos/${contactoId}/productos`, {
    productoId: productoConVarianteId,
    productoColorId,
    productoVarianteId,
    cantidad: 1,
    precioUnitario: 150000,
  });

  await cliente.post(`/api/admin/contactos/${contactoId}/productos`, {
    productoId: productoSinVarianteId,
    cantidad: 1,
    precioUnitario: 80000,
  });
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('GET /api/admin/contactos/:id expone color_nombre y talla guardados en la cotización', async () => {
  const r = await cliente.get(`/api/admin/contactos/${contactoId}`);
  assert.strictEqual(r.status, 200, JSON.stringify(r.json));

  const conVariante = r.json.datos.productos.find((p) => p.producto_id === productoConVarianteId);
  assert.ok(conVariante, 'debe incluir el producto con variante cotizada');
  assert.strictEqual(conVariante.color_nombre, 'Negro');
  assert.strictEqual(conVariante.talla, 'M');

  const sinVariante = r.json.datos.productos.find((p) => p.producto_id === productoSinVarianteId);
  assert.ok(sinVariante, 'debe incluir el producto sin variante cotizada');
  assert.strictEqual(sinVariante.color_nombre, null);
  assert.strictEqual(sinVariante.talla, null);
});
