import { Button } from '@mui/material'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import useFormularioWhatsApp from './useFormularioWhatsApp'
import FormularioContacto from './FormularioContacto'

// `armarMensaje(nombre)` construye el texto final; `mensaje` (string) se admite por compatibilidad
// y se envuelve automáticamente. Antes de abrir wa.me se exige nombre/celular (ver FormularioContacto),
// salvo que ya se hayan capturado en esta sesión de navegador.
export default function BotonWhatsApp({ mensaje, armarMensaje, texto = 'Consultar', origen, productos, ...props }) {
  const construir = armarMensaje ?? (() => mensaje)
  const { dialogoAbierto, cerrarDialogo, solicitar, confirmarDesdeFormulario, habilitado } = useFormularioWhatsApp()

  return (
    <>
      <Button
        variant="contained" color="whatsapp" startIcon={<WhatsAppIcon />}
        disabled={!habilitado} onClick={() => solicitar(construir)}
        {...props}
      >
        {texto}
      </Button>
      <FormularioContacto
        abierto={dialogoAbierto} onCerrar={cerrarDialogo} onConfirmar={confirmarDesdeFormulario}
        origen={origen} productos={productos}
      />
    </>
  )
}
