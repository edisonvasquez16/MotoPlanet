// Respaldo estático del menú: se usa solo mientras carga o si falla `GET /api/categorias`.
// El menú real viene del Backend (categorías y subcategorías activas); `descuentos` es fija.
// `tipo: 'categoria'` filtra por categoría; `tipo: 'descuentos'` filtra por promoción vigente.
export const DESCUENTOS = { slug: 'descuentos', nombre: 'Descuentos', tipo: 'descuentos', subcategorias: [] }

export const SECCIONES = [
  { slug: 'cascos', nombre: 'Cascos', tipo: 'categoria', subcategorias: [] },
  { slug: 'chaquetas', nombre: 'Chaquetas', tipo: 'categoria', subcategorias: [] },
  { slug: 'guantes', nombre: 'Guantes', tipo: 'categoria', subcategorias: [] },
  { slug: 'botas', nombre: 'Botas', tipo: 'categoria', subcategorias: [] },
  { slug: 'accesorios', nombre: 'Accesorios', tipo: 'categoria', subcategorias: [] },
  { slug: 'protecciones', nombre: 'Protecciones', tipo: 'categoria', subcategorias: [] },
  DESCUENTOS,
]

export const criterioDeSeccion = (seccion, subcategoria) => {
  if (seccion.tipo === 'descuentos') return { enPromocion: true }
  return subcategoria ? { categoria: seccion.slug, subcategoria } : { categoria: seccion.slug }
}
