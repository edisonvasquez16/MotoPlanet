import { solicitar, armarQuery } from './apiClient'

export const obtenerProductos = (params, signal) => solicitar(`/productos${armarQuery(params)}`, { signal })
export const obtenerProducto = (slug, signal) => solicitar(`/productos/${encodeURIComponent(slug)}`, { signal })
export const obtenerCategorias = (params = {}, signal) => solicitar(`/categorias${armarQuery(params)}`, { signal })
export const obtenerPromociones = (params = {}, signal) => solicitar(`/promociones${armarQuery(params)}`, { signal })
export const obtenerEventos = (params = {}, signal) => solicitar(`/eventos${armarQuery(params)}`, { signal })
export const obtenerTienda = (signal) => solicitar('/tienda', { signal })
export const obtenerFiltros = (params = {}, signal) => solicitar(`/productos/filtros${armarQuery(params)}`, { signal })
export const obtenerMarcas = (signal) => solicitar('/marcas', { signal })
export const obtenerHeroSlides = (signal) => solicitar('/hero-slides', { signal })
