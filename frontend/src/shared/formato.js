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

// Recibe un timestamp SQLite tipo 'YYYY-MM-DD HH:MM:SS' (o con 'T') y lo muestra en formato
// corto es-CO con fecha y hora, útil para historiales/auditoría donde la hora sí importa.
export const formatearFechaHora = (valor) => {
  if (!valor) return ''
  const normalizado = valor.includes('T') ? valor : valor.replace(' ', 'T')
  const fecha = new Date(normalizado)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' }).format(fecha)
}

export const textoDescuento = (promocion) =>
  promocion.tipo === 'porcentaje' ? `${promocion.valor}% de descuento` : `Precio especial ${formatearPrecio(promocion.valor)}`
