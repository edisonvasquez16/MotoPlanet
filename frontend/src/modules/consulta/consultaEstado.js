// Lógica pura de la lista de consulta (sin React): se guarda solo slug, color, variante y cantidad;
// precios, nombres e imágenes se resuelven siempre con datos frescos del catálogo.
// v2: incorpora `colorId` en la clave de línea (jerarquía Producto -> Color -> Talla, ver plan §9 punto 7).
// Los datos guardados con la clave v1 simplemente no calzan con este formato y se descartan al deserializar
// (ruptura controlada y aceptada; no se migra el histórico).
export const CLAVE_ALMACEN = 'motoplanet.consulta.v2'
export const MAX_CANTIDAD = 20
export const MAX_LINEAS = 30

export const claveLinea = ({ slug, colorId, varianteId }) => `${slug}#${colorId ?? '-'}#${varianteId ?? '-'}`

const acotar = (n) => Math.min(MAX_CANTIDAD, Math.max(1, Math.trunc(Number(n) || 1)))

// Misma clave (producto + color + talla) incrementa; color o talla distintos crean otra línea
export const agregarLinea = (lineas, { slug, colorId = null, varianteId = null, talla = null }, cantidad = 1) => {
  const clave = claveLinea({ slug, colorId, varianteId })
  const existente = lineas.find((l) => claveLinea(l) === clave)
  if (existente) return lineas.map((l) => (l === existente ? { ...l, cantidad: acotar(l.cantidad + cantidad) } : l))
  if (lineas.length >= MAX_LINEAS) return lineas
  return [...lineas, { slug, colorId, varianteId, talla, cantidad: acotar(cantidad) }]
}

export const cambiarCantidad = (lineas, clave, cantidad) =>
  lineas.map((l) => (claveLinea(l) === clave ? { ...l, cantidad: acotar(cantidad) } : l))

// Cambiar color y/o talla: si ya existe una línea con la nueva combinación, se fusionan las cantidades
export const cambiarColorYVariante = (lineas, clave, { colorId, varianteId, talla }) => {
  const actual = lineas.find((l) => claveLinea(l) === clave)
  if (!actual) return lineas
  const nueva = { ...actual, colorId, varianteId, talla }
  const claveNueva = claveLinea(nueva)
  if (claveNueva === clave) return lineas
  const destino = lineas.find((l) => claveLinea(l) === claveNueva)
  if (destino) {
    return lineas.filter((l) => l !== actual).map((l) => (l === destino ? { ...l, cantidad: acotar(l.cantidad + actual.cantidad) } : l))
  }
  return lineas.map((l) => (l === actual ? nueva : l))
}

export const eliminarLinea = (lineas, clave) => lineas.filter((l) => claveLinea(l) !== clave)

export const totalUnidades = (lineas) => lineas.reduce((s, l) => s + l.cantidad, 0)

// Lectura tolerante: datos corruptos o de otra versión se descartan sin romper la app
export const deserializar = (texto) => {
  try {
    const datos = JSON.parse(texto)
    if (!Array.isArray(datos)) return []
    return datos
      .filter((l) => l && typeof l.slug === 'string' && l.slug)
      .slice(0, MAX_LINEAS)
      .map((l) => ({
        slug: l.slug,
        colorId: Number.isInteger(l.colorId) ? l.colorId : null,
        varianteId: Number.isInteger(l.varianteId) ? l.varianteId : null,
        talla: typeof l.talla === 'string' ? l.talla : null,
        cantidad: acotar(l.cantidad),
      }))
  } catch {
    return []
  }
}

const precioDe = (fuente) => fuente?.precioConDescuento ?? fuente?.precio ?? null

// Cruza las líneas guardadas con los productos actuales.
// estado: 'ok' | 'no_disponible' (producto inactivo/eliminado) | 'elegir_talla' (la talla ya no existe)
export const resolverLineas = (lineas, productos) => {
  const porSlug = new Map(productos.map((p) => [p.slug, p]))
  return lineas.map((l) => {
    const producto = porSlug.get(l.slug) ?? null
    const base = { ...l, clave: claveLinea(l), producto, color: null, variante: null, disponible: null, precioUnitario: null, precioOriginal: null, subtotal: null }
    if (!producto) return { ...base, estado: 'no_disponible' }
    // Resuelve primero el color (si el producto tiene colores), luego la variante dentro de ese color.
    const colores = producto.colores ?? []
    const color = colores.length ? (colores.find((c) => c.id === l.colorId) ?? colores[0]) : null
    const variantes = color ? (color.variantes ?? []) : (producto.variantes ?? [])
    let variante = null
    if (variantes.length) {
      variante = variantes.find((v) => v.id === l.varianteId) ?? variantes.find((v) => v.talla === l.talla) ?? null
      if (!variante) return { ...base, color, estado: 'elegir_talla' }
    }
    const fuente = variante ?? producto
    const precioUnitario = precioDe(fuente)
    const precioOriginal = fuente.precio != null && precioUnitario != null && precioUnitario < fuente.precio ? fuente.precio : null
    return {
      ...base, estado: 'ok', color, variante,
      colorNombre: color?.nombre ?? null,
      talla: variante?.talla ?? null,
      disponible: fuente.disponible ?? null,
      precioUnitario, precioOriginal,
      subtotal: precioUnitario == null ? null : precioUnitario * l.cantidad,
    }
  })
}

// Los productos sin precio NO cuentan como $0: se excluyen del total y se informan aparte
export const calcularTotales = (resueltas) => {
  const validas = resueltas.filter((l) => l.estado === 'ok')
  const conPrecio = validas.filter((l) => l.subtotal != null)
  return {
    unidades: validas.reduce((s, l) => s + l.cantidad, 0),
    total: conPrecio.length ? conPrecio.reduce((s, l) => s + l.subtotal, 0) : null,
    sinPrecio: validas.length - conPrecio.length,
    lineasValidas: validas.length,
  }
}
