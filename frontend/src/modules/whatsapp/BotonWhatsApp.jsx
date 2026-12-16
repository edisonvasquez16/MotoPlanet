import { Button } from '@mui/material'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { useTienda } from '../tienda/useTienda'
import { construirEnlaceWhatsApp } from './whatsapp'

export default function BotonWhatsApp({ mensaje, texto = 'Consultar', ...props }) {
  const { tienda } = useTienda()
  const href = construirEnlaceWhatsApp(tienda?.whatsapp, mensaje)
  return (
    <Button
      variant="contained"
      color="whatsapp"
      startIcon={<WhatsAppIcon />}
      href={href ?? undefined}
      disabled={!href}
      target="_blank"
      rel="noopener noreferrer"
      {...props}
    >
      {texto}
    </Button>
  )
}
