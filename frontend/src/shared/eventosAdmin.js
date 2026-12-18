// Bus de eventos minimalista para la misma pestaña, basado en window + CustomEvent.
// No hay WebSocket/push en el proyecto; esto sirve para notificar, dentro de la misma
// sesión del navegador, que algo que afecta el conteo de "cotizaciones nuevas" pudo
// haber cambiado (cambio de estado de contacto, venta confirmada, primer producto
// cotizado agregado), sin acoplar directamente los módulos que lo producen con los
// que lo consumen (p. ej. el menú lateral del admin).

const EVENTO_COTIZACIONES_CAMBIARON = 'mp-cotizaciones-cambiaron'

export function emitirCambioCotizaciones() {
  window.dispatchEvent(new CustomEvent(EVENTO_COTIZACIONES_CAMBIARON))
}

// Pensado para usarse dentro de un useEffect: devuelve la función de limpieza.
export function suscribirCambioCotizaciones(callback) {
  window.addEventListener(EVENTO_COTIZACIONES_CAMBIARON, callback)
  return () => window.removeEventListener(EVENTO_COTIZACIONES_CAMBIARON, callback)
}
