// Integración: disponibilidad/existencias derivadas de `inventario` (ya no son una marca manual).
// Casos: producto/variante con stock > 0 en alguna sede, con stock = 0 en todas las sedes, y sin
// ninguna fila de inventario registrada — los dos últimos deben verse como "agotado".
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_exist_');

const { cerrar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;
let sedeId;
let categoriaId;
let colorRojoId;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const sedes = await cliente.get('/api/admin/sedes');
  sedeId = sedes.json.datos[0].id;
  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Existencias Prueba' });
  categoriaId = categoria.json.datos.id;
  const colores = await cliente.get('/api/admin/colores');
  colorRojoId = colores.json.datos.find((c) => c.slug === 'rojo')?.id ?? colores.json.datos[0].id;
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('producto sin ninguna fila de inventario: agotado y existencias en 0', async () => {
  const crear = await cliente.post('/api/admin/productos', { categoria_id: categoriaId, nombre: 'Producto Sin Inventario Prueba' });
  const id = crear.json.datos.id;
  assert.strictEqual(crear.json.datos.disponible, 0);
  assert.strictEqual(crear.json.datos.existencias, 0);

  const publico = await cliente.get(`/api/productos/${(await cliente.get(`/api/admin/productos/${id}`)).json.datos.slug}`);
  assert.strictEqual(publico.json.datos.disponible, false);
  assert.strictEqual(publico.json.datos.existencias, 0);
});

test('producto con stock > 0 en una sede: disponible y existencias consolidadas', async () => {
  const crear = await cliente.post('/api/admin/productos', { categoria_id: categoriaId, nombre: 'Producto Con Stock Prueba' });
  const id = crear.json.datos.id;
  const ajuste = await cliente.post('/api/admin/inventario/ajuste', { sedeId, productoId: id, cantidad: 7, tipo: 'entrada' });
  assert.strictEqual(ajuste.status, 201, JSON.stringify(ajuste.json));

  const detalle = await cliente.get(`/api/admin/productos/${id}`);
  assert.strictEqual(detalle.json.datos.disponible, 1);
  assert.strictEqual(detalle.json.datos.existencias, 7);

  const publico = await cliente.get(`/api/productos/${detalle.json.datos.slug}`);
  assert.strictEqual(publico.json.datos.disponible, true);
  assert.strictEqual(publico.json.datos.existencias, 7);
});

test('producto con stock llevado a 0 en todas las sedes: pasa a agotado automáticamente', async () => {
  const crear = await cliente.post('/api/admin/productos', { categoria_id: categoriaId, nombre: 'Producto Stock A Cero Prueba' });
  const id = crear.json.datos.id;
  await cliente.post('/api/admin/inventario/ajuste', { sedeId, productoId: id, cantidad: 3, tipo: 'entrada' });
  let detalle = await cliente.get(`/api/admin/productos/${id}`);
  assert.strictEqual(detalle.json.datos.disponible, 1);

  await cliente.post('/api/admin/inventario/ajuste', { sedeId, productoId: id, cantidad: 3, tipo: 'salida' });
  detalle = await cliente.get(`/api/admin/productos/${id}`);
  assert.strictEqual(detalle.json.datos.disponible, 0);
  assert.strictEqual(detalle.json.datos.existencias, 0);
});

test('variante (color+talla) con stock propio: existencias no se contaminan con otras variantes del mismo producto', async () => {
  const crear = await cliente.post('/api/admin/productos', {
    categoria_id: categoriaId, nombre: 'Producto Variantes Existencias Prueba',
    colores: [{ colorId: colorRojoId, variantes: [{ talla: 'M' }, { talla: 'L' }] }],
  });
  const id = crear.json.datos.id;
  const detalleInicial = await cliente.get(`/api/admin/productos/${id}`);
  const varianteM = detalleInicial.json.datos.variantes.find((v) => v.talla === 'M');
  const varianteL = detalleInicial.json.datos.variantes.find((v) => v.talla === 'L');
  assert.strictEqual(varianteM.existencias, 0);
  assert.strictEqual(varianteL.existencias, 0);

  await cliente.post('/api/admin/inventario/ajuste', {
    sedeId, productoId: id, productoColorId: detalleInicial.json.datos.colores[0].id,
    productoVarianteId: varianteM.id, cantidad: 5, tipo: 'entrada',
  });

  const detalle = await cliente.get(`/api/admin/productos/${id}`);
  const m = detalle.json.datos.variantes.find((v) => v.talla === 'M');
  const l = detalle.json.datos.variantes.find((v) => v.talla === 'L');
  assert.strictEqual(m.existencias, 5, 'la talla M recibió el ajuste');
  assert.strictEqual(l.existencias, 0, 'la talla L no debe contaminarse con el stock de M');
  // El producto consolida ambas variantes
  assert.strictEqual(detalle.json.datos.existencias, 5);
  assert.strictEqual(detalle.json.datos.disponible, 1);
});
