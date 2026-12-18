// Unitarios: fórmula de desglose de IVA incluido en el precio final (el precio NUNCA se incrementa).
const test = require('node:test');
const assert = require('node:assert');
const { calcularDesgloseIva } = require('../src/shared/precios');

test('calcularDesgloseIva: 119000 al 19% → IVA 19000, base 100000', () => {
  const { iva, base } = calcularDesgloseIva(119000, 19);
  assert.strictEqual(iva, 19000);
  assert.strictEqual(base, 100000);
});

test('calcularDesgloseIva: 119000 al 5% → IVA 5667, base 113333', () => {
  const { iva, base } = calcularDesgloseIva(119000, 5);
  assert.strictEqual(iva, 5667);
  assert.strictEqual(base, 113333);
});

test('calcularDesgloseIva: porcentaje 0 → sin IVA, toda la base es el precio', () => {
  const { iva, base } = calcularDesgloseIva(119000, 0);
  assert.strictEqual(iva, 0);
  assert.strictEqual(base, 119000);
});

test('calcularDesgloseIva: porcentaje null/undefined → sin IVA', () => {
  assert.deepStrictEqual(calcularDesgloseIva(119000, null), { iva: 0, base: 119000 });
  assert.deepStrictEqual(calcularDesgloseIva(119000, undefined), { iva: 0, base: 119000 });
});

test('calcularDesgloseIva: precioFinal 0 → iva y base en 0', () => {
  assert.deepStrictEqual(calcularDesgloseIva(0, 19), { iva: 0, base: 0 });
});

test('calcularDesgloseIva: precioFinal null/undefined → iva 0 y base 0', () => {
  assert.deepStrictEqual(calcularDesgloseIva(null, 19), { iva: 0, base: 0 });
  assert.deepStrictEqual(calcularDesgloseIva(undefined, 19), { iva: 0, base: 0 });
});

test('calcularDesgloseIva: iva + base siempre suma exactamente el precioFinal (consistencia de redondeo)', () => {
  const casos = [
    [119000, 19], [119000, 5], [100000, 16], [1, 19], [999999, 19], [250000, 8.5], [0, 19], [119000, 0],
  ];
  for (const [precioFinal, pct] of casos) {
    const { iva, base } = calcularDesgloseIva(precioFinal, pct);
    assert.strictEqual(iva + base, precioFinal, `falla para precioFinal=${precioFinal} pct=${pct}`);
  }
});
