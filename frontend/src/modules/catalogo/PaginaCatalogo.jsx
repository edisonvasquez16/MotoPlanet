import { useEffect, useRef, useState } from 'react'
import { useParams, useLocation, Navigate } from 'react-router-dom'
import {
  Container, Typography, Stack, TextField, MenuItem, Pagination, Box, Button, Drawer, IconButton, Paper, InputAdornment, Breadcrumbs, useMediaQuery,
} from '@mui/material'
import { Link } from 'react-router-dom'
import TuneIcon from '@mui/icons-material/Tune'
import CloseIcon from '@mui/icons-material/Close'
import SearchIcon from '@mui/icons-material/Search'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import { EsqueletoGrilla } from '../../shared/ui/Esqueletos'
import { obtenerProductos, obtenerFiltros } from '../../services/publico'
import { criterioDeSeccion } from '../navegacion/secciones'
import { useNavegacion } from '../navegacion/useNavegacion'
import ChipsSubcategorias from './ChipsSubcategorias'
import BotonWhatsApp from '../whatsapp/BotonWhatsApp'
import { mensajeGeneral } from '../whatsapp/whatsapp'
import GrillaProductos from './GrillaProductos'
import PanelFiltros from './PanelFiltros'
import ChipsFiltros from './ChipsFiltros'
import useFiltrosUrl from './useFiltrosUrl'

// Múltiplo de 2, 4 y 5 columnas: filas completas en móvil y escritorio
const LIMITE = 20

const ORDENES = [
  { valor: 'nombre', texto: 'Nombre' },
  { valor: 'precio_asc', texto: 'Precio: menor a mayor' },
  { valor: 'precio_desc', texto: 'Precio: mayor a menor' },
  { valor: 'recientes', texto: 'Más recientes' },
]

// Plantilla única: las 9 secciones del menú y /buscar comparten este componente
export default function PaginaCatalogo() {
  const { seccion, subcategoria } = useParams()
  const { pathname } = useLocation()
  const esBusqueda = pathname === '/buscar'
  return <Catalogo key={esBusqueda ? 'buscar' : `${seccion}/${subcategoria ?? ''}`} slug={seccion} subSlug={subcategoria} esBusqueda={esBusqueda} />
}

