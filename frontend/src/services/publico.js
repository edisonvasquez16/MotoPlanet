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
export const obtenerMarca = (slug, params = {}, signal) => solicitar(`/marcas/${encodeURIComponent(slug)}${armarQuery(params)}`, { signal })
export const obtenerColores = (signal) => solicitar('/colores', { signal })
export const obtenerMotosModelos = (params = {}, signal) => solicitar(`/motos-modelos${armarQuery(params)}`, { signal })
export const obtenerCascosModelos = (params = {}, signal) => solicitar(`/cascos-modelos${armarQuery(params)}`, { signal })
// Único POST público del sistema (ver plan §4/§11): captura nombre/teléfono antes de abrir WhatsApp.
export const crearContacto = (cuerpo) => solicitar('/contactos', { metodo: 'POST', cuerpo })
