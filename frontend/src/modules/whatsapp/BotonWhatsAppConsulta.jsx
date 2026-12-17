import { IconButton, Tooltip } from '@mui/material'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import useFormularioWhatsApp from './useFormularioWhatsApp'
import FormularioContacto from './FormularioContacto'

// Versión compacta (icono) del botón de WhatsApp, usada en tarjetas de producto.
export default function BotonWhatsAppConsulta({ armarMensaje, etiqueta, origen, productos, sx }) {
  const { dialogoAbierto, cerrarDialogo, solicitar, confirmarDesdeFormulario, habilitado } = useFormularioWhatsApp()
  return (
    <>
      <Tooltip title="Consultar">
        <span>
          <IconButton
            onClick={() => solicitar(armarMensaje)} disabled={!habilitado} aria-label={etiqueta}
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
