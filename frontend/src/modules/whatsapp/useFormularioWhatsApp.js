import { useState, useCallback } from 'react'
import { useTienda } from '../tienda/useTienda'
import { construirEnlaceWhatsApp } from './whatsapp'

// Encapsula el flujo "capturar datos -> crear contacto -> abrir WhatsApp" para cualquier botón.
// `armarMensaje(nombre)` construye el texto final (puede incluir el nombre capturado).
// El formulario de contacto se solicita siempre antes de abrir el enlace, sin recordar
// datos entre consultas: cada consulta real exige confirmar nombre y celular de nuevo.
export default function useFormularioWhatsApp() {
  const { tienda } = useTienda()
  const [dialogoAbierto, setDialogoAbierto] = useState(false)
  const [armarMensajePendiente, setArmarMensajePendiente] = useState(null)

  const abrirEnlace = useCallback((nombre, armarMensaje) => {
    const href = construirEnlaceWhatsApp(tienda?.whatsapp, armarMensaje(nombre))
    if (href) window.open(href, '_blank', 'noopener')
  }, [tienda])

  const solicitar = useCallback((armarMensaje) => {
    setArmarMensajePendiente(() => armarMensaje)
    setDialogoAbierto(true)
  }, [])

  const confirmarDesdeFormulario = useCallback((nombre) => {
    setDialogoAbierto(false)
    if (armarMensajePendiente) abrirEnlace(nombre, armarMensajePendiente)
  }, [armarMensajePendiente, abrirEnlace])

  return {
    dialogoAbierto,
    cerrarDialogo: () => setDialogoAbierto(false),
    solicitar,
    confirmarDesdeFormulario,
    habilitado: !!tienda?.whatsapp,
  }
}
