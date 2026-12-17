// Contrato de variantes del catálogo (jerarquía producto → color → talla del esquema consolidado)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'mp_var_'));
process.env.DB_PATH = path.join(carpeta, 'prueba.db');
process.env.UPLOADS_DIR = path.join(carpeta, 'uploads');

const { ejecutar, cerrar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const catalogo = require('../src/modules/catalogo/catalogo.servicio');

test.after(async () => {
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('productos exponen colores, variantes aplanadas, requiereTalla y filtro slugs', async () => {
  await sembrar();
  const { datos } = await catalogo.consultar({ slugs: 'casco-integral-x1,candado-de-disco,no-existe', limite: '50' });
  assert.strictEqual(datos.length, 2);
  const casco = datos.find((p) => p.slug === 'casco-integral-x1');
  const sinTalla = datos.find((p) => p.slug === 'candado-de-disco');

  assert.strictEqual(sinTalla.requiereTalla, false);
  assert.deepStrictEqual(sinTalla.variantes, []);
  assert.strictEqual(sinTalla.tieneColores, false);

  assert.strictEqual(casco.requiereTalla, true);
  assert.strictEqual(casco.tieneColores, false); // color único, sin swatches
  assert.deepStrictEqual(casco.tallas, ['XS', 'S', 'M', 'L', 'XL', 'XXL']);
  assert.strictEqual(casco.colores.length, 1);
  const m = casco.variantes.find((v) => v.talla === 'M');
  const xxl = casco.variantes.find((v) => v.talla === 'XXL');
  // Hereda precio del producto; la promoción vigente (10%) se aplica una sola vez
  assert.strictEqual(m.precio, casco.precio);
  assert.strictEqual(m.precioConDescuento, casco.precioConDescuento);
  assert.strictEqual(xxl.precio, 480000);
  assert.strictEqual(xxl.precioConDescuento, 432000);
  assert.ok(Number.isInteger(m.id));

  const chaqueta = (await catalogo.consultar({ slugs: 'chaqueta-cordura-ruta', limite: '50' })).datos[0];
  assert.strictEqual(chaqueta.tieneColores, true);
  assert.strictEqual(chaqueta.colores.length, 3);
  const negro = chaqueta.colores.find((c) => c.slug === 'negro');
  assert.deepStrictEqual(negro.variantes.map((v) => v.talla), ['S', 'M', 'L', 'XL', 'XXL']);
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
