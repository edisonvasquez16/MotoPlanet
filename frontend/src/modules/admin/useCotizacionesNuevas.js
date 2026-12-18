import { useEffect } from 'react'
import useDatos from '../../shared/useDatos'
import { listarContactos } from './servicioAdmin'
import { suscribirCambioCotizaciones } from '../../shared/eventosAdmin'

// Cantidad de contactos (cotizaciones) sin atender, para avisar en el menú lateral.
// No existe WebSocket/push en este proyecto, así que se combinan tres mecanismos:
// - Evento inmediato en la misma pestaña (useEffect de abajo): cuando esta misma sesión
//   del panel cambia el estado de un contacto, agrega su primer producto o confirma una
//   venta, se refresca al instante sin esperar el polling.
// - visibilitychange: al volver a enfocar la pestaña se refresca, para cubrir parcialmente
//   el caso de que otra persona/pestaña haya creado un contacto nuevo (p. ej. desde WhatsApp).
// - Polling de 10s: respaldo general por si se pierde algún evento o hay cambios desde otra
//   sesión/dispositivo que no dispara ni el evento ni el cambio de visibilidad.
export default function useCotizacionesNuevas() {
  const { datos, recargar } = useDatos((signal) => listarContactos({ estado: 'NUEVA' }, signal), [])

  useEffect(() => {
    const intervalo = setInterval(recargar, 10000)
    return () => clearInterval(intervalo)
  }, [recargar])

  useEffect(() => suscribirCambioCotizaciones(recargar), [recargar])

  useEffect(() => {
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') recargar()
    }
    document.addEventListener('visibilitychange', alCambiarVisibilidad)
    return () => document.removeEventListener('visibilitychange', alCambiarVisibilidad)
  }, [recargar])

  return datos?.datos?.length ?? 0
}
