import { Box, Typography, Stack, Button, Paper } from '@mui/material'
import PlaceIcon from '@mui/icons-material/Place'
import ScheduleIcon from '@mui/icons-material/Schedule'
import MapIcon from '@mui/icons-material/Map'
import StorefrontIcon from '@mui/icons-material/Storefront'
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler'
import BuildIcon from '@mui/icons-material/Build'
import CreditCardIcon from '@mui/icons-material/CreditCard'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import { useTienda } from './useTienda'
import { ErrorCarga } from '../../shared/Estados'
import SeccionTitulo from '../../shared/ui/SeccionTitulo'
import BotonWhatsApp from '../whatsapp/BotonWhatsApp'
import { mensajeGeneral } from '../whatsapp/whatsapp'

const Fila = ({ icono, children }) => (
  <Typography component="div" sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>{icono}<Box component="span" sx={{ whiteSpace: 'pre-line' }}>{children}</Box></Typography>
)

const lineas = (texto) => (texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean)

// Elige el ícono del servicio según palabras clave de la línea
const iconoServicio = (linea) => {
  const t = linea.toLowerCase()
  if (t.includes('servicio técnico') || t.includes('servicio tecnico')) return BuildIcon
  if (t.includes('addi') || t.includes('financ')) return CreditCardIcon
  if (t.includes('accesorio')) return TwoWheelerIcon
  if (t.includes('tienda')) return StorefrontIcon
  return CheckCircleIcon
}

export default function InfoTienda() {
  const { tienda, cargando, error } = useTienda()
  if (!cargando && !error && !tienda) return null
  return (
    <Box component="section" aria-labelledby="visitanos" sx={{ py: { xs: 4, md: 6 }, minWidth: 0 }}>
      <SeccionTitulo id="visitanos" titulo="Visítanos" subtitulo={tienda?.ciudad} />
      {error ? <ErrorCarga error={error} /> : tienda && (() => {
        const servicios = lineas(tienda.descripcion)
        const sedes = tienda.sedes ?? []
        return (
          <Paper variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {servicios.length > 0 && (
              <Box>
                <Typography variant="h6" component="h3" sx={{ mb: 1 }}>Servicios en tienda</Typography>
                <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
                  {servicios.map((linea) => {
                    const Icono = iconoServicio(linea)
                    return (
                      <Box component="li" key={linea} sx={{ display: 'flex', gap: 1, alignItems: 'center', px: 1.5, py: 1, border: 1, borderColor: 'divider', borderRadius: 1, minWidth: 0 }}>
                        <Icono color="primary" fontSize="small" aria-hidden="true" />
                        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{linea}</Typography>
                      </Box>
                    )
                  })}
                </Box>
              </Box>
            )}
            <Box>
              <Typography variant="h6" component="h3" sx={{ mb: 1 }}>Cómo llegar</Typography>
              <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
                {sedes.map((sede) => (
                  <Fila key={sede.nombre} icono={<PlaceIcon color="primary" />}>
                    <Box component="strong" sx={{ display: 'block' }}>{sede.nombre}</Box>
                    {sede.direccion}
                    {sede.mapaUrl && (
                      <Button size="small" variant="text" startIcon={<MapIcon />} href={sede.mapaUrl} target="_blank" rel="noopener noreferrer"
                        aria-label={`Ver ${sede.nombre} en el mapa (se abre en una pestaña nueva)`} sx={{ display: 'flex', minHeight: 44, px: 0, justifyContent: 'flex-start' }}>
                        Cómo llegar
                      </Button>
                    )}
                  </Fila>
                ))}
                {tienda.horarios && <Fila icono={<ScheduleIcon color="primary" />}>{tienda.horarios}</Fila>}
              </Box>
            </Box>
            {(tienda.whatsapp || tienda.mapaUrl) && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                {tienda.whatsapp && (
                  <BotonWhatsApp armarMensaje={(nombre) => mensajeGeneral(nombre)} texto="Escribir por WhatsApp" origen="info_tienda" sx={{ minHeight: 44 }} />
                )}
                {tienda.mapaUrl && (
                  <Button variant="outlined" startIcon={<MapIcon />} href={tienda.mapaUrl} target="_blank" rel="noopener noreferrer" sx={{ minHeight: 44 }}>
                    Ver en el mapa
                  </Button>
                )}
              </Stack>
            )}
          </Paper>
        )
      })()}
    </Box>
  )
}
