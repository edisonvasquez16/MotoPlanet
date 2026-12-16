// Lógica pura de la lista de consulta (sin React): se guarda solo slug, variante y cantidad;
// precios, nombres e imágenes se resuelven siempre con datos frescos del catálogo.
export const CLAVE_ALMACEN = 'motoplanet.consulta.v1'
export const MAX_CANTIDAD = 20
export const MAX_LINEAS = 30

export const claveLinea = ({ slug, varianteId }) => `${slug}#${varianteId ?? '-'}`

const acotar = (n) => Math.min(MAX_CANTIDAD, Math.max(1, Math.trunc(Number(n) || 1)))

// Misma clave (producto + talla) incrementa; talla distinta crea otra línea
export const agregarLinea = (lineas, { slug, varianteId = null, talla = null }, cantidad = 1) => {
  const clave = claveLinea({ slug, varianteId })
  const existente = lineas.find((l) => claveLinea(l) === clave)
  if (existente) return lineas.map((l) => (l === existente ? { ...l, cantidad: acotar(l.cantidad + cantidad) } : l))
  if (lineas.length >= MAX_LINEAS) return lineas
  return [...lineas, { slug, varianteId, talla, cantidad: acotar(cantidad) }]
}

export const cambiarCantidad = (lineas, clave, cantidad) =>
  lineas.map((l) => (claveLinea(l) === clave ? { ...l, cantidad: acotar(cantidad) } : l))

// Cambiar talla: si ya existe una línea con la nueva talla, se fusionan las cantidades
export const cambiarVariante = (lineas, clave, { varianteId, talla }) => {
  const actual = lineas.find((l) => claveLinea(l) === clave)
  if (!actual) return lineas
  const nueva = { ...actual, varianteId, talla }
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
    const base = { ...l, clave: claveLinea(l), producto, variante: null, disponible: null, precioUnitario: null, precioOriginal: null, subtotal: null }
    if (!producto) return { ...base, estado: 'no_disponible' }
    const variantes = producto.variantes ?? []
    let variante = null
    if (variantes.length) {
      variante = variantes.find((v) => v.id === l.varianteId) ?? variantes.find((v) => v.talla === l.talla) ?? null
      if (!variante) return { ...base, estado: 'elegir_talla' }
    }
    const fuente = variante ?? producto
    const precioUnitario = precioDe(fuente)
    const precioOriginal = fuente.precio != null && precioUnitario != null && precioUnitario < fuente.precio ? fuente.precio : null
    return {
      ...base, estado: 'ok', variante,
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
