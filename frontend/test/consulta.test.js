// Lógica pura de la lista de consulta y del mensaje consolidado de WhatsApp
import test from 'node:test'
import assert from 'node:assert'
import {
  agregarLinea, cambiarColorYVariante, cambiarCantidad, deserializar, resolverLineas, calcularTotales, claveLinea, MAX_CANTIDAD,
} from '../src/modules/consulta/consultaEstado.js'
import { mensajeConsulta, construirEnlaceWhatsApp, MAX_TEXTO_CODIFICADO } from '../src/modules/whatsapp/whatsapp.js'

const casco = {
  slug: 'casco', nombre: 'Casco X1', referencia: 'CI-X1', marca: { nombre: 'LS2' }, precio: 500000, precioConDescuento: 450000, disponible: true,
  variantes: [
    { id: 1, talla: 'M', precio: 500000, precioConDescuento: 450000, disponible: true },
    { id: 2, talla: 'L', precio: 520000, precioConDescuento: null, disponible: false },
  ],
}
const intercom = { slug: 'intercom', nombre: 'Intercom', referencia: null, precio: 390000, precioConDescuento: null, variantes: [] }
const maleta = { slug: 'maleta', nombre: 'Maleta', precio: null, precioConDescuento: null, variantes: [] }

test('agrupa por producto y talla', () => {
  let l = agregarLinea([], { slug: 'casco', varianteId: 1, talla: 'M' })
  l = agregarLinea(l, { slug: 'casco', varianteId: 1, talla: 'M' })
  l = agregarLinea(l, { slug: 'casco', varianteId: 2, talla: 'L' })
  l = agregarLinea(l, { slug: 'intercom' })
  l = agregarLinea(l, { slug: 'intercom' })
  assert.deepStrictEqual(l.map((x) => [claveLinea(x), x.cantidad]), [['casco#-#1', 2], ['casco#-#2', 1], ['intercom#-#-', 2]])
})

test('cambiar a una talla ya presente fusiona cantidades', () => {
  const l = [{ slug: 'casco', colorId: null, varianteId: 1, talla: 'M', cantidad: 2 }, { slug: 'casco', colorId: null, varianteId: 2, talla: 'L', cantidad: 3 }]
  const r = cambiarColorYVariante(l, 'casco#-#2', { colorId: null, varianteId: 1, talla: 'M' })
  assert.deepStrictEqual(r, [{ slug: 'casco', colorId: null, varianteId: 1, talla: 'M', cantidad: 5 }])
})

test('cantidad acotada entre 1 y el máximo', () => {
  const l = [{ slug: 'intercom', colorId: null, varianteId: null, talla: null, cantidad: 1 }]
  assert.strictEqual(cambiarCantidad(l, 'intercom#-#-', 0)[0].cantidad, 1)
  assert.strictEqual(cambiarCantidad(l, 'intercom#-#-', 999)[0].cantidad, MAX_CANTIDAD)
})

test('deserializar tolera datos corruptos', () => {
  assert.deepStrictEqual(deserializar('no-json'), [])
  assert.deepStrictEqual(deserializar('{"a":1}'), [])
  assert.deepStrictEqual(deserializar('[{"slug":"x","cantidad":"3"},{"nada":1}]'), [{ slug: 'x', colorId: null, varianteId: null, talla: null, cantidad: 3 }])
})

test('resuelve precios vigentes, sin precio y productos retirados', () => {
  const lineas = [
    { slug: 'casco', varianteId: 1, talla: 'M', cantidad: 2 },
    { slug: 'casco', varianteId: 99, talla: 'L', cantidad: 1 }, // id cambió: re-enlaza por talla
    { slug: 'casco', varianteId: 50, talla: 'XS', cantidad: 1 }, // talla eliminada
    { slug: 'maleta', varianteId: null, talla: null, cantidad: 1 },
    { slug: 'retirado', varianteId: null, talla: null, cantidad: 1 },
  ]
  const r = resolverLineas(lineas, [casco, maleta])
  assert.deepStrictEqual(r.map((x) => x.estado), ['ok', 'ok', 'elegir_talla', 'ok', 'no_disponible'])
  assert.strictEqual(r[0].subtotal, 900000)
  assert.strictEqual(r[0].precioOriginal, 500000)
  assert.strictEqual(r[1].precioUnitario, 520000)
  assert.strictEqual(r[1].disponible, false)
  assert.strictEqual(r[3].subtotal, null)
  const t = calcularTotales(r)
  assert.deepStrictEqual(t, { unidades: 4, total: 1420000, sinPrecio: 1, lineasValidas: 3 })
})

test('si ningún producto tiene precio, no hay total (no es $0)', () => {
  const r = resolverLineas([{ slug: 'maleta', varianteId: null, talla: null, cantidad: 2 }], [maleta])
  assert.strictEqual(calcularTotales(r).total, null)
})

test('mensaje consolidado con tallas, referencia, total y aviso', () => {
  const r = resolverLineas([
    { slug: 'casco', varianteId: 1, talla: 'M', cantidad: 1 },
    { slug: 'intercom', varianteId: null, talla: null, cantidad: 2 },
    { slug: 'maleta', varianteId: null, talla: null, cantidad: 1 },
  ], [casco, intercom, maleta])
  const { texto, omitidos } = mensajeConsulta(r, calcularTotales(r))
  assert.strictEqual(omitidos, 0)
  assert.match(texto, /^Hola, MotoPlanet Popayán\./)
  assert.match(texto, /1\. LS2 Casco X1\n- Ref\.: CI-X1\n- Talla: M\n- Cantidad: 1/)
  assert.match(texto, /2\. Intercom\n- Cantidad: 2/)
  assert.match(texto, /3\. Maleta\n- Cantidad: 1\n- Precio: a consultar/)
  assert.match(texto, /Total estimado de referencia: \$\s?1\.230\.000 COP/)
  assert.match(texto, /No incluye 1 producto con precio a consultar/)
  assert.match(texto, /no una orden de compra/)
  const url = construirEnlaceWhatsApp('3001234567', texto)
  assert.ok(url.startsWith('https://wa.me/573001234567?text='))
  assert.strictEqual(decodeURIComponent(url.split('text=')[1]), texto)
})

test('mensajes largos se truncan con "y N productos más"', () => {
  const productos = Array.from({ length: 30 }, (_, i) => ({ ...intercom, slug: `p${i}`, nombre: `Producto con nombre bastante largo número ${i}`, referencia: `REF-${i}` }))
  const r = resolverLineas(productos.map((p) => ({ slug: p.slug, varianteId: null, talla: null, cantidad: 1 })), productos)
  const m = mensajeConsulta(r, calcularTotales(r))
  assert.ok(m.omitidos > 0)
  assert.ok(encodeURIComponent(m.texto).length <= MAX_TEXTO_CODIFICADO)
  assert.match(m.texto, new RegExp(`… y ${m.omitidos} productos más`))
  assert.match(m.texto, /Total estimado de referencia: \$\s?11\.700\.000/) // el total sigue cubriendo todo
})

test('sin líneas válidas no hay mensaje', () => {
  assert.strictEqual(mensajeConsulta([], calcularTotales([])), null)
})
