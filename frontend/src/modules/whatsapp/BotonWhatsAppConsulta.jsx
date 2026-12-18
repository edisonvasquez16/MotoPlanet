import { useEffect } from 'react'
import { IconButton, Tooltip } from '@mui/material'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import useFormularioWhatsApp from './useFormularioWhatsApp'
import FormularioContacto from './FormularioContacto'

// Versión compacta (icono) del botón de WhatsApp, usada en tarjetas de producto.
// `antesDeConsultar`: si se indica (producto con color y/o talla por elegir), se invoca al pulsar
// y debe abrir el diálogo de color/talla; el formulario de contacto y wa.me solo se abren después,
// cuando quien llama invoque manualmente el flujo normal tras confirmar esa elección.
// `exponerSolicitar`: callback opcional al que se le entrega la función `solicitar` de este botón,
// para que quien llama pueda continuar el flujo de WhatsApp (formulario de contacto -> wa.me) una vez
// resuelta la elección de color/talla en su propio diálogo.
export default function BotonWhatsAppConsulta({ armarMensaje, etiqueta, origen, productos, antesDeConsultar, exponerSolicitar, sx }) {
  const { dialogoAbierto, cerrarDialogo, solicitar, confirmarDesdeFormulario, habilitado } = useFormularioWhatsApp()

  useEffect(() => { exponerSolicitar?.(solicitar) }, [exponerSolicitar, solicitar])

  return (
    <>
      <Tooltip title="Consultar">
        <span>
          <IconButton
            onClick={() => (antesDeConsultar ? antesDeConsultar() : solicitar(armarMensaje))} disabled={!habilitado} aria-label={etiqueta}
            sx={{ bgcolor: 'whatsapp.main', color: 'common.white', '&:hover': { bgcolor: 'success.dark' }, ...sx }}
          >
            <WhatsAppIcon />
          </IconButton>
        </span>
      </Tooltip>
      <FormularioContacto
        abierto={dialogoAbierto} onCerrar={cerrarDialogo} onConfirmar={confirmarDesdeFormulario}
        origen={origen} productos={productos}
      />
    </>
  )
}
