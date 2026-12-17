import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Container, Grid, Typography, Box, Stack, Breadcrumbs, Alert, Skeleton, Paper, Accordion, AccordionSummary, AccordionDetails, Table, TableHead, TableRow, TableCell, TableBody } from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CancelIcon from '@mui/icons-material/Cancel'
import HelpIcon from '@mui/icons-material/Help'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import { obtenerProducto } from '../../services/publico'
import { textoDescuento, formatearFecha } from '../../shared/formato'
import { porcentajeDescuento, textoDisponibilidad, textoExistencias, colorPorDefecto, variantesDeColor, imagenesDeColor } from '../../shared/producto'
import Insignia from '../../shared/ui/Insignia'
import BotonWhatsApp from '../whatsapp/BotonWhatsApp'
import { mensajeProducto } from '../whatsapp/whatsapp'
import PrecioProducto from './PrecioProducto'
import GaleriaProducto from './GaleriaProducto'
import ProductosRelacionados from './ProductosRelacionados'
import SelectorTallas from './SelectorTallas'
import SelectorColor from './SelectorColor'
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
  const [color, setColor] = useState(() => colorPorDefecto(producto))
  const [variante, setVariante] = useState(null)
  const talla = variante?.talla ?? null
  // Con talla elegida se muestra el precio de esa variante (puede diferir del producto)
  const conPrecio = variante ? { ...producto, precio: variante.precio, precioConDescuento: variante.precioConDescuento } : producto
  const imagenes = useMemo(() => imagenesDeColor(producto, color), [producto, color])
  const variantes = useMemo(() => variantesDeColor(producto, color), [producto, color])
  const promociones = producto.promociones ?? []
  const pct = porcentajeDescuento(conPrecio)
  // Con talla elegida se muestra la disponibilidad/existencias de esa variante específica; si no, las del producto
  const disponible = variante ? variante.disponible : producto.disponible
  const existencias = variante ? variante.existencias : producto.existencias
  const disp = String(disponible ?? null)
  const IconoDisp = ICONO_DISP[disp]
  const textoExist = textoExistencias(existencias)

  // Al cambiar de color: reasigna la talla elegida si existe una equivalente en el nuevo color, si no, la resetea.
  const cambiarColor = (nuevoColor) => {
    setColor(nuevoColor)
    const equivalente = talla ? (nuevoColor.variantes ?? []).find((v) => v.talla === talla) : null
    setVariante(equivalente ?? null)
  }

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
          <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: COLOR_DISP[disp], fontWeight: 700, mb: textoExist ? 0.5 : 2 }}>
            <IconoDisp fontSize="small" />{textoDisponibilidad(disponible)}
          </Typography>
          {textoExist && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{textoExist}</Typography>}
          {producto.tieneColores && (
            <Box sx={{ mb: 2.5 }}>
              <Typography variant="subtitle1" sx={{ mb: 1 }} id="etiqueta-colores">Color {color && <Typography component="span" color="text.secondary">· elegido: {color.nombre}</Typography>}</Typography>
              <SelectorColor colores={producto.colores} seleccion={color} onCambiar={cambiarColor} etiquetaId="etiqueta-colores" />
            </Box>
          )}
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
            armarMensaje={(nombre) => mensajeProducto(conPrecio, window.location.href, talla, nombre)}
            origen="pagina_producto"
            productos={[{ productoId: producto.id, productoColorId: color?.productoColorId ?? null, productoVarianteId: variante?.id ?? null }]}
          />
          <BotonAgregarConsulta producto={producto} color={color} variante={variante} size="large" fullWidth sx={{ mt: 1.5, minHeight: 52 }} />
          {producto.guiaTallas && (
            <Accordion sx={{ mt: 2.5 }} variant="outlined">
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography sx={{ fontWeight: 600 }}>Guía de tallas</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{producto.guiaTallas.nombre} · Medidas en {producto.guiaTallas.unidad}</Typography>
                <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700 }}>Talla</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Medida 1</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Medida 2</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Equivalencia</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {producto.guiaTallas.filas.map((f) => (
                        <TableRow key={f.talla}>
                          <TableCell>{f.talla}</TableCell>
                          <TableCell>{f.medida1 ?? '—'}</TableCell>
                          <TableCell>{f.medida2 ?? '—'}</TableCell>
                          <TableCell>{f.equivalencia ?? '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Paper>
              </AccordionDetails>
            </Accordion>
          )}
        </Grid>
      </Grid>
      <ProductosRelacionados producto={producto} />
    </>
  )
}
