// Integración: producto completo con colores/variantes anidadas (crear, GET con relaciones,
// actualizar, eliminar y confirmar 404) y validación de subcategoría↔categoría cruzada.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_prod_');

const { cerrar, obtener, listar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;
let categoriaId;
let subcategoriaId;
let colorRojoId;
let colorAzulId;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Producto Prueba', admite_subcategorias: 1 });
  categoriaId = categoria.json.datos.id;
  const sub = await cliente.post('/api/admin/subcategorias', { categoria_id: categoriaId, nombre: 'Subcategoría Producto Prueba' });
  subcategoriaId = sub.json.datos.id;
  const colores = await cliente.get('/api/admin/colores');
  colorRojoId = colores.json.datos.find((c) => c.slug === 'rojo')?.id ?? colores.json.datos[0].id;
  colorAzulId = colores.json.datos.find((c) => c.slug === 'azul')?.id ?? colores.json.datos[1].id;
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('crea un producto completo con colores y variantes, y GET posterior confirma relaciones', async () => {
  const cuerpo = {
    categoria_id: categoriaId,
    subcategoria_id: subcategoriaId,
    nombre: 'Chaqueta De Prueba Integración',
    precio_venta: 250000,
    colores: [
      { colorId: colorRojoId, referencia: 'REF-ROJO', variantes: [{ talla: 'M', precioVenta: 250000 }, { talla: 'L', precioVenta: 260000 }] },
      { colorId: colorAzulId, variantes: [{ talla: 'M', precioVenta: 250000 }] },
    ],
  };
  const crear = await cliente.post('/api/admin/productos', cuerpo);
  assert.strictEqual(crear.status, 201, JSON.stringify(crear.json));
  const id = crear.json.datos.id;
  assert.strictEqual(crear.json.datos.colores.length, 2);
  assert.strictEqual(crear.json.datos.tallas.length, 2); // M, L

  // Confirma persistencia con GET independiente (no solo el 201 de la creación)
  const obtenido = await cliente.get(`/api/admin/productos/${id}`);
  assert.strictEqual(obtenido.status, 200);
  assert.strictEqual(obtenido.json.datos.colores.length, 2);
  const rojo = obtenido.json.datos.colores.find((c) => c.colorId === colorRojoId);
  assert.strictEqual(rojo.referencia, 'REF-ROJO');
  assert.strictEqual(rojo.variantes.length, 2);
  assert.ok(rojo.variantes.some((v) => v.talla === 'M' && v.precioVenta === 250000));
  assert.ok(rojo.variantes.some((v) => v.talla === 'L' && v.precioVenta === 260000));

  // Releer directo de la BD: comprueba que las filas de producto_colores/producto_variantes existen de verdad
  const colorFilas = await listar('SELECT * FROM producto_colores WHERE producto_id = ?', [id]);
  assert.strictEqual(colorFilas.length, 2);
  const varFilas = await listar(
    'SELECT * FROM producto_variantes WHERE producto_color_id IN (SELECT id FROM producto_colores WHERE producto_id = ?)', [id]);
  assert.strictEqual(varFilas.length, 3);

  // Actualiza el producto (cambia precio y quita un color) y confirma con otro GET
  const actualizar = await cliente.put(`/api/admin/productos/${id}`, {
    ...cuerpo,
    precio_venta: 275000,
    colores: [{ colorId: colorRojoId, variantes: [{ talla: 'M', precioVenta: 275000 }] }],
  });
  assert.strictEqual(actualizar.status, 200, JSON.stringify(actualizar.json));
  const releido = await cliente.get(`/api/admin/productos/${id}`);
  assert.strictEqual(releido.json.datos.precio_venta, 275000);
  assert.strictEqual(releido.json.datos.colores.length, 1, 'el color azul se eliminó al no venir en la lista');

  // Elimina el producto y confirma 404 posterior + ausencia en BD
  const eliminar = await cliente.delete(`/api/admin/productos/${id}`);
  assert.strictEqual(eliminar.status, 204);
  const tras = await cliente.get(`/api/admin/productos/${id}`);
  assert.strictEqual(tras.status, 404);
  const filaBd = await obtener('SELECT * FROM productos WHERE id = ?', [id]);
  assert.strictEqual(filaBd, undefined);
});

test('rechaza con 422 si la subcategoría no pertenece a la categoría indicada', async () => {
  const otraCategoria = await cliente.post('/api/admin/categorias', { nombre: 'Otra Categoría Prueba', admite_subcategorias: 1 });
  const otraSub = await cliente.post('/api/admin/subcategorias', { categoria_id: otraCategoria.json.datos.id, nombre: 'Sub De Otra Categoría' });

  const r = await cliente.post('/api/admin/productos', {
    categoria_id: categoriaId, // subcategoría pertenece a `otraCategoria`, no a esta
    subcategoria_id: otraSub.json.datos.id,
    nombre: 'Producto Cruce Inválido',
  });
  assert.strictEqual(r.status, 422);
  assert.strictEqual(r.json.codigo, 'SUBCATEGORIA_INVALIDA');

  await cliente.delete(`/api/admin/subcategorias/${otraSub.json.datos.id}`);
  await cliente.delete(`/api/admin/categorias/${otraCategoria.json.datos.id}`);
});

test('producto con slug duplicado responde 409, no 500, y no deja huérfanos', async () => {
  const base = { categoria_id: categoriaId, nombre: 'Producto Slug Único Prueba' };
  const primero = await cliente.post('/api/admin/productos', base);
  assert.strictEqual(primero.status, 201);

  const repetido = await cliente.post('/api/admin/productos', base);
  assert.strictEqual(repetido.status, 409);
  assert.strictEqual(repetido.json.codigo, 'CONFLICTO');

  const todos = await listar('SELECT id FROM productos WHERE slug = ?', ['producto-slug-unico-prueba']);
  assert.strictEqual(todos.length, 1, 'el intento duplicado no debe dejar una fila adicional');

  await cliente.delete(`/api/admin/productos/${primero.json.datos.id}`);
});

test('colores inválidos en la creación no dejan producto huérfano (se revierte el INSERT base)', async () => {
  const antes = (await listar('SELECT id FROM productos')).length;
  const r = await cliente.post('/api/admin/productos', {
    categoria_id: categoriaId,
    nombre: 'Producto Con Colores Inválidos',
    colores: [{ colorId: 999999, variantes: [{ talla: 'M' }] }], // color inexistente: falla en guardarColores (después del INSERT)
  });
  assert.ok([400, 409, 422].includes(r.status) || r.status >= 500 === false, `no debe ser 500: ${r.status}`);
  const despues = (await listar('SELECT id FROM productos')).length;
  assert.strictEqual(despues, antes, 'no debe quedar un producto huérfano sin colores válidos');
});
