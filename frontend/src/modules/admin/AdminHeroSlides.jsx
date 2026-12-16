import { useRef, useState } from 'react'
import {
  Box, Stack, Typography, Button, IconButton, Paper, Chip, Switch, Tooltip, Alert, Snackbar, Dialog, TablePagination, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Autocomplete, FormControlLabel, Grid, CircularProgress,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import UploadIcon from '@mui/icons-material/Upload'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import { urlImagen } from '../../services/apiClient'
import hero from '../../assets/hero.png'
import {
  listarRecurso, listarHeroSlides, crearHeroSlide, actualizarHeroSlide, cambiarEstadoHeroSlide, reordenarHeroSlides, eliminarHeroSlide, subirImagenHero,
} from './servicioAdmin'
import { moverElemento, validarArchivoImagen, normalizarDuracion, esEnlaceExterno, esRutaInterna, DURACION_MIN, DURACION_MAX } from '../home/heroSlides'
import { alfa } from '../../theme/tokens'

const TIPOS = [
  { valor: 'promocion', texto: 'Promoción', recurso: 'promociones', campo: 'promocion_id' },
  { valor: 'producto', texto: 'Producto', recurso: 'productos', campo: 'producto_id' },
  { valor: 'evento', texto: 'Evento', recurso: 'eventos', campo: 'evento_id' },
  { valor: 'personalizado', texto: 'Personalizado', recurso: null, campo: null },
]
const tipoDe = (v) => TIPOS.find((t) => t.valor === v) ?? TIPOS[3]

const VACIO = {
  tipo: 'promocion', promocion_id: null, producto_id: null, evento_id: null, titulo: '', descripcion: '', imagen_ruta: '',
  cta_texto: '', cta_url: '', duracion_segundos: 6, activo: 1,
}

const AVISO_REFERENCIA = { sin_referencia: 'Referencia no disponible', no_vigente: 'No vigente: no se muestra' }

const etiquetaOpcion = (o) => o?.titulo || o?.nombre || `#${o?.id}`

function Miniatura({ ruta }) {
  return (
    <Box
      component="img" src={ruta ? urlImagen(ruta) : hero} alt="" onError={(e) => { e.currentTarget.src = hero }}
      sx={{ width: { xs: 96, sm: 120 }, aspectRatio: '12 / 5', objectFit: 'cover', borderRadius: 1, flexShrink: 0, bgcolor: 'grey.200' }}
    />
  )
}

// Vista previa aproximada del slide tal como se verá en el Home
function VistaPrevia({ formulario, referencia }) {
  const titulo = formulario.titulo || referencia?.titulo || referencia?.nombre || 'Título del slide'
  const descripcion = formulario.descripcion || referencia?.descripcion || ''
  return (
    <Box sx={{ position: 'relative', aspectRatio: '12 / 5', borderRadius: 1, overflow: 'hidden', bgcolor: 'secondary.main', color: 'common.white' }}>
      <Box component="img" src={formulario.imagen_ruta ? urlImagen(formulario.imagen_ruta) : hero} alt="Vista previa" onError={(e) => { e.currentTarget.src = hero }}
        sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <Box sx={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, ${alfa.marino95} 20%, ${alfa.marino30})` }} />
      <Box sx={{ position: 'relative', p: 2, maxWidth: '70%' }}>
        <Typography variant="overline" sx={{ color: 'accent.main' }}>{tipoDe(formulario.tipo).texto}</Typography>
        <Typography variant="h6" component="p" sx={{ fontWeight: 800, lineHeight: 1.2 }}>{titulo}</Typography>
        {descripcion && <Typography variant="body2" sx={{ color: 'grey.300', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{descripcion}</Typography>}
        {formulario.cta_texto && <Chip label={formulario.cta_texto} color="accent" size="small" sx={{ mt: 1 }} />}
      </Box>
    </Box>
  )
}

function DialogoSlide({ abierto, inicial, onCerrar, onGuardado, avisar }) {
  const [formulario, setFormulario] = useState(inicial)
  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [errorForm, setErrorForm] = useState(null)
  const inputArchivo = useRef(null)
  const tipo = tipoDe(formulario.tipo)
  const opciones = useDatos((s) => (tipo.recurso ? listarRecurso(tipo.recurso, s) : Promise.resolve({ datos: [] })), [tipo.recurso])
  const lista = opciones.datos?.datos ?? []
  const seleccion = tipo.campo ? lista.find((o) => o.id === formulario[tipo.campo]) ?? null : null
  const cambiar = (campo) => (e) => setFormulario((f) => ({ ...f, [campo]: e.target.value }))
  const conReferencia = tipo.valor !== 'personalizado'
  const ayudaOpcional = conReferencia ? 'Opcional: vacío = usa el de la entidad' : undefined

  const alElegirArchivo = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    const fallo = validarArchivoImagen(archivo)
    if (fallo) { setErrorForm(fallo); return }
    setSubiendo(true)
    setErrorForm(null)
    try {
      const r = await subirImagenHero(archivo)
      setFormulario((f) => ({ ...f, imagen_ruta: r.datos.ruta }))
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setSubiendo(false)
    }
  }

  const validar = () => {
    if (conReferencia && !formulario[tipo.campo]) return `Selecciona ${tipo.texto.toLowerCase()}.`
    if (!conReferencia && !formulario.titulo.trim()) return 'El título es obligatorio en un slide personalizado.'
    if (!conReferencia && !formulario.imagen_ruta) return 'La imagen es obligatoria en un slide personalizado.'
    const d = Number(formulario.duracion_segundos)
    if (!Number.isInteger(d) || d < DURACION_MIN || d > DURACION_MAX) return `La duración debe estar entre ${DURACION_MIN} y ${DURACION_MAX} segundos.`
    const url = formulario.cta_url.trim()
    if (url && !esEnlaceExterno(url) && !esRutaInterna(url)) return 'El enlace debe ser una ruta interna (/...) o una URL https://.'
    return null
  }

  const guardar = async () => {
    const fallo = validar()
    if (fallo) { setErrorForm(fallo); return }
    const vacioANull = (v) => (String(v ?? '').trim() ? String(v).trim() : null)
    const cuerpo = {
      tipo: formulario.tipo,
      promocion_id: formulario.tipo === 'promocion' ? formulario.promocion_id : null,
      producto_id: formulario.tipo === 'producto' ? formulario.producto_id : null,
      evento_id: formulario.tipo === 'evento' ? formulario.evento_id : null,
      titulo: vacioANull(formulario.titulo), descripcion: vacioANull(formulario.descripcion), imagen_ruta: vacioANull(formulario.imagen_ruta),
      cta_texto: vacioANull(formulario.cta_texto), cta_url: vacioANull(formulario.cta_url),
      duracion_segundos: normalizarDuracion(formulario.duracion_segundos), activo: formulario.activo ? 1 : 0,
    }
    if (inicial.posicion != null) cuerpo.posicion = inicial.posicion
    setGuardando(true)
    setErrorForm(null)
    try {
      if (inicial.id) await actualizarHeroSlide(inicial.id, cuerpo)
      else await crearHeroSlide(cuerpo)
      avisar('Slide guardado', 'success')
      onGuardado()
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onClose={guardando ? undefined : onCerrar} fullWidth maxWidth="md" aria-labelledby="titulo-dialogo-slide">
      <DialogTitle id="titulo-dialogo-slide">{inicial.id ? 'Editar slide' : 'Nuevo slide'}</DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Stack spacing={2}>
              <TextField
                select label="Tipo" value={formulario.tipo}
                onChange={(e) => setFormulario((f) => ({ ...f, tipo: e.target.value }))}
              >
                {TIPOS.map((t) => <MenuItem key={t.valor} value={t.valor}>{t.texto}</MenuItem>)}
              </TextField>
              {conReferencia && (
                <Autocomplete
                  options={lista} value={seleccion} loading={opciones.cargando}
                  getOptionLabel={etiquetaOpcion} isOptionEqualToValue={(a, b) => a.id === b.id}
                  onChange={(_, v) => setFormulario((f) => ({ ...f, [tipo.campo]: v?.id ?? null }))}
                  renderInput={(p) => <TextField {...p} label={tipo.texto} required helperText={opciones.error ? 'No se pudo cargar la lista' : undefined} error={!!opciones.error} />}
                />
              )}
              <TextField label="Título" value={formulario.titulo} onChange={cambiar('titulo')} required={!conReferencia} helperText={ayudaOpcional} slotProps={{ htmlInput: { maxLength: 120 } }} />
              <TextField label="Descripción" value={formulario.descripcion} onChange={cambiar('descripcion')} multiline minRows={2} helperText={ayudaOpcional} slotProps={{ htmlInput: { maxLength: 300 } }} />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField label="Texto del botón" value={formulario.cta_texto} onChange={cambiar('cta_texto')} fullWidth helperText={conReferencia ? 'Vacío = botón predeterminado' : 'Ej.: Ver más'} />
                <TextField label="Enlace del botón" value={formulario.cta_url} onChange={cambiar('cta_url')} fullWidth helperText="Ruta interna (/cascos, /#eventos) o https://" />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
                <TextField
                  label="Duración (segundos)" type="number" value={formulario.duracion_segundos} onChange={cambiar('duracion_segundos')}
                  slotProps={{ htmlInput: { min: DURACION_MIN, max: DURACION_MAX, step: 1 } }} helperText={`Entre ${DURACION_MIN} y ${DURACION_MAX}`} sx={{ width: { sm: 200 } }}
                />
                <FormControlLabel control={<Switch checked={!!formulario.activo} onChange={(e) => setFormulario((f) => ({ ...f, activo: e.target.checked ? 1 : 0 }))} />} label="Activo" />
              </Stack>
            </Stack>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={1.5}>
              <Typography variant="subtitle2">Imagen {conReferencia ? '(opcional)' : '(obligatoria)'}</Typography>
              <VistaPrevia formulario={formulario} referencia={seleccion} />
              <Typography variant="body2" color="text.secondary">Recomendado 1920×800 px (12:5). JPG, PNG o WebP, máx. 3 MB.</Typography>
              <input ref={inputArchivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={alElegirArchivo} />
              <Stack direction="row" spacing={1}>
                <Button variant="outlined" startIcon={subiendo ? <CircularProgress size={16} /> : <UploadIcon />} disabled={subiendo} onClick={() => inputArchivo.current?.click()}>
                  {formulario.imagen_ruta ? 'Cambiar imagen' : 'Subir imagen'}
                </Button>
                {formulario.imagen_ruta && <Button color="inherit" onClick={() => setFormulario((f) => ({ ...f, imagen_ruta: '' }))}>Quitar</Button>}
              </Stack>
            </Stack>
          </Grid>
        </Grid>
        {errorForm && <Alert severity="error" sx={{ mt: 2 }}>{errorForm}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar} disabled={guardando}>Cancelar</Button>
        <Button variant="contained" onClick={guardar} disabled={guardando || subiendo}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
      </DialogActions>
    </Dialog>
  )
}

const aFormulario = (s) => ({
  ...VACIO, ...s,
  titulo: s.titulo ?? '', descripcion: s.descripcion ?? '', imagen_ruta: s.imagen_ruta ?? '', cta_texto: s.cta_texto ?? '', cta_url: s.cta_url ?? '',
  duracion_segundos: s.duracion_segundos ?? 6,
})

export default function AdminHeroSlides() {
  const { datos, cargando, error, recargar } = useDatos((s) => listarHeroSlides(s), [])
  const [orden, setOrden] = useState(null) // orden optimista local mientras se guarda
  const [editando, setEditando] = useState(null)
  const [aEliminar, setAEliminar] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const arrastrado = useRef(null)
  const contadorAviso = useRef(0)
  const avisar = (texto, severidad = 'success') => { contadorAviso.current += 1; setAviso({ texto, severidad, clave: contadorAviso.current }) }

  const slides = orden ?? datos?.datos ?? []
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(10)
  const desde = Math.min(pagina, Math.max(0, Math.ceil(slides.length / porPagina) - 1)) * porPagina

  const reordenar = async (nuevo) => {
    if (nuevo === slides) return
    setOrden(nuevo)
    setOcupado(true)
    try {
      await reordenarHeroSlides(nuevo.map((s) => s.id))
      avisar('Orden actualizado')
      recargar()
    } catch (err) {
      avisar(err.message, 'error')
    } finally {
      setOrden(null)
      setOcupado(false)
    }
  }

  const alternar = async (s) => {
    setOcupado(true)
    try {
      await cambiarEstadoHeroSlide(s.id, !s.activo)
      avisar(s.activo ? 'Slide desactivado' : 'Slide activado')
      recargar()
    } catch (err) {
      avisar(err.message, 'error')
    } finally {
      setOcupado(false)
    }
  }

  const confirmarEliminar = async () => {
    const s = aEliminar
    setAEliminar(null)
    try {
      await eliminarHeroSlide(s.id)
      avisar('Slide eliminado')
      recargar()
    } catch (err) {
      avisar(err.message, 'error')
    }
  }

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}>
        <Box>
          <Typography variant="h5" component="h1">Hero Slider</Typography>
          <Typography variant="body2" color="text.secondary">Arrastra o usa las flechas para cambiar el orden. Solo se muestran los slides activos y vigentes.</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditando({ ...VACIO, posicion: undefined })}>Nuevo slide</Button>
      </Stack>

      <Estado cargando={cargando && !orden} error={error} onReintentar={recargar} vacio={!slides.length} textoVacio="Aún no hay slides. El Home mostrará el slide institucional de la tienda."
        accionVacio={<Button variant="outlined" startIcon={<AddIcon />} onClick={() => setEditando({ ...VACIO })}>Crear el primero</Button>}>
        <Stack component="ol" spacing={1.5} sx={{ listStyle: 'none', p: 0, m: 0 }} aria-label="Slides en orden de aparición">
          {slides.slice(desde, desde + porPagina).map((s, k) => { const i = desde + k; return (
            <Paper
              component="li" key={s.id} variant="outlined" draggable={!ocupado}
              onDragStart={(e) => { arrastrado.current = i; e.dataTransfer.effectAllowed = 'move' }}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }}
              onDrop={(e) => { e.preventDefault(); const desde = arrastrado.current; arrastrado.current = null; if (desde != null) reordenar(moverElemento(slides, desde, i)) }}
              onDragEnd={() => { arrastrado.current = null }}
              sx={{ p: 1.5, display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: { xs: 'wrap', md: 'nowrap' }, opacity: s.activo ? 1 : 0.65 }}
            >
              <DragIndicatorIcon sx={{ color: 'text.disabled', cursor: 'grab', display: { xs: 'none', sm: 'block' } }} aria-hidden="true" />
              <Typography sx={{ fontWeight: 700, width: 24, textAlign: 'center' }}>{i + 1}</Typography>
              <Miniatura ruta={s.imagen_ruta} />
              <Box sx={{ flexGrow: 1, minWidth: 180 }}>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  <Chip size="small" label={tipoDe(s.tipo).texto} variant="outlined" />
                  <Chip size="small" label={s.activo ? 'Activo' : 'Inactivo'} color={s.activo ? 'success' : 'default'} />
                  <Typography variant="body2" color="text.secondary">{normalizarDuracion(s.duracion_segundos)} s</Typography>
                </Stack>
                <Typography sx={{ fontWeight: 600, mt: 0.5, overflowWrap: 'anywhere' }}>{s.titulo || s.nombreReferencia || 'Sin título'}</Typography>
                {s.titulo && s.nombreReferencia && <Typography variant="body2" color="text.secondary">{s.nombreReferencia}</Typography>}
                {s.estadoReferencia && s.estadoReferencia !== 'ok' && (
                  <Alert severity="warning" sx={{ mt: 1, py: 0 }}>{AVISO_REFERENCIA[s.estadoReferencia] ?? 'Revisar referencia'}</Alert>
                )}
              </Box>
              <Stack direction="row" sx={{ alignItems: 'center', flexShrink: 0, ml: 'auto' }}>
                <Tooltip title={s.activo ? 'Desactivar' : 'Activar'}>
                  <Switch checked={!!s.activo} disabled={ocupado} onChange={() => alternar(s)} slotProps={{ input: { 'aria-label': `Activar slide ${s.titulo || s.nombreReferencia || s.id}` } }} />
                </Tooltip>
                <IconButton aria-label="Subir" disabled={ocupado || i === 0} onClick={() => reordenar(moverElemento(slides, i, i - 1))}><ArrowUpwardIcon /></IconButton>
                <IconButton aria-label="Bajar" disabled={ocupado || i === slides.length - 1} onClick={() => reordenar(moverElemento(slides, i, i + 1))}><ArrowDownwardIcon /></IconButton>
                <IconButton aria-label="Editar" onClick={() => setEditando(aFormulario(s))}><EditIcon /></IconButton>
                <IconButton aria-label="Eliminar" color="error" onClick={() => setAEliminar(s)}><DeleteIcon /></IconButton>
              </Stack>
            </Paper>
          )})}
        </Stack>
        <TablePagination component="div" count={slides.length} page={desde / porPagina} rowsPerPage={porPagina} rowsPerPageOptions={[10, 25, 50]} labelRowsPerPage="Filas por página"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
          onPageChange={(_, p) => setPagina(p)} onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0) }} />
      </Estado>

      {editando && (
        <DialogoSlide
          key={editando.id ?? 'nuevo'} abierto inicial={editando} avisar={avisar}
          onCerrar={() => setEditando(null)} onGuardado={() => { setEditando(null); recargar() }}
        />
      )}

      <Dialog open={!!aEliminar} onClose={() => setAEliminar(null)} aria-labelledby="titulo-eliminar-slide">
        <DialogTitle id="titulo-eliminar-slide">¿Eliminar slide?</DialogTitle>
        <DialogContent>
          <Typography>Se eliminará «{aEliminar?.titulo || aEliminar?.nombreReferencia || `#${aEliminar?.id}`}». La promoción, producto o evento asociado no se modifica.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAEliminar(null)}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={confirmarEliminar}>Eliminar</Button>
        </DialogActions>
      </Dialog>

      <Snackbar key={aviso?.clave} open={!!aviso} autoHideDuration={4000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {aviso ? <Alert severity={aviso.severidad} variant="filled" onClose={() => setAviso(null)}>{aviso.texto}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}
