// Lógica pura del Hero Slider
import test from 'node:test'
import assert from 'node:assert'
import {
  normalizarDuracion, siguienteIndice, ajustarIndice, esEnlaceExterno, esRutaInterna, idsPromocionesEnSlides, validarArchivoImagen, moverElemento,
} from '../src/modules/home/heroSlides.js'

test('normaliza la duración a 3..30 con defecto 6', () => {
  assert.strictEqual(normalizarDuracion(undefined), 6)
  assert.strictEqual(normalizarDuracion(null), 6)
  assert.strictEqual(normalizarDuracion('abc'), 6)
  assert.strictEqual(normalizarDuracion(1), 3)
  assert.strictEqual(normalizarDuracion(99), 30)
  assert.strictEqual(normalizarDuracion('8'), 8)
  assert.strictEqual(normalizarDuracion(7.6), 8)
})

test('índice circular y ajuste al cambiar la lista', () => {
  assert.strictEqual(siguienteIndice(0, 3), 1)
  assert.strictEqual(siguienteIndice(2, 3), 0)
  assert.strictEqual(siguienteIndice(0, 3, -1), 2)
  assert.strictEqual(siguienteIndice(0, 0), 0)
  assert.strictEqual(ajustarIndice(4, 2), 0)
  assert.strictEqual(ajustarIndice(1, 2), 1)
})

test('detecta enlaces externos e internos', () => {
  assert.ok(esEnlaceExterno('https://ejemplo.com'))
  assert.ok(esEnlaceExterno('HTTP://x.co'))
  assert.ok(!esEnlaceExterno('/cascos'))
  assert.ok(!esEnlaceExterno('javascript:alert(1)'))
  assert.ok(esRutaInterna('/#eventos'))
  assert.ok(!esRutaInterna('//evil.com'))
  assert.ok(!esRutaInterna(null))
})

test('ids de promociones y utilidades admin', () => {
  assert.deepStrictEqual(idsPromocionesEnSlides([{ tipo: 'promocion', referencia: { id: 4 } }, { tipo: 'evento', referencia: { id: 1 } }, { tipo: 'promocion', referencia: null }]), [4])
  assert.strictEqual(validarArchivoImagen({ type: 'image/gif', size: 10 }), 'Formato no permitido: usa JPG, PNG o WebP.')
  assert.strictEqual(validarArchivoImagen({ type: 'image/png', size: 4 * 1024 * 1024 }), 'La imagen supera 3 MB.')
  assert.strictEqual(validarArchivoImagen({ type: 'image/webp', size: 1000 }), null)
  assert.deepStrictEqual(moverElemento([1, 2, 3], 0, 2), [2, 3, 1])
  assert.deepStrictEqual(moverElemento([1, 2, 3], 0, 5), [1, 2, 3])
})
