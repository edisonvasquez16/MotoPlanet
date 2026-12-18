// Pruebas unitarias puras de validarColores/validarVariantesPlanas (backend/src/modules/admin/recursos.js)
// No requieren BD: son funciones de normalización de datos de entrada antes de persistir.
const test = require('node:test');
const assert = require('node:assert');
const { validarColores, validarVariantesPlanas } = require('../src/modules/admin/recursos');

const esValidacion = (e) => e.estado === 422 && e.codigo === 'VALIDACION';

test('validarVariantesPlanas: normaliza tallas alfabéticas a mayúsculas y conserva numéricas', () => {
  const r = validarVariantesPlanas([{ talla: 'm' }, { talla: '42' }], false);
  assert.strictEqual(r[0].talla, 'M');
  assert.strictEqual(r[1].talla, '42');
});

test('validarVariantesPlanas: rechaza talla vacía, muy larga, repetida o lista no-array/ > 20', () => {
  assert.throws(() => validarVariantesPlanas([{ talla: '' }], false), esValidacion);
  assert.throws(() => validarVariantesPlanas([{ talla: 'a'.repeat(11) }], false), esValidacion);
  assert.throws(() => validarVariantesPlanas([{ talla: 'M' }, { talla: 'm' }], false), esValidacion, 'mayúsculas normalizadas colisionan');
  assert.throws(() => validarVariantesPlanas('no-es-lista', false), esValidacion);
  assert.throws(() => validarVariantesPlanas(Array.from({ length: 21 }, (_, i) => ({ talla: String(i) })), false), esValidacion);
});

test('validarVariantesPlanas: soloTallas=true ignora precio (siempre null)', () => {
  const r = validarVariantesPlanas([{ talla: 'M', precio: 50000 }], true);
  assert.strictEqual(r[0].precioVenta, null);
  assert.strictEqual(r[0].precioCosto, null);
  assert.strictEqual(r[0].soloTallas, true);
});

test('validarVariantesPlanas: valida precio cuando no es soloTallas (disponible ya no se acepta como input)', () => {
  const r = validarVariantesPlanas([{ talla: 'M', precio: 50000 }], false);
  assert.strictEqual(r[0].precioVenta, 50000);
  assert.strictEqual(r[0].disponible, undefined);
  assert.throws(() => validarVariantesPlanas([{ talla: 'M', precio: -5 }], false), esValidacion);
});

test('validarColores: formato nuevo valida colorId, límite de 10 y colores repetidos', () => {
  const colores = validarColores({ colores: [{ colorId: 1, variantes: [{ talla: 'M' }] }] });
  assert.strictEqual(colores[0].colorId, 1);
  assert.throws(() => validarColores({ colores: [{ colorId: 0, variantes: [] }] }), esValidacion);
  assert.throws(() => validarColores({ colores: [{ colorId: 1, variantes: [] }, { colorId: 1, variantes: [] }] }), esValidacion);
  assert.throws(() => validarColores({ colores: Array.from({ length: 11 }, (_, i) => ({ colorId: i + 1, variantes: [] })) }), esValidacion);
  assert.throws(() => validarColores({ colores: 'no-es-lista' }), esValidacion);
});

test('validarColores: formato viejo (variantes/tallas planas) crea color implícito "Único"', () => {
  const porVariantes = validarColores({ variantes: [{ talla: 'M', precio: 1000 }] });
  assert.strictEqual(porVariantes[0].esUnico, true);
  assert.strictEqual(porVariantes[0].colorId, null);
  assert.strictEqual(porVariantes[0].variantes[0].precioVenta, 1000);

  const porTallasArray = validarColores({ tallas: ['M', 'L'] });
  assert.deepStrictEqual(porTallasArray[0].variantes.map((v) => v.talla), ['M', 'L']);
  assert.strictEqual(porTallasArray[0].variantes[0].soloTallas, true, 'tallas planas no traen precio');
});

test('validarColores: sin colores/variantes/tallas devuelve undefined (no toca relaciones existentes)', () => {
  assert.strictEqual(validarColores({}), undefined);
  assert.strictEqual(validarColores({ nombre: 'Producto X' }), undefined);
});
