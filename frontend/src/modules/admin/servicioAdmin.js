import { solicitar } from '../../services/apiClient'

export const login = (email, password) => solicitar('/admin/auth/login', { metodo: 'POST', cuerpo: { email, password } })
export const logout = () => solicitar('/admin/auth/logout', { metodo: 'POST' })
export const sesionActual = (signal) => solicitar('/admin/auth/yo', { signal })

export const listarRecurso = (recurso, signal) => solicitar(`/admin/${recurso}`, { signal })
export const crearRecurso = (recurso, cuerpo) => solicitar(`/admin/${recurso}`, { metodo: 'POST', cuerpo })
export const actualizarRecurso = (recurso, id, cuerpo) => solicitar(`/admin/${recurso}/${id}`, { metodo: 'PUT', cuerpo })
export const eliminarRecurso = (recurso, id) => solicitar(`/admin/${recurso}/${id}`, { metodo: 'DELETE' })

export const obtenerTiendaAdmin = (signal) => solicitar('/admin/tienda', { signal })
export const guardarTienda = (cuerpo) => solicitar('/admin/tienda', { metodo: 'PUT', cuerpo })

export const obtenerProducto = (id, signal) => solicitar(`/admin/productos/${id}`, { signal })

export const listarImagenes = (productoId, signal) => solicitar(`/admin/productos/${productoId}/imagenes`, { signal })
export const subirImagen = (productoId, archivo, textoAlt) => {
  const f = new FormData()
  f.append('imagen', archivo)
  if (textoAlt) f.append('texto_alt', textoAlt)
  return solicitar(`/admin/productos/${productoId}/imagenes`, { metodo: 'POST', formData: f })
}
export const actualizarImagen = (id, cuerpo) => solicitar(`/admin/imagenes/${id}`, { metodo: 'PUT', cuerpo })
export const eliminarImagen = (id) => solicitar(`/admin/imagenes/${id}`, { metodo: 'DELETE' })

// Hero Slider
export const listarHeroSlides = (signal) => solicitar('/admin/hero-slides', { signal })
export const obtenerHeroSlide = (id, signal) => solicitar(`/admin/hero-slides/${id}`, { signal })
export const crearHeroSlide = (cuerpo) => solicitar('/admin/hero-slides', { metodo: 'POST', cuerpo })
export const actualizarHeroSlide = (id, cuerpo) => solicitar(`/admin/hero-slides/${id}`, { metodo: 'PUT', cuerpo })
export const cambiarEstadoHeroSlide = (id, activo) => solicitar(`/admin/hero-slides/${id}/estado`, { metodo: 'PATCH', cuerpo: { activo: !!activo } })
export const reordenarHeroSlides = (ids) => solicitar('/admin/hero-slides/reordenar', { metodo: 'PATCH', cuerpo: { ids } })
export const eliminarHeroSlide = (id) => solicitar(`/admin/hero-slides/${id}`, { metodo: 'DELETE' })
export const subirImagenHero = (archivo) => {
  const f = new FormData()
  f.append('imagen', archivo)
  return solicitar('/admin/hero-slides/imagen', { metodo: 'POST', formData: f })
}

// Marcas: subida del logo (la marca ya debe existir con un id)
export const subirLogoMarca = (marcaId, archivo) => {
  const f = new FormData()
  f.append('imagen', archivo)
  return solicitar(`/admin/marcas/${marcaId}/logo`, { metodo: 'POST', formData: f })
}

// Inventario (no es CRUD genérico: consolidado/por sede + ajuste manual con trazabilidad)
export const listarInventario = (sedeId, signal) => solicitar(`/admin/inventario${sedeId ? `?sede_id=${sedeId}` : ''}`, { signal })
export const listarMovimientosInventario = (params = {}, signal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return solicitar(`/admin/inventario/movimientos${s ? `?${s}` : ''}`, { signal })
}
export const ajustarInventario = (cuerpo) => solicitar('/admin/inventario/ajuste', { metodo: 'POST', cuerpo })

// Contactos (CRM de WhatsApp): filtros, detalle con historial/productos, cambio de estado
export const listarContactos = (params = {}, signal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return solicitar(`/admin/contactos${s ? `?${s}` : ''}`, { signal })
}
export const obtenerContacto = (id, signal) => solicitar(`/admin/contactos/${id}`, { signal })
export const cambiarEstadoContacto = (id, estado, comentario) => solicitar(`/admin/contactos/${id}/estado`, { metodo: 'PATCH', cuerpo: { estado, comentario } })

// Ventas: registro administrativo RETROACTIVO de una venta ya acordada (nunca checkout en línea)
export const listarVentas = (signal) => solicitar('/admin/ventas', { signal })
export const confirmarVenta = (cuerpo) => solicitar('/admin/ventas', { metodo: 'POST', cuerpo })