function Catalogo({ slug, subSlug, esBusqueda }) {
  const { buscarSeccion, cargando: cargandoMenu } = useNavegacion()
  const seccion = esBusqueda ? null : buscarSeccion(slug)
  // Una subcategoría inexistente, inactiva o de otra categoría vuelve a la categoría padre
  const subcategoria = seccion?.subcategorias?.find((s) => s.slug === subSlug) ?? null
  const { filtros, cambiar, limpiar, hayFiltros } = useFiltrosUrl()
  const { q, orden, pagina } = filtros
  const [textoBusqueda, setTextoBusqueda] = useState(q)
  // Sincroniza el campo cuando la URL cambia desde fuera (p. ej. buscador de cabecera)
  const [qPrevia, setQPrevia] = useState(q)
  if (q !== qPrevia) {
    setQPrevia(q)
    setTextoBusqueda(q)
  }
  const [panelAbierto, setPanelAbierto] = useState(false)
  const inicioListado = useRef(null)
  const esEscritorio = useMediaQuery((t) => t.breakpoints.up('md'))

  // Búsqueda editable en la página con retardo
  useEffect(() => {
    const t = setTimeout(() => {
      if (textoBusqueda.trim() !== q) cambiar({ q: textoBusqueda.trim() }, { replace: true })
    }, 400)
    return () => clearTimeout(t)
  }, [textoBusqueda, q, cambiar])

  const contexto = seccion ? criterioDeSeccion(seccion, subcategoria?.slug) : {}
  // /buscar sin texto ni filtros ni orden explícito: invita a escribir y no consulta al backend
  const sinBusqueda = esBusqueda && !q && !hayFiltros && orden === 'nombre'
  const consultar = !!seccion || (esBusqueda && !sinBusqueda)
  const claveFiltros = JSON.stringify([filtros.marca, filtros.talla, filtros.disponible, filtros.precioMin, filtros.precioMax, filtros.modeloMoto, filtros.modeloCasco])

  const { datos, cargando, error, recargar } = useDatos(
    (signal) => (consultar
      ? obtenerProductos({
        ...contexto, q,
        marca: filtros.marca.join(','), talla: filtros.talla.join(','), disponible: filtros.disponible,
        precioMin: filtros.precioMin, precioMax: filtros.precioMax,
        modeloMoto: filtros.modeloMoto || undefined, modeloCasco: filtros.modeloCasco || undefined,
        orden, pagina, limite: LIMITE,
      }, signal)
      : Promise.resolve(null)),
    [slug, subSlug, esBusqueda, consultar, q, orden, pagina, claveFiltros],
  )
  // Facetas del contexto (sin filtros aplicados); si fallan, el panel degrada sin ellas
  const { datos: datosFacetas } = useDatos(
    (signal) => (consultar ? obtenerFiltros({ ...contexto, q }, signal).catch((e) => { if (e.name === 'AbortError') throw e; return null }) : Promise.resolve(null)),
    [slug, subSlug, esBusqueda, consultar, q],
  )
  const facetas = datosFacetas?.datos ?? null

  // Normaliza la URL: quita `limite` (la UI usa un límite fijo) y corrige páginas inválidas
  const urlSucia = filtros.sucia
  const totalPaginas = datos?.paginacion?.totalPaginas
  const fueraDeRango = totalPaginas != null && pagina > Math.max(1, totalPaginas)
  useEffect(() => {
    if (urlSucia) cambiar({ limite: null, pagina }, { replace: true })
  }, [urlSucia, pagina, cambiar])
  useEffect(() => {
    if (fueraDeRango) cambiar({ pagina: Math.max(1, totalPaginas) }, { replace: true })
  }, [fueraDeRango, totalPaginas, cambiar])

  if (!esBusqueda && !seccion) return cargandoMenu ? null : <Navigate to="/" replace />
  if (subSlug && !subcategoria) return cargandoMenu ? null : <Navigate to={`/${slug}`} replace />

  const total = datos?.paginacion?.total
  const titulo = esBusqueda ? (q ? `Resultados para “${q}”` : sinBusqueda ? 'Buscar productos' : 'Todos los productos') : (subcategoria?.nombre ?? seccion.nombre)

  const irAPagina = (p) => {
    cambiar({ pagina: p }, {})
    inicioListado.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const panel = (alCerrar) => (
    <PanelFiltros
      filtros={filtros} facetas={facetas} cambiar={cambiar} limpiar={limpiar} hayFiltros={hayFiltros} total={total} alCerrar={alCerrar}
      mostrarCompatibilidad={!!seccion && ['accesorios', 'protecciones'].includes(seccion.slug)}
    />
  )
  const quitarBusqueda = () => { setTextoBusqueda(''); cambiar({ q: '' }) }
  const accionVacio = (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
      {(hayFiltros || (q && !esBusqueda)) && <Button variant="outlined" color="primary" onClick={() => { limpiar(); if (!esBusqueda) quitarBusqueda() }}>Limpiar filtros</Button>}
      {subcategoria && <Button variant="outlined" component={Link} to={`/${seccion.slug}`}>Ver todo {seccion.nombre}</Button>}
      <BotonWhatsApp mensaje={q ? `Hola MotoPlanet Popayán, estoy buscando "${q}". ¿Lo manejan?` : mensajeGeneral()} />
    </Stack>
  )

  return (
    <Container maxWidth={false} sx={{ maxWidth: 1600, px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 3, md: 4 } }}>
      <Breadcrumbs sx={{ mb: 1 }} aria-label="Ruta de navegación">
        <Link to="/">Inicio</Link>
        {subcategoria ? <Link to={`/${seccion.slug}`}>{seccion.nombre}</Link> : null}
        <Typography color="text.primary">{esBusqueda ? 'Buscar' : (subcategoria?.nombre ?? seccion.nombre)}</Typography>
      </Breadcrumbs>
      <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', md: '2.25rem' }, mb: 2, overflowWrap: 'anywhere' }}>{titulo}</Typography>
      {seccion?.tipo === 'descuentos' && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>Productos con una promoción vigente.</Typography>
      )}
      {subcategoria?.descripcion && <Typography color="text.secondary" sx={{ mb: 2 }}>{subcategoria.descripcion}</Typography>}
      <ChipsSubcategorias seccion={seccion} activa={subcategoria?.slug} />
      <TextField
        label={esBusqueda ? 'Buscar productos' : 'Buscar'} value={textoBusqueda} onChange={(e) => setTextoBusqueda(e.target.value)}
        size="small" fullWidth type="search" sx={{ mb: { xs: 2, md: 3 }, maxWidth: 560 }}
        slotProps={{ htmlInput: { maxLength: 80 }, input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
      />
      <Box sx={{ display: 'flex', gap: { md: 3, xl: 4 }, alignItems: 'flex-start' }}>
        {esEscritorio && (
          <Paper component="aside" aria-label="Filtros" variant="outlined" sx={{ width: { md: 248, xl: 272 }, flexShrink: 0, p: 2, position: 'sticky', top: 80, maxHeight: 'calc(100vh - 96px)', overflowY: 'auto' }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" component="h2">Filtros</Typography>
              {hayFiltros && <Button size="small" onClick={limpiar}>Limpiar</Button>}
            </Stack>
            {panel(null)}
          </Paper>
        )}
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Box ref={inicioListado} sx={{ scrollMarginTop: 160 }} />
          <Stack direction="row" sx={{ mb: 2, gap: 1, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Typography role="status" aria-live="polite" color="text.secondary" sx={{ fontWeight: 600 }}>
              {cargando ? 'Buscando…' : total != null ? `${total} producto${total === 1 ? '' : 's'}` : ''}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              {!esEscritorio && (
                <Button variant="outlined" color="primary" startIcon={<TuneIcon />} onClick={() => setPanelAbierto(true)}>
                  Filtros{hayFiltros ? ' •' : ''}
                </Button>
              )}
              <TextField
                select label="Ordenar por" size="small" value={ORDENES.some((o) => o.valor === orden) ? orden : 'nombre'}
                onChange={(e) => cambiar({ orden: e.target.value })} sx={{ minWidth: { xs: 140, sm: 220 }, maxWidth: { xs: 180, sm: 'none' } }}
              >
                {ORDENES.map((o) => <MenuItem key={o.valor} value={o.valor}>{o.texto}</MenuItem>)}
              </TextField>
            </Stack>
          </Stack>
          <ChipsFiltros filtros={filtros} facetas={facetas} cambiar={cambiar} limpiar={limpiar} hayFiltros={hayFiltros} mostrarQ={!esBusqueda} quitarQ={quitarBusqueda} />
          {sinBusqueda ? (
            <Typography color="text.secondary" sx={{ py: 4 }}>Escribe qué buscas: un casco, unos guantes, una talla…</Typography>
          ) : (
            <Estado
              cargando={cargando || fueraDeRango} error={error} onReintentar={recargar} esqueleto={<EsqueletoGrilla cantidad={10} conPanel={esEscritorio} />}
              vacio={!!datos && datos.datos.length === 0} accionVacio={accionVacio}
              textoVacio={q || hayFiltros ? 'No encontramos productos con esa búsqueda o filtros.' : subcategoria ? `Por ahora no hay productos en ${subcategoria.nombre}.` : 'Por ahora no hay productos en esta sección.'}
            >
              {datos && (
                <>
                  <GrillaProductos productos={datos.datos} conPanel={esEscritorio} />
                  {datos.paginacion.totalPaginas > 1 && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                      <Pagination
                        count={datos.paginacion.totalPaginas} page={pagina} onChange={(_, p) => irAPagina(p)}
                        color="primary" shape="rounded" siblingCount={0} boundaryCount={1} size="large"
                      />
                    </Box>
                  )}
                </>
              )}
            </Estado>
          )}
        </Box>
      </Box>
      <Drawer
        anchor="bottom" open={panelAbierto && !esEscritorio} onClose={() => setPanelAbierto(false)}
        slotProps={{ paper: { sx: { maxHeight: '90vh', borderRadius: '16px 16px 0 0', p: 2.5 }, 'aria-label': 'Filtros' } }}
      >
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" component="h2">Filtros</Typography>
          <IconButton aria-label="Cerrar filtros" onClick={() => setPanelAbierto(false)} sx={{ width: 48, height: 48 }}><CloseIcon /></IconButton>
        </Stack>
        {panel(() => setPanelAbierto(false))}
      </Drawer>
    </Container>
  )
}
