// Pruebas unitarias puras de las fórmulas de costeo/utilidad/margen (backend/src/shared/precios.js)
const test = require('node:test');
const assert = require('node:assert');
const {
  calcularUtilidad, calcularMargen, calcularPerdidaUnidad, UMBRAL_MARGEN_BAJO, repartirPrecioFijoCombo,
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

test('repartirPrecioFijoCombo: reparte proporcionalmente y la suma cuadra exacto con el precio fijo', () => {
  // Casco $320.000 y guantes $80.000 (suma $400.000), combo a $50.000:
  // casco = 320000/400000 * 50000 = 40000; guantes = 80000/400000 * 50000 = 10000
  const reparto = repartirPrecioFijoCombo(
    [{ id: 1, precioBase: 320000 }, { id: 2, precioBase: 80000 }], 50000);
  assert.strictEqual(reparto.get(1), 40000);
  assert.strictEqual(reparto.get(2), 10000);
  assert.strictEqual(reparto.get(1) + reparto.get(2), 50000);
});

test('repartirPrecioFijoCombo: el último ítem absorbe el residuo exacto del redondeo', () => {
  // 3 productos de igual precio base (100000 c/u) repartiendo 100000: cada tercio es 33333.33...
  const reparto = repartirPrecioFijoCombo(
    [{ id: 1, precioBase: 100000 }, { id: 2, precioBase: 100000 }, { id: 3, precioBase: 100000 }], 100000);
  const suma = reparto.get(1) + reparto.get(2) + reparto.get(3);
  assert.strictEqual(suma, 100000); // sin desfase por acumulación de redondeos
});

test('repartirPrecioFijoCombo: productos sin precioBase quedan fuera del reparto (null)', () => {
  const reparto = repartirPrecioFijoCombo(
    [{ id: 1, precioBase: 300000 }, { id: 2, precioBase: null }], 50000);
  assert.strictEqual(reparto.get(1), 50000); // absorbe todo el precio fijo él solo
  assert.strictEqual(reparto.get(2), null); // sin precio base, no participa
});
