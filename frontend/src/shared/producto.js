// Utilidades de presentación de producto (sin JSX)
export const porcentajeDescuento = (p) => {
  if (p.precio == null || p.precioConDescuento == null || p.precio <= 0 || p.precioConDescuento >= p.precio) return 0
  return Math.round((1 - p.precioConDescuento / p.precio) * 100)
}

export const textoDisponibilidad = (disponible) =>
  disponible === true ? 'Disponible' : disponible === false ? 'Agotado' : 'Consultar disponibilidad'

// Texto de existencias consolidadas (suma entre sedes); null/undefined cuando no aplica mostrarlo
export const textoExistencias = (existencias) => {
  if (existencias == null || existencias <= 0) return null
  return existencias === 1 ? '1 unidad disponible' : `${existencias} unidades disponibles`
}

export const imagenPrincipal = (p) => (p.imagenes ?? []).find((i) => i.principal) ?? (p.imagenes ?? [])[0]

// Capitalización consistente: solo normaliza nombres escritos TODO EN MAYÚSCULAS.
// Respeta siglas/modelos cortos o con dígitos (LS2, MT, K3).
export const normalizarNombre = (texto = '') => {
  const t = String(texto).trim().replace(/\s+/g, ' ')
  if (!/[A-ZÁÉÍÓÚÑ]{4,}/.test(t) || t !== t.toUpperCase()) return t
  return t.split(' ').map((p) => {
    if (/\d/.test(p) || p.length <= 3) return p
    return p.charAt(0) + p.slice(1).toLowerCase()
  }).join(' ')
}

// Insignias de la tarjeta: máximo 2, por prioridad (oferta > agotado > nuevo)
export const insigniasProducto = (p) => {
  const pct = porcentajeDescuento(p)
  return [
    pct > 0 && { tipo: 'descuento', texto: `-${pct}%` },
    p.disponible === false && { tipo: 'agotado', texto: 'Agotado' },
    p.esNuevo && { tipo: 'nuevo', texto: 'Nuevo' },
  ].filter(Boolean).slice(0, 2)
}

// Línea secundaria: referencia y/o rango de tallas, si existen
export const detalleProducto = (p) => {
  const partes = []
  if (p.referencia) partes.push(`Ref. ${p.referencia}`)
  const tallas = p.tallas ?? []
  if (tallas.length) partes.push(tallas.length === 1 ? `Talla ${tallas[0]}` : `Tallas ${tallas[0]}–${tallas[tallas.length - 1]}`)
  return partes.join(' · ')
}

// Color por defecto de un producto: el primero con variantes, o el primero disponible, o null.
export const colorPorDefecto = (p) => {
  const colores = p?.colores ?? []
  if (!colores.length) return null
  return colores.find((c) => (c.variantes ?? []).length > 0) ?? colores[0]
}

// Variantes del color activo (o del color por defecto si no se indica ninguno)
export const variantesDeColor = (p, color) => {
  const activo = color ?? colorPorDefecto(p)
  return activo?.variantes ?? p?.variantes ?? []
}

// Imágenes a mostrar: generales (colorId == null) + las específicas del color activo
export const imagenesDeColor = (p, color) => {
  const imagenes = p?.imagenes ?? []
  if (!color) return imagenes
  return imagenes.filter((img) => img.colorId == null || img.colorId === color.id)
}
