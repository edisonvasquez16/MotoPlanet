import { Paper, Stack, Typography, Box } from '@mui/material'
import EventIcon from '@mui/icons-material/Event'
import PlaceIcon from '@mui/icons-material/Place'
import useDatos from '../../shared/useDatos'
import BloqueDatos from '../../shared/ui/BloqueDatos'
import { EsqueletoBloque } from '../../shared/ui/Esqueletos'
import { obtenerEventos } from '../../services/publico'
import { formatearFecha } from '../../shared/formato'
import BotonWhatsApp from '../whatsapp/BotonWhatsApp'
import { mensajeEvento } from '../whatsapp/whatsapp'

// `estado` opcional: datos ya cargados por la página (evita repetir la petición)
export default function ListaEventos({ limite = 4, estado }) {
  const propio = useDatos((signal) => (estado ? Promise.resolve(null) : obtenerEventos({ limite }, signal)), [limite, !!estado])
  const { datos, cargando, error, recargar } = estado ?? propio
  const eventos = datos?.datos ?? []
  return (
    <BloqueDatos
      id="eventos" titulo="Eventos" subtitulo="Rodadas, encuentros y actividades para motociclistas"
      cargando={cargando} error={error} vacio={!eventos.length} onReintentar={recargar} esqueleto={<EsqueletoBloque lineas={2} />} sx={{ minWidth: 0 }}
    >
      <Stack spacing={1.5}>
        {eventos.map((e) => (
          <Paper key={e.id} variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" component="h3" sx={{ overflowWrap: 'anywhere' }}>{e.titulo}</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.25 }}>
                <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><EventIcon fontSize="small" />{formatearFecha(e.fechaInicio)}</Typography>
                {e.lugar && <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0, overflowWrap: 'anywhere' }}><PlaceIcon fontSize="small" />{e.lugar}</Typography>}
              </Box>
              {e.descripcion && <Typography variant="body2" sx={{ mt: 0.5 }}>{e.descripcion}</Typography>}
            </Box>
            <Stack sx={{ flexShrink: 0 }}>
              <BotonWhatsApp armarMensaje={(nombre) => mensajeEvento(e, nombre)} texto="Asistiré" sx={{ minHeight: 44 }} origen="evento" />
            </Stack>
          </Paper>
        ))}
      </Stack>
    </BloqueDatos>
  )
}
