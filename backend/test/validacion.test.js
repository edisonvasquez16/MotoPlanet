// Pruebas unitarias puras de backend/src/shared/validacion.js (sin BD ni servidor)
const test = require('node:test');
const assert = require('node:assert');
const {
  slugificar, bandera, enteroOpcional, textoRequerido, textoOpcional, esFechaIso, aEnteroPositivo, aBooleano,
} = require('../src/shared/validacion');

test('slugificar: normaliza tildes, espacios y símbolos a kebab-case', () => {
  assert.strictEqual(slugificar('Casco Integral X1'), 'casco-integral-x1');
  assert.strictEqual(slugificar('Año 2024 - Édición Ñandú'), 'ano-2024-edicion-nandu');
  assert.strictEqual(slugificar('  --Hola Mundo--  '), 'hola-mundo');
  assert.strictEqual(slugificar('***'), '');
  assert.strictEqual(slugificar(123), '123');
});

test('bandera: interpreta valores truthy/falsy típicos del formulario', () => {
  assert.strictEqual(bandera(undefined, 1), 1);
  assert.strictEqual(bandera(undefined), 0);
  assert.strictEqual(bandera(true), 1);
  assert.strictEqual(bandera(1), 1);
  assert.strictEqual(bandera('1'), 1);
  assert.strictEqual(bandera(false), 0);
  assert.strictEqual(bandera(0), 0);
  assert.strictEqual(bandera('0'), 0);
  assert.strictEqual(bandera('cualquier-otra-cosa'), 0);
});

test('enteroOpcional: null/undefined/"" devuelven null; valida mínimo y tipo entero', () => {
  assert.strictEqual(enteroOpcional(undefined, 'x'), null);
  assert.strictEqual(enteroOpcional(null, 'x'), null);
  assert.strictEqual(enteroOpcional('', 'x'), null);
  assert.strictEqual(enteroOpcional(5, 'x'), 5);
  assert.strictEqual(enteroOpcional(0, 'x'), 0);
  assert.throws(() => enteroOpcional(-1, 'x'));
  assert.throws(() => enteroOpcional(1.5, 'x'));
  assert.throws(() => enteroOpcional('5', 'x')); // string no es "entero" (Number.isInteger exige tipo number)
});

test('textoRequerido: exige string no vacío, recorta espacios y limita longitud', () => {
  assert.strictEqual(textoRequerido('  Hola  ', 'nombre'), 'Hola');
  assert.throws(() => textoRequerido('', 'nombre'));
  assert.throws(() => textoRequerido('   ', 'nombre'));
  assert.throws(() => textoRequerido(undefined, 'nombre'));
  assert.throws(() => textoRequerido(null, 'nombre'));
  assert.throws(() => textoRequerido('a'.repeat(501), 'nombre'));
  assert.strictEqual(textoRequerido('a'.repeat(10), 'nombre', 10), 'a'.repeat(10));
});

test('textoOpcional: vacío/null/undefined devuelven null; valida tipo y longitud', () => {
  assert.strictEqual(textoOpcional(undefined, 'x'), null);
  assert.strictEqual(textoOpcional(null, 'x'), null);
  assert.strictEqual(textoOpcional('', 'x'), null);
  assert.strictEqual(textoOpcional('  hola  ', 'x'), 'hola');
  assert.throws(() => textoOpcional('a'.repeat(2001), 'x'));
  assert.throws(() => textoOpcional(123, 'x'));
});

test('esFechaIso: exige formato YYYY-MM-DD y fecha real', () => {
  assert.strictEqual(esFechaIso('2024-01-31'), true);
  assert.strictEqual(esFechaIso('2024-13-01'), false);
  assert.strictEqual(esFechaIso('31-01-2024'), false);
  assert.strictEqual(esFechaIso('2024/01/31'), false);
  assert.strictEqual(esFechaIso(''), false);
  assert.strictEqual(esFechaIso(null), false);
  assert.strictEqual(esFechaIso(20240131), false);
});

test('aEnteroPositivo: respeta defecto, rango y rechaza no enteros', () => {
  assert.strictEqual(aEnteroPositivo(undefined, 'x', { defecto: 7 }), 7);
  assert.strictEqual(aEnteroPositivo('', 'x', { defecto: 7 }), 7);
  assert.strictEqual(aEnteroPositivo('5', 'x'), 5);
  assert.throws(() => aEnteroPositivo('0', 'x', { min: 1 }));
  assert.throws(() => aEnteroPositivo('abc', 'x'));
  assert.throws(() => aEnteroPositivo('101', 'x', { max: 100 }));
});

test('aBooleano: acepta true/false/1/0 como texto; rechaza otros valores', () => {
  assert.strictEqual(aBooleano(undefined, 'x'), undefined);
  assert.strictEqual(aBooleano('', 'x'), undefined);
  assert.strictEqual(aBooleano('true', 'x'), true);
  assert.strictEqual(aBooleano('1', 'x'), true);
  assert.strictEqual(aBooleano('false', 'x'), false);
  assert.strictEqual(aBooleano('0', 'x'), false);
  assert.throws(() => aBooleano('si', 'x'));
});
