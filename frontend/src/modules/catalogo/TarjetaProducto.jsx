import { Link } from 'react-router-dom'
import { Card, Box, Stack, Typography, IconButton, Tooltip } from '@mui/material'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import ImagenProducto from '../../shared/ui/ImagenProducto'
import Insignia from '../../shared/ui/Insignia'
import { imagenPrincipal, insigniasProducto, normalizarNombre, detalleProducto } from '../../shared/producto'
import { useTienda } from '../tienda/useTienda'
import { construirEnlaceWhatsApp, mensajeProducto } from '../whatsapp/whatsapp'
import BotonAgregarConsulta from '../consulta/BotonAgregarConsulta'
import PrecioProducto from './PrecioProducto'
import logo from '../../assets/MotoPlanetLogo.jpeg'
import { alfa } from '../../theme/tokens'

const clamp = (lineas) => ({ display: '-webkit-box', WebkitLineClamp: lineas, WebkitBoxOrient: 'vertical', overflow: 'hidden' })

// Tarjeta única: imagen > insignias > marca > nombre > ref/talla > precio > acciones (WhatsApp + agregar a consulta)
export default function TarjetaProducto({ producto }) {
  const url = `${window.location.origin}/producto/${producto.slug}`
  const nombre = normalizarNombre(producto.nombre)
  const insignias = insigniasProducto(producto)
  const detalle = detalleProducto(producto)
  const { tienda } = useTienda()
  const hrefWa = construirEnlaceWhatsApp(tienda?.whatsapp, mensajeProducto(producto, url))
  return (
    <Card
      component="article"
      sx={{
        height: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', transition: 'box-shadow .2s, transform .2s, border-color .2s',
        '&:hover, &:focus-within': { boxShadow: `0 8px 24px ${alfa.sombra12}`, transform: 'translateY(-2px)', borderColor: 'transparent' },
        '@media (prefers-reduced-motion: reduce)': { '&:hover, &:focus-within': { transform: 'none' } },
      }}
    >
      <Box
        component={Link} to={`/producto/${producto.slug}`} title={nombre}
        sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, textDecoration: 'none', color: 'inherit', borderRadius: 'inherit', '&:focus-visible': { outline: '3px solid', outlineColor: 'secondary.main', outlineOffset: -3 } }}
      >
        <ImagenProducto imagen={imagenPrincipal(producto)} alt={nombre} proporcion="5 / 4" ajuste="contain" sx={{ bgcolor: 'surfaceVariant.main' }}>
          {insignias.length > 0 && (
            // Máx. 2 insignias, esquina superior izquierda, apiladas y compactas para no tapar el producto
            <Stack spacing={0.5} sx={{ position: 'absolute', top: 8, left: 8, alignItems: 'flex-start', pointerEvents: 'none' }}>
              {insignias.map((i) => <Insignia key={i.tipo} tipo={i.tipo} compacta>{i.texto}</Insignia>)}
            </Stack>
          )}
        </ImagenProducto>
        <Box sx={{ px: { xs: 1.25, sm: 1.5 }, py: 1, display: 'flex', flexDirection: 'column', gap: 0.25, flexGrow: 1, minWidth: 0 }}>
          <Typography
            variant="caption" component="p"
            sx={{ color: 'text.secondary', fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '.06em', minHeight: '1.5em', lineHeight: 1.5 }} noWrap
          >
            {producto.marca?.nombre ?? ''}
          </Typography>
          <Typography
            variant="subtitle1" component="h3"
            sx={{ ...clamp(2), fontSize: { xs: '0.875rem', sm: '0.9375rem' }, fontWeight: 600, lineHeight: 1.35, minHeight: '2.7em', overflowWrap: 'anywhere' }}
          >
            {nombre}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap sx={{ fontSize: '0.8125rem', minHeight: '1.5em' }}>
            {detalle}
          </Typography>
          <Box sx={{ mt: 'auto', pt: 0.5, minHeight: { xs: 44, sm: 40 } }}><PrecioProducto producto={producto} compacto /></Box>
        </Box>
      </Box>
      <Stack direction="row" spacing={1} sx={{ px: { xs: 1.25, sm: 1.5 }, pb: 1, alignItems: 'center', justifyContent: 'space-between' }}>
        <Box component="img" src={logo} alt="MotoPlanet" loading="lazy" sx={{ width: 36, height: 36, borderRadius: 1, objectFit: 'cover', bgcolor: 'common.white', border: '1px solid', borderColor: 'divider' }} />
        <Stack direction="row" spacing={1}>
        <Tooltip title="Consultar">
          <span>
            <IconButton
              href={hrefWa ?? undefined} disabled={!hrefWa} target="_blank" rel="noopener noreferrer" aria-label={`Consultar: ${nombre}`}
              sx={{ width: 36, height: 36, '& svg': { fontSize: 18 }, bgcolor: 'whatsapp.main', color: 'common.white', '&:hover': { bgcolor: 'success.dark' } }}
            >
              <WhatsAppIcon />
            </IconButton>
          </span>
        </Tooltip>
        <BotonAgregarConsulta producto={producto} compacto sx={{ width: 36, height: 36, '& svg': { fontSize: 18 } }} />
        </Stack>
      </Stack>
    </Card>
  )
}
