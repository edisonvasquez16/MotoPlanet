import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, Container, Typography, Stack, Button, IconButton, Skeleton, useMediaQuery } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import EventIcon from '@mui/icons-material/Event'
import PlaceIcon from '@mui/icons-material/Place'
import { urlImagen } from '../../services/apiClient'
import { textoDescuento, formatearFecha, formatearPrecio } from '../../shared/formato'
import { imagenPrincipal, normalizarNombre } from '../../shared/producto'
import Insignia from '../../shared/ui/Insignia'
import { useTienda } from '../tienda/useTienda'
import { normalizarDuracion, siguienteIndice, ajustarIndice, esEnlaceExterno, esRutaInterna, DURACION_DEFECTO } from './heroSlides'
import hero from '../../assets/hero.png'
import { alfa } from '../../theme/tokens'

const UMBRAL_SWIPE = 48
const ALTO = { xs: 460, sm: 420, md: 460, lg: 500 }

// Desplaza al ancla tras la navegación (react-router no hace scroll a #hash por sí solo)
const irAncla = (hash) => {
  if (!hash) return
  setTimeout(() => {
    const el = document.getElementById(hash.replace(/^#/, ''))
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' })
  }, 60)
}

// Props de enlace según el destino: externo https (nueva pestaña), ruta interna (Link) o ancla local
const propsEnlace = (url) => {
  const u = String(url ?? '').trim()
  if (!u) return null
  if (esEnlaceExterno(u)) return { href: u, target: '_blank', rel: 'noopener noreferrer' }
  if (u.startsWith('#')) return { href: u }
  if (esRutaInterna(u)) {
    const hash = u.includes('#') ? u.slice(u.indexOf('#')) : ''
    return { component: Link, to: u, onClick: hash ? () => irAncla(hash) : undefined }
  }
  return null
}

// Imagen del slide: la propia; si no, la de la entidad; si no, hero.png
const imagenDeSlide = (s) => {
  if (s.imagen) return urlImagen(s.imagen)
  const r = s.referencia
  if (s.tipo === 'producto' && r) return urlImagen(imagenPrincipal(r)?.ruta) || hero
  if (s.tipo === 'evento' && r?.imagen) return urlImagen(r.imagen)
  return hero
}

// Normaliza los slides de la API a { clave, tipo, titulo, descripcion, cta, imagen, duracion, referencia }
const prepararSlides = (lista, tienda) => {
  const validos = (lista ?? []).filter((s) => s && (s.tipo === 'personalizado' ? s.titulo : s.referencia))
  if (!validos.length) {
    return [{ clave: 'institucional', tipo: 'institucional', referencia: tienda, imagen: hero, duracion: DURACION_DEFECTO }]
  }
  return validos.map((s) => {
    const r = s.referencia
    return {
      clave: `slide-${s.id}`, tipo: s.tipo, referencia: r,
      titulo: s.titulo || r?.titulo || (r?.nombre ? normalizarNombre(r.nombre) : ''),
      descripcion: s.descripcion || r?.descripcion || '',
      ctaTexto: s.ctaTexto, ctaUrl: s.ctaUrl,
      imagen: imagenDeSlide(s), duracion: normalizarDuracion(s.duracionSegundos),
    }
  })
}

function ContenidoSlide({ slide, activo }) {
  const { tipo, referencia: datos } = slide
  const titulo = { variant: 'h1', component: 'h2', sx: { mt: 1.5, fontSize: { xs: '1.75rem', sm: '2.25rem', md: '2.75rem' }, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }
  const texto = { variant: 'h6', component: 'p', sx: { mt: 1, fontWeight: 400, color: 'grey.200', fontSize: { xs: '1rem', md: '1.125rem' }, display: '-webkit-box', WebkitLineClamp: { xs: 2, md: 3 }, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }
  const tab = activo ? undefined : -1
  const boton = (props, children) => (
    <Button variant="contained" color="primary" size="large" endIcon={<ArrowForwardIcon />} tabIndex={tab} {...props}>{children}</Button>
  )
  // CTA configurado en el admin; si no hay, el predeterminado del tipo
  const cta = (porDefecto) => {
    const p = propsEnlace(slide.ctaUrl)
    if (p) return boton(p, slide.ctaTexto || 'Ver más')
    return porDefecto ? boton(porDefecto.props, porDefecto.texto) : null
  }
  const acciones = (secundario) => (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 3, alignItems: { xs: 'stretch', sm: 'center' } }}>
      {secundario}
    </Stack>
  )

  if (tipo === 'promocion') {
    return (
      <>
        <Insignia tipo="descuento">{textoDescuento(datos)}</Insignia>
        <Typography {...titulo}>{slide.titulo}</Typography>
        {slide.descripcion && <Typography {...texto}>{slide.descripcion}</Typography>}
        {datos.fechaFin && <Typography sx={{ mt: 1, color: 'grey.300' }}>Vigente hasta {formatearFecha(datos.fechaFin)}</Typography>}
        {acciones(cta({ props: { component: Link, to: '/descuentos' }, texto: 'Ver descuentos' }))}
      </>
    )
  }
  if (tipo === 'evento') {
    return (
      <>
        <Insignia tipo="nuevo">Evento en Popayán</Insignia>
        <Typography {...titulo}>{slide.titulo}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.5, sm: 2 }} sx={{ mt: 1, color: 'grey.200' }}>
          {datos.fechaInicio && <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><EventIcon fontSize="small" />{formatearFecha(datos.fechaInicio)}</Typography>}
          {datos.lugar && <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}><PlaceIcon fontSize="small" />{datos.lugar}</Typography>}
        </Stack>
        {slide.descripcion && <Typography {...texto}>{slide.descripcion}</Typography>}
        {acciones(cta({ props: { href: '#eventos' }, texto: 'Conocer eventos' }))}
      </>
    )
  }
  if (tipo === 'producto') {
    const precio = datos.precioConDescuento ?? datos.precio
    return (
      <>
        <Insignia tipo="consultar">Destacado{datos.marca?.nombre ? ` · ${datos.marca.nombre}` : ''}</Insignia>
        <Typography {...titulo}>{slide.titulo}</Typography>
        {precio != null && <Typography sx={{ mt: 1, fontWeight: 800, fontSize: { xs: '1.5rem', md: '1.75rem' } }}>{formatearPrecio(precio)}</Typography>}
        {acciones(cta({ props: { component: Link, to: `/producto/${datos.slug}` }, texto: 'Ver producto' }))}
      </>
    )
  }
  if (tipo === 'personalizado') {
    return (
      <>
        <Typography {...titulo} sx={{ ...titulo.sx, mt: 0 }}>{slide.titulo}</Typography>
        {slide.descripcion && <Typography {...texto}>{slide.descripcion}</Typography>}
        {acciones(cta(null))}
      </>
    )
  }
  // Institucional de respaldo (datos de /api/tienda)
  return (
    <>
      <Typography variant="overline" sx={{ color: 'accent.main', fontWeight: 700 }}>{datos?.ciudad ?? 'Popayán, Cauca'}</Typography>
      <Typography {...titulo} sx={{ ...titulo.sx, mt: 0.5 }}>{datos?.nombre ?? 'MotoPlanet Popayán'}</Typography>
      {datos?.descripcion && <Typography {...texto} sx={{ ...texto.sx, whiteSpace: 'pre-line', WebkitLineClamp: 4 }}>{datos.descripcion}</Typography>}
      {acciones(boton({ href: '#novedades' }, 'Explorar catálogo'))}
    </>
  )
}

