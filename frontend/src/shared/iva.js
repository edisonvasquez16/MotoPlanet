// Espejo exacto de backend/src/shared/precios.js::calcularDesgloseIva, para previsualizar en
// vivo el desglose de IVA en el carrito sin llamar al backend por cada tecla. El precio final
// de la línea nunca cambia: el IVA se calcula "por dentro" (impuesto incluido), nunca se suma.
export function calcularDesgloseIva(precioFinal, porcentajeIva) {
  if (precioFinal == null) return { iva: 0, base: 0 }
  if (!porcentajeIva) return { iva: 0, base: precioFinal }
  const iva = Math.round(precioFinal * (porcentajeIva / (100 + porcentajeIva)))
  return { iva, base: precioFinal - iva }
}
