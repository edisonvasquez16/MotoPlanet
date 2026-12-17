// Integración: login admin, protección de rutas y CRUD de categorías contra la app Express real
// y una BD SQLite de pruebas aislada (nunca toca backend/data/motoplanet.db).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_auth_');

const { cerrar, obtener } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('rutas /api/admin exigen sesión: sin cookie responde 401', async () => {
  const r = await cliente.get('/api/admin/categorias');
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.json.codigo, 'NO_AUTENTICADO');
});

test('login con credenciales inválidas responde 401 sin autenticar', async () => {
  const r = await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: 'clave-incorrecta' });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.json.codigo, 'CREDENCIALES_INVALIDAS');
  const protegida = await cliente.get('/api/admin/categorias');
  assert.strictEqual(protegida.status, 401, 'no debe quedar sesión iniciada tras login fallido');
});

test('login válido autentica y permite acceder a rutas protegidas', async () => {
  const r = await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.datos.email, adminInicial.email.toLowerCase());
  assert.strictEqual(r.json.datos.rol, 'administrador');

  const yo = await cliente.get('/api/admin/auth/yo');
  assert.strictEqual(yo.status, 200);
  assert.strictEqual(yo.json.datos.rol, 'administrador');
});

test('categorías: crear, listar, obtener, actualizar y eliminar persisten en la BD de pruebas', async () => {
  const crear = await cliente.post('/api/admin/categorias', { nombre: 'Categoría De Prueba', orden: 99 });
  assert.strictEqual(crear.status, 201);
  const id = crear.json.datos.id;
  assert.strictEqual(crear.json.datos.slug, 'categoria-de-prueba');

  // Confirma persistencia releyendo directamente de la BD (no solo confiar en el 201)
  const filaDb = await obtener('SELECT * FROM categorias WHERE id = ?', [id]);
  assert.strictEqual(filaDb.nombre, 'Categoría De Prueba');

  const listar = await cliente.get('/api/admin/categorias');
  assert.strictEqual(listar.status, 200);
  assert.ok(listar.json.datos.some((c) => c.id === id));

  const obtenerUno = await cliente.get(`/api/admin/categorias/${id}`);
  assert.strictEqual(obtenerUno.status, 200);
  assert.strictEqual(obtenerUno.json.datos.nombre, 'Categoría De Prueba');

  const actualizar = await cliente.put(`/api/admin/categorias/${id}`, { nombre: 'Categoría Actualizada', orden: 100 });
  assert.strictEqual(actualizar.status, 200);
  assert.strictEqual(actualizar.json.datos.nombre, 'Categoría Actualizada');
  const filaActualizada = await obtener('SELECT nombre FROM categorias WHERE id = ?', [id]);
  assert.strictEqual(filaActualizada.nombre, 'Categoría Actualizada');

  const eliminar = await cliente.delete(`/api/admin/categorias/${id}`);
  assert.strictEqual(eliminar.status, 204);
  const obtenerBorrada = await cliente.get(`/api/admin/categorias/${id}`);
  assert.strictEqual(obtenerBorrada.status, 404);
  const filaBorrada = await obtener('SELECT * FROM categorias WHERE id = ?', [id]);
  assert.strictEqual(filaBorrada, undefined);
});

test('categorías: slug duplicado responde 409 (restricción UNIQUE), no 500', async () => {
  const primera = await cliente.post('/api/admin/categorias', { nombre: 'Única Slug Prueba' });
  assert.strictEqual(primera.status, 201);
  const repetida = await cliente.post('/api/admin/categorias', { nombre: 'Única Slug Prueba' });
  assert.strictEqual(repetida.status, 409);
  assert.strictEqual(repetida.json.codigo, 'CONFLICTO');
  await cliente.delete(`/api/admin/categorias/${primera.json.datos.id}`);
});

test('subcategorías: falla si la categoría principal no admite subcategorías o no existe', async () => {
  const categoriaSinSub = await cliente.post('/api/admin/categorias', { nombre: 'Sin Subcategorias Prueba', admite_subcategorias: 0 });
  const idCat = categoriaSinSub.json.datos.id;

  const rNoAdmite = await cliente.post('/api/admin/subcategorias', { categoria_id: idCat, nombre: 'Sub X' });
  assert.strictEqual(rNoAdmite.status, 422);
  assert.strictEqual(rNoAdmite.json.codigo, 'VALIDACION');

  const rNoExiste = await cliente.post('/api/admin/subcategorias', { categoria_id: 999999, nombre: 'Sub Y' });
  assert.strictEqual(rNoExiste.status, 422);
  assert.strictEqual(rNoExiste.json.codigo, 'VALIDACION');

  await cliente.delete(`/api/admin/categorias/${idCat}`);
});

test('subcategorías: creación válida persiste y aparece en el listado con su categoría', async () => {
  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Con Subcategorias Prueba', admite_subcategorias: 1 });
  const idCat = categoria.json.datos.id;
  const sub = await cliente.post('/api/admin/subcategorias', { categoria_id: idCat, nombre: 'Subcategoría Prueba' });
  assert.strictEqual(sub.status, 201);
  assert.strictEqual(sub.json.datos.categoria_nombre, 'Con Subcategorias Prueba');

  const listado = await cliente.get('/api/admin/subcategorias');
  assert.ok(listado.json.datos.some((s) => s.id === sub.json.datos.id));

  await cliente.delete(`/api/admin/subcategorias/${sub.json.datos.id}`);
  await cliente.delete(`/api/admin/categorias/${idCat}`);
});

test('logout cierra la sesión: la ruta protegida vuelve a responder 401', async () => {
  const salida = await cliente.post('/api/admin/auth/logout');
  assert.strictEqual(salida.status, 204);
  const r = await cliente.get('/api/admin/categorias');
  assert.strictEqual(r.status, 401);
});
