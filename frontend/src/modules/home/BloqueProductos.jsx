import { useRef } from 'react'
import { Box, IconButton, Stack } from '@mui/material'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import useDatos from '../../shared/useDatos'
import BloqueDatos from '../../shared/ui/BloqueDatos'
import { EsqueletoGrilla } from '../../shared/ui/Esqueletos'
import { obtenerProductos } from '../../services/publico'
import GrillaProductos from '../catalogo/GrillaProductos'
import TarjetaProducto from '../catalogo/TarjetaProducto'

// A partir de esta cantidad se usa carrusel horizontal en vez de grilla
const MINIMO_CARRUSEL = 7

function CarruselProductos({ productos, etiqueta }) {
  const pista = useRef(null)
  const desplazar = (dir) => {
    const el = pista.current
    if (!el) return
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: suave ? 'smooth' : 'auto' })
  }
  const flecha = { display: { xs: 'none', md: 'inline-flex' }, border: 1, borderColor: 'divider', width: 40, height: 40 }
  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mt: -1.5, mb: 1.5, display: { xs: 'none', md: 'flex' } }}>
        <IconButton aria-label={`Anteriores en ${etiqueta}`} onClick={() => desplazar(-1)} sx={flecha}><ChevronLeftIcon /></IconButton>
        <IconButton aria-label={`Siguientes en ${etiqueta}`} onClick={() => desplazar(1)} sx={flecha}><ChevronRightIcon /></IconButton>
      </Stack>
      <Box
        ref={pista} role="list" aria-label={etiqueta}
        sx={{
          display: 'grid', gridAutoFlow: 'column', gap: { xs: 1.5, sm: 2 }, overflowX: 'auto', scrollSnapType: 'x mandatory', pb: 1, mx: { xs: -2, sm: 0 }, px: { xs: 2, sm: 0 }, scrollPaddingInline: { xs: 16, sm: 0 },
          // Mismo ancho de tarjeta que la grilla: ~2 / 3 / 4 / 5 visibles (+ asomo en móvil)
          gridAutoColumns: 'calc((100% - 12px) / 2.2)',
          '@media (min-width: 768px)': { gridAutoColumns: 'calc((100% - 32px) / 3)' },
          '@media (min-width: 1024px)': { gridAutoColumns: 'calc((100% - 48px) / 4)' },
          '@media (min-width: 1440px)': { gridAutoColumns: 'calc((100% - 64px) / 5)' },
          scrollbarWidth: 'thin',
        }}
      >
        {productos.map((p) => <Box key={p.id} role="listitem" sx={{ scrollSnapAlign: 'start', minWidth: 0 }}><TarjetaProducto producto={p} /></Box>)}
      </Box>
    </Box>
  )
}

// Bloque de productos del Home (Novedades / Destacados); se oculta si no hay datos.
// `estado` opcional: datos ya cargados por la página (evita repetir la petición).
export default function BloqueProductos({ id, titulo, subtitulo, params, enlace, textoEnlace = 'Ver todo', estado }) {
  const propio = useDatos((signal) => (estado ? Promise.resolve(null) : obtenerProductos(params, signal)), [JSON.stringify(params), !!estado])
  const { datos, cargando, error, recargar } = estado ?? propio
  const productos = datos?.datos ?? []
  return (
    <BloqueDatos
      id={id} titulo={titulo} subtitulo={subtitulo} enlace={enlace} textoEnlace={textoEnlace}
      cargando={cargando} error={error} vacio={!productos.length} onReintentar={recargar}
      esqueleto={<EsqueletoGrilla cantidad={5} />}
    >
      {productos.length >= MINIMO_CARRUSEL
        ? <CarruselProductos productos={productos} etiqueta={titulo} />
        : <GrillaProductos productos={productos} />}
    </BloqueDatos>
  )
}
