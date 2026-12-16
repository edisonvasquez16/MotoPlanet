const formatoCOP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

export const formatearPrecio = (valor) => formatoCOP.format(valor)

export const formatearFecha = (iso) => {
  if (!iso) return ''
  const [a, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(a, m - 1, d))
}

export const textoDescuento = (promocion) =>
  promocion.tipo === 'porcentaje' ? `${promocion.valor}% de descuento` : `Precio especial ${formatearPrecio(promocion.valor)}`