// Imagen con respaldo a hero.png si falla la carga
function ImagenSlide({ src, prioridad, tipo }) {
  const [fallo, setFallo] = useState(null)
  return (
    <Box
      component="img" src={fallo === src ? hero : src} alt="" loading={prioridad ? 'eager' : 'lazy'} decoding="async" draggable={false}
      onError={() => { if (src !== hero) setFallo(src) }}
      sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: tipo === 'producto' ? 'right center' : 'center' }}
    />
  )
}

/**
 * Carrusel principal del Home, alimentado por GET /api/hero-slides.
 * Props: slides (arreglo de la API), cargando, error. Con 0 slides o error muestra el institucional.
 */
export default function HeroSlider({ slides: slidesApi, cargando = false, error = null }) {
  const { tienda } = useTienda()
  const reducirMovimiento = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true })
  const [indice, setIndice] = useState(0)
  const [pausaUsuario, setPausaUsuario] = useState(false)
  const [pausaInteraccion, setPausaInteraccion] = useState(false)
  const inicioToque = useRef(null)
  const huboSwipe = useRef(false)

  const slides = prepararSlides(error ? [] : slidesApi, tienda)
  const total = slides.length
  // Si la lista cambia (menos slides), el índice se reajusta sin setState en render
  const actual = ajustarIndice(indice, total)
  const autoplay = total > 1 && !reducirMovimiento && !pausaUsuario && !pausaInteraccion
  const duracionActual = slides[actual]?.duracion ?? DURACION_DEFECTO

  const ir = useCallback((n) => setIndice(siguienteIndice(n, total, 0)), [total])
  const siguiente = useCallback(() => setIndice((i) => siguienteIndice(ajustarIndice(i, total), total, 1)), [total])
  const anterior = useCallback(() => setIndice((i) => siguienteIndice(ajustarIndice(i, total), total, -1)), [total])

  // Un único temporizador con la duración del slide actual; `actual` reinicia en cada cambio
  useEffect(() => {
    if (!autoplay) return undefined
    const t = setTimeout(siguiente, duracionActual * 1000)
    return () => clearTimeout(t)
  }, [autoplay, duracionActual, siguiente, actual])

  if (cargando) {
    return <Skeleton variant="rectangular" animation="wave" sx={{ height: ALTO, bgcolor: 'secondary.light' }} aria-label="Cargando contenido destacado" role="status" />
  }

  const alTeclado = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); siguiente() }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); anterior() }
  }
  const alPresionar = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    inicioToque.current = { x: e.clientX, y: e.clientY }
    huboSwipe.current = false
    setPausaInteraccion(true)
  }
  const alSoltar = (e) => {
    const inicio = inicioToque.current
    inicioToque.current = null
    if (e.pointerType !== 'mouse') setPausaInteraccion(false)
    if (!inicio || total < 2) return
    const dx = e.clientX - inicio.x
    if (Math.abs(dx) > UMBRAL_SWIPE && Math.abs(dx) > Math.abs(e.clientY - inicio.y)) {
      huboSwipe.current = true
      if (dx < 0) siguiente()
      else anterior()
    }
  }
  // Evita que un swipe que termina sobre un CTA dispare el enlace
  const alClicCaptura = (e) => {
    if (huboSwipe.current) { e.preventDefault(); e.stopPropagation(); huboSwipe.current = false }
  }

  const flecha = (lado) => ({
    position: 'absolute', top: '50%', transform: 'translateY(-50%)', [lado]: { xs: 4, md: 16 }, zIndex: 2,
    display: { xs: 'none', sm: 'inline-flex' }, width: 48, height: 48, color: 'common.white', bgcolor: alfa.marino55,
    '&:hover': { bgcolor: alfa.marino80 }, '&:focus-visible': { outline: '3px solid', outlineColor: 'common.white', outlineOffset: 2 },
  })

  return (
    <Box
      component="section" role="region" aria-roledescription="carrusel" aria-label="Promociones, eventos y destacados de MotoPlanet"
      tabIndex={0} onKeyDown={alTeclado}
      onMouseEnter={() => setPausaInteraccion(true)} onMouseLeave={() => setPausaInteraccion(false)}
      onFocus={() => setPausaInteraccion(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPausaInteraccion(false) }}
      onPointerDown={alPresionar} onPointerUp={alSoltar} onPointerCancel={() => { inicioToque.current = null; setPausaInteraccion(false) }}
      onClickCapture={alClicCaptura}
      sx={{ position: 'relative', height: ALTO, overflow: 'hidden', bgcolor: 'secondary.main', color: 'common.white', touchAction: 'pan-y', userSelect: 'none', '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main', outlineOffset: -3 } }}
    >
      <Box aria-live={autoplay ? 'off' : 'polite'} sx={{ position: 'absolute', inset: 0 }}>
        {slides.map((s, i) => {
          const activo = i === actual
          return (
            <Box
              key={s.clave} role="group" aria-roledescription="diapositiva" aria-label={`${i + 1} de ${total}`}
              aria-hidden={!activo} inert={!activo ? true : undefined}
              sx={{
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', opacity: activo ? 1 : 0, visibility: activo ? 'visible' : 'hidden',
                transition: reducirMovimiento ? 'none' : 'opacity .5s ease, visibility .5s',
              }}
            >
              <ImagenSlide src={s.imagen} prioridad={i === 0} tipo={s.tipo} />
              {/* Degradado para garantizar contraste del texto */}
              <Box sx={{ position: 'absolute', inset: 0, background: { xs: `linear-gradient(180deg, ${alfa.marino55}, ${alfa.marino92} 60%)`, md: `linear-gradient(90deg, ${alfa.marino95} 20%, ${alfa.marino50} 65%, ${alfa.marino15})` } }} />
              <Container maxWidth="xl" sx={{ position: 'relative', px: { sm: 9, md: 11 } }}>
                <Box sx={{ maxWidth: 640, pb: { xs: 5, sm: 4 } }}><ContenidoSlide slide={s} activo={activo} /></Box>
              </Container>
            </Box>
          )
        })}
      </Box>

      {total > 1 && (
        <>
          <IconButton aria-label="Diapositiva anterior" onClick={anterior} sx={flecha('left')}><ChevronLeftIcon fontSize="large" /></IconButton>
          <IconButton aria-label="Diapositiva siguiente" onClick={siguiente} sx={flecha('right')}><ChevronRightIcon fontSize="large" /></IconButton>
          <Stack direction="row" spacing={0.5} sx={{ position: 'absolute', bottom: 8, left: 0, right: 0, justifyContent: 'center', alignItems: 'center', zIndex: 2 }}>
            {!reducirMovimiento && (
              <IconButton
                size="small" aria-label={pausaUsuario ? 'Reanudar reproducción automática' : 'Pausar reproducción automática'}
                onClick={() => setPausaUsuario((v) => !v)} sx={{ color: 'common.white', width: 40, height: 40 }}
              >
                {pausaUsuario ? <PlayArrowIcon /> : <PauseIcon />}
              </IconButton>
            )}
            {slides.map((s, i) => (
              <Box
                key={s.clave} component="button" type="button" onClick={() => ir(i)}
                aria-label={`Ir a la diapositiva ${i + 1}`} aria-current={i === actual ? 'true' : undefined}
                sx={{ width: 32, height: 40, p: 0, border: 0, bgcolor: 'transparent', cursor: 'pointer', display: 'grid', placeItems: 'center', '&:focus-visible': { outline: '2px solid', outlineColor: 'common.white', borderRadius: 1 } }}
              >
                <Box component="span" sx={{ display: 'block', height: 4, width: i === actual ? 28 : 14, borderRadius: 2, bgcolor: i === actual ? 'accent.main' : alfa.blanco60, transition: reducirMovimiento ? 'none' : 'width .3s' }} />
              </Box>
            ))}
          </Stack>
        </>
      )}
    </Box>
  )
}
