import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Container, Grid, Typography, Box, Stack, Breadcrumbs, Alert, Skeleton } from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CancelIcon from '@mui/icons-material/Cancel'
import HelpIcon from '@mui/icons-material/Help'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import { obtenerProducto } from '../../services/publico'
import { textoDescuento, formatearFecha } from '../../shared/formato'
import { porcentajeDescuento, textoDisponibilidad } from '../../shared/producto'
import Insignia from '../../shared/ui/Insignia'
import BotonWhatsApp from '../whatsapp/BotonWhatsApp'
import { mensajeProducto } from '../whatsapp/whatsapp'
import PrecioProducto from './PrecioProducto'
import GaleriaProducto from './GaleriaProducto'
import ProductosRelacionados from './ProductosRelacionados'
import SelectorTallas from './SelectorTallas'
import BotonAgregarConsulta from '../consulta/BotonAgregarConsulta'

const ICONO_DISP = { true: CheckCircleIcon, false: CancelIcon, null: HelpIcon }
const COLOR_DISP = { true: 'success.main', false: 'text.secondary', null: 'text.secondary' }

function EsqueletoProducto() {
  return (
    <Grid container spacing={4} role="status" aria-label="Cargando producto">
      <Grid size={{ xs: 12, md: 6 }}><Skeleton variant="rectangular" sx={{ width: '100%', aspectRatio: '1 / 1', height: 'auto', borderRadius: 2 }} /></Grid>
      <Grid size={{ xs: 12, md: 6 }}><Skeleton width="30%" /><Skeleton height={56} /><Skeleton width="50%" height={48} /><Skeleton height={120} /></Grid>
    </Grid>
  )
}

export default function PaginaProducto() {
  const { slug } = useParams()
  const { datos, cargando, error, recargar } = useDatos((signal) => obtenerProducto(slug, signal), [slug])
  const producto = datos?.datos
  const noExiste = error?.estado === 404

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 4 } }}>
      <Estado
        cargando={cargando} error={noExiste ? null : error} onReintentar={recargar} esqueleto={<EsqueletoProducto />}
        vacio={noExiste} textoVacio="Este producto no existe o ya no está disponible."
      >
        {producto && <DetalleProducto key={producto.id} producto={producto} />}
      </Estado>
    </Container>
  )
}

function DetalleProducto({ producto }) {
  const [variante, setVariante] = useState(null)
  const talla = variante?.talla ?? null
  // Con talla elegida se muestra el precio de esa variante (puede diferir del producto)
  const conPrecio = variante ? { ...producto, precio: variante.precio, precioConDescuento: variante.precioConDescuento } : producto
  const imagenes = producto.imagenes ?? []
  const variantes = producto.variantes ?? []
  const promociones = producto.promociones ?? []
  const pct = porcentajeDescuento(conPrecio)
  const disp = String(producto.disponible ?? null)
  const IconoDisp = ICONO_DISP[disp]

  return (
    <>
      <Breadcrumbs sx={{ mb: 2 }} aria-label="Ruta de navegación">
        <Link to="/">Inicio</Link>
        <Link to={`/${producto.categoria.slug}`}>{producto.categoria.nombre}</Link>
        {producto.subcategoria && <Link to={`/${producto.categoria.slug}/${producto.subcategoria.slug}`}>{producto.subcategoria.nombre}</Link>}
        <Typography color="text.primary" noWrap sx={{ maxWidth: 240 }}>{producto.nombre}</Typography>
      </Breadcrumbs>
      <Grid container spacing={{ xs: 3, md: 6 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <GaleriaProducto imagenes={imagenes} nombre={producto.nombre} />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
            {producto.marca && <Typography variant="overline" color="text.secondary">{producto.marca.nombre}</Typography>}
            {producto.esNuevo && <Insignia tipo="nuevo">Nuevo</Insignia>}
          </Stack>
          <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', md: '2.25rem' }, overflowWrap: 'anywhere' }}>{producto.nombre}</Typography>
          {producto.referencia && <Typography color="text.secondary" sx={{ mt: 0.5 }}>Ref. {producto.referencia}</Typography>}
          <Box sx={{ my: 2.5 }}>
            <PrecioProducto producto={conPrecio} grande conInsignia />
            {pct > 0 && <Typography variant="body2" color="primary" sx={{ mt: 0.5, fontWeight: 600 }}>Ahorras {pct}% con la promoción vigente</Typography>}
          </Box>
          <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: COLOR_DISP[disp], fontWeight: 700, mb: 2 }}>
            <IconoDisp fontSize="small" />{textoDisponibilidad(producto.disponible)}
          </Typography>
          {variantes.length > 0 && (
            <Box sx={{ mb: 2.5 }}>
              <Typography variant="subtitle1" sx={{ mb: 1 }} id="etiqueta-tallas">Tallas {talla && <Typography component="span" color="text.secondary">· elegida: {talla}</Typography>}</Typography>
              <SelectorTallas variantes={variantes} seleccion={variante} onCambiar={setVariante} etiquetaId="etiqueta-tallas" />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Elige una talla para incluirla en tu consulta.</Typography>
            </Box>
          )}
          {producto.descripcion && <Typography sx={{ mb: 2.5, whiteSpace: 'pre-line' }}>{producto.descripcion}</Typography>}
          {promociones.map((p) => (
            <Alert key={p.id} severity="success" icon={false} sx={{ mb: 1.5 }}>
              <strong>{p.titulo}</strong> — {textoDescuento(p)}. Vigente hasta {formatearFecha(p.fechaFin)}.
              {p.condiciones && <Typography variant="body2" sx={{ mt: 0.5 }}>Condiciones: {p.condiciones}</Typography>}
            </Alert>
          ))}
          <BotonWhatsApp
            size="large" fullWidth data-testid="wa-producto" aria-label={`Consultar: ${producto.nombre}`} sx={{ mt: 1, minHeight: 56, fontSize: '1.125rem' }}
            mensaje={mensajeProducto(conPrecio, window.location.href, talla)}
          />
          <BotonAgregarConsulta producto={producto} variante={variante} size="large" fullWidth sx={{ mt: 1.5, minHeight: 52 }} />
        </Grid>
      </Grid>
      <ProductosRelacionados producto={producto} />
    </>
  )
}
