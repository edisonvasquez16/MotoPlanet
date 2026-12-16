// Migración producto_tallas → producto_variantes y contrato de variantes del catálogo
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'mp_var_'));
process.env.DB_PATH = path.join(carpeta, 'prueba.db');
process.env.UPLOADS_DIR = path.join(carpeta, 'uploads');

const { ejecutar, exec, listar, obtener, cerrar } = require('../src/infra/db/conexion');
const { migrar } = require('../src/infra/db/migrar');
const { sembrar } = require('../src/infra/db/seed');
const catalogo = require('../src/modules/catalogo/catalogo.servicio');

const MIGRACIONES = path.join(__dirname, '../src/infra/db/migraciones');

test.after(async () => {
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('la migración 003 conserva las tallas existentes normalizadas', async () => {
  await ejecutar('CREATE TABLE migraciones (nombre TEXT PRIMARY KEY, aplicada_en TEXT NOT NULL DEFAULT (datetime(\'now\')))');
  for (const archivo of ['001_inicial.sql', '002_marcas_tallas.sql']) {
    await exec(fs.readFileSync(path.join(MIGRACIONES, archivo), 'utf8'));
    await ejecutar('INSERT INTO migraciones (nombre) VALUES (?)', [archivo]);
  }
  await ejecutar("INSERT INTO categorias (nombre, slug) VALUES ('Cascos', 'cascos')");
  await ejecutar("INSERT INTO productos (categoria_id, nombre, slug, precio) VALUES (1, 'Casco previo', 'casco-previo', 100000)");
  await ejecutar("INSERT INTO producto_tallas (producto_id, talla) VALUES (1, ' m '), (1, 'L'), (1, '58')");

  await migrar();

  const variantes = await listar('SELECT talla, precio, disponible FROM producto_variantes WHERE producto_id = 1 ORDER BY talla');
  assert.deepStrictEqual(variantes.map((v) => v.talla), ['58', 'L', 'M']);
  assert.ok(variantes.every((v) => v.precio === null && v.disponible === null));
  assert.strictEqual(await obtener("SELECT name FROM sqlite_master WHERE name = 'producto_tallas'"), undefined);
});

test('productos exponen variantes, requiereTalla y filtro slugs', async () => {
  await sembrar();
  const { datos } = await catalogo.consultar({ slugs: 'casco-integral-x1,candado-de-disco,no-existe', limite: '50' });
  assert.strictEqual(datos.length, 2);
  const casco = datos.find((p) => p.slug === 'casco-integral-x1');
  const sinTalla = datos.find((p) => p.slug === 'candado-de-disco');

  assert.strictEqual(sinTalla.requiereTalla, false);
  assert.deepStrictEqual(sinTalla.variantes, []);

  assert.strictEqual(casco.requiereTalla, true);
  assert.deepStrictEqual(casco.tallas, ['XS', 'S', 'M', 'L', 'XL', 'XXL']);
  const m = casco.variantes.find((v) => v.talla === 'M');
  const xxl = casco.variantes.find((v) => v.talla === 'XXL');
  // Hereda precio del producto; la promoción vigente (10%) se aplica una sola vez
  assert.strictEqual(m.precio, casco.precio);
  assert.strictEqual(m.precioConDescuento, casco.precioConDescuento);
  assert.strictEqual(xxl.precio, 480000);
  assert.strictEqual(xxl.precioConDescuento, 432000);
  assert.ok(Number.isInteger(m.id));
});

test('filtro y facetas de talla usan variantes activas', async () => {
  const { datos } = await catalogo.consultar({ talla: '45', limite: '50' });
  assert.ok(datos.length > 0 && datos.every((p) => p.tallas.includes('45')));
  await ejecutar("UPDATE producto_variantes SET activa = 0 WHERE talla = '45'");
  const sin = await catalogo.consultar({ talla: '45' });
  assert.strictEqual(sin.datos.length, 0);
  const { datos: facetas } = await catalogo.filtros({ categoria: 'botas' });
  assert.ok(!facetas.tallas.some((t) => t.talla === '45'));
});
