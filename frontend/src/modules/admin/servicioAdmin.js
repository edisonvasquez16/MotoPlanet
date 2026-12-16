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
