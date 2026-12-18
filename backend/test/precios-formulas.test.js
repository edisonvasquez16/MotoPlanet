// Pruebas unitarias puras de las fórmulas de costeo/utilidad/margen (backend/src/shared/precios.js)
const test = require('node:test');
const assert = require('node:assert');
const {
  calcularUtilidad, calcularMargen, calcularPerdidaUnidad, UMBRAL_MARGEN_BAJO,
} = require('../src/shared/precios');

test('calcularUtilidad: null si falta costo o venta; resta simple en caso normal', () => {
  assert.strictEqual(calcularUtilidad(null, 100), null);
  assert.strictEqual(calcularUtilidad(100, null), null);
  assert.strictEqual(calcularUtilidad(undefined, 100), null);
  assert.strictEqual(calcularUtilidad(60, 100), 40);
  assert.strictEqual(calcularUtilidad(100, 60), -40); // venta < costo: utilidad negativa
});

test('calcularMargen: null si falta costo/venta o venta es 0; redondeo a 1 decimal', () => {
  assert.strictEqual(calcularMargen(null, 100), null);
  assert.strictEqual(calcularMargen(100, null), null);
  assert.strictEqual(calcularMargen(100, 0), null); // división por cero indefinida
  assert.strictEqual(calcularMargen(60, 100), 40);
  assert.strictEqual(calcularMargen(100, 60), -66.7); // venta < costo: margen negativo
  assert.strictEqual(calcularMargen(85, 100), 15); // exactamente en el umbral
});

test('UMBRAL_MARGEN_BAJO es 15', () => {
  assert.strictEqual(UMBRAL_MARGEN_BAJO, 15);
});

test('calcularPerdidaUnidad: null si falta costo; positivo = pérdida, negativo/cero = rentable', () => {
  assert.strictEqual(calcularPerdidaUnidad(null, 50), null);
  assert.strictEqual(calcularPerdidaUnidad(100, 60), 40); // vende 40 por debajo del costo: pérdida
  assert.strictEqual(calcularPerdidaUnidad(60, 100), -40); // rentable
  assert.strictEqual(calcularPerdidaUnidad(60, 60), 0); // ni pérdida ni ganancia
});
