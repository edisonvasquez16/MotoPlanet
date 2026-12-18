import { Box, Paper, Stack, Typography, Grid } from '@mui/material'
import LocalOfferIcon from '@mui/icons-material/LocalOffer'
import useDatos from '../../shared/useDatos'
import BloqueDatos from '../../shared/ui/BloqueDatos'
import { EsqueletoBloque } from '../../shared/ui/Esqueletos'
import { obtenerPromociones } from '../../services/publico'
import { textoDescuento, formatearFecha } from '../../shared/formato'
import Insignia from '../../shared/ui/Insignia'
import BotonWhatsApp from '../whatsapp/BotonWhatsApp'
import { mensajePromocion } from '../whatsapp/whatsapp'

// `estado` opcional: datos ya cargados por la página. `excluir`: ids ya mostrados en el Hero (sin duplicar)
export default function BannerPromociones({ limite = 3, estado, excluir = [], compacto = false }) {
  const propio = useDatos((signal) => (estado ? Promise.resolve(null) : obtenerPromociones({ limite }, signal)), [limite, !!estado])
  const { datos, cargando, error, recargar } = estado ?? propio
  const promos = (datos?.datos ?? []).filter((p) => !excluir.includes(p.id)).slice(0, limite)
  return (
    <BloqueDatos
      id="promociones" titulo="Promociones" enlace="/descuentos" textoEnlace="Ver descuentos"
      cargando={cargando} error={error} vacio={!promos.length} onReintentar={recargar} esqueleto={<EsqueletoBloque lineas={2} />}
    >
      <Grid container spacing={2}>
        {promos.map((p) => (
          <Grid key={p.id} size={compacto ? { xs: 12, sm: 6, lg: 12 } : { xs: 12, sm: 6, md: 4, lg: 3 }}>
            <Paper variant="outlined" sx={{ p: compacto ? 2 : 2.5, height: '100%', minHeight: compacto ? undefined : { sm: 260 }, display: 'flex', flexDirection: 'column', gap: 1.5, borderLeft: 6, borderLeftColor: 'primary.main' }}>
              <Box>
                <Insignia tipo="descuento"><LocalOfferIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: '-2px' }} />{textoDescuento(p)}</Insignia>
                <Typography variant="h6" component="h3" sx={{ mt: 1 }}>{p.titulo}</Typography>
                {p.descripcion && <Typography color="text.secondary">{p.descripcion}</Typography>}
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Vigente hasta {formatearFecha(p.fechaFin)}</Typography>
              </Box>
              <Stack sx={{ mt: 'auto' }}>
                <BotonWhatsApp
                  armarMensaje={(nombre) => mensajePromocion(p, nombre)}
                  texto="Consultar" fullWidth origen="promocion"
                  productos={(p.productos ?? []).map((prod) => ({ productoId: prod.id, nota: `Promoción: ${p.titulo}` }))}
                />
              </Stack>
            </Paper>
          </Grid>
        ))}
      </Grid>
    </BloqueDatos>
  )
}
