import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Table, TableHead, TableRow, TableCell, TableBody, Paper, TableContainer, TextField, MenuItem,
  Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert, Stack, Chip, Typography, IconButton, TablePagination,
  Autocomplete,
} from '@mui/material'
import VisibilityIcon from '@mui/icons-material/Visibility'
import DeleteIcon from '@mui/icons-material/Delete'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import EncabezadoModulo from './ui/EncabezadoModulo'
import { useAviso } from './ui/useAviso'
import { moduloPorRuta } from './metadatosModulos'
import { formatearFecha, formatearFechaHora, formatearPrecio } from '../../shared/formato'
import {
  listarContactos, obtenerContacto, cambiarEstadoContacto, listarRecurso,
  agregarProductoContacto, actualizarProductoContacto, eliminarProductoContacto,
} from './servicioAdmin'

const ESTADOS = ['NUEVA', 'EN_ATENCION', 'COTIZADA', 'VENTA_CONCRETADA', 'NO_CONCRETADA']
const ESTADOS_FINALES = ['VENTA_CONCRETADA', 'NO_CONCRETADA']
const COLOR_ESTADO = {
  NUEVA: 'warning',
  EN_ATENCION: 'info',
  COTIZADA: 'secondary',
  VENTA_CONCRETADA: 'success',
  NO_CONCRETADA: 'default',
}
// Etiquetas en español legible para el enum crudo de estados que maneja el backend.
const ETIQUETA_ESTADO = {
  NUEVA: 'Nueva',
  EN_ATENCION: 'En atención',
  COTIZADA: 'Cotizada',
  VENTA_CONCRETADA: 'Venta concretada',
  NO_CONCRETADA: 'No concretada',
}

// Transiciones manuales permitidas (ver contactos.admin.rutas.js, transicionValida): NUEVA y
// EN_ATENCION se alternan libremente, y desde NUEVA/EN_ATENCION/COTIZADA se puede cerrar hacia
// NO_CONCRETADA. COTIZADA y VENTA_CONCRETADA nunca son destino manual.
const transicionesPermitidas = (actual) => {
  if (actual === 'NUEVA') return ['EN_ATENCION', 'NO_CONCRETADA']
  if (actual === 'EN_ATENCION') return ['NUEVA', 'NO_CONCRETADA']
  if (actual === 'COTIZADA') return ['NO_CONCRETADA']
  return []
}

function TransicionEstado({ contacto, onCambiado, accionExtra }) {
  const [estado, setEstado] = useState('')
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState('')
  const { avisar } = useAviso()
  const opciones = transicionesPermitidas(contacto.estado)
  if (ESTADOS_FINALES.includes(contacto.estado)) {
    return null
  }
  const aplicar = async () => {
    if (!estado) return
    setError('')
    try {
      await cambiarEstadoContacto(contacto.id, estado, comentario || null)
      avisar('Estado actualizado')
      setEstado(''); setComentario('')
      onCambiado()
    } catch (err) { setError(err.message) }
  }
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
        <TextField select size="small" label="Nuevo estado" sx={{ minWidth: 160 }} value={estado} onChange={(e) => setEstado(e.target.value)}>
          {opciones.map((o) => <MenuItem key={o} value={o}>{ETIQUETA_ESTADO[o] ?? o}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Comentario" sx={{ width: 180 }} value={comentario} onChange={(e) => setComentario(e.target.value)} />
        <Button variant="contained" disabled={!estado} onClick={aplicar}>Actualizar</Button>
        {accionExtra}
      </Stack>
    </Stack>
  )
}

// Selector inline para completar color/talla de un ítem cotizado que llegó sin esa información
// (típicamente desde una promoción). Se apoya en el catálogo real del producto (colores/variantes)
// para ofrecer solo combinaciones válidas, y persiste con `actualizarProductoContacto`.
function SelectorColorTalla({ contacto, item, producto, deshabilitado, onGuardado }) {
  const [colorId, setColorId] = useState('')
  const [varianteId, setVarianteId] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const { avisar } = useAviso()
  const colorElegido = producto.colores.find((c) => String(c.id) === String(colorId))
  const variantesDisponibles = colorElegido ? colorElegido.variantes : []
  const requiereColor = producto.colores.length > 0
  const requiereTalla = variantesDisponibles.length > 0

  const listo = (!requiereColor || colorId !== '') && (!requiereTalla || varianteId !== '')

  const guardar = async () => {
    setError('')
    setGuardando(true)
    try {
      await actualizarProductoContacto(contacto.id, item.id, {
        productoColorId: colorId === '' ? null : Number(colorId),
        productoVarianteId: varianteId === '' ? null : Number(varianteId),
      })
      avisar('Color/talla actualizados')
      onGuardado()
    } catch (err) { setError(err.message) } finally { setGuardando(false) }
  }

  return (
    <Stack spacing={0.5} sx={{ mt: 0.5 }}>
      {error && <Alert severity="error" sx={{ py: 0 }}>{error}</Alert>}
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
        {requiereColor && (
          <TextField
            select size="small" label="Color" sx={{ minWidth: 120 }} disabled={deshabilitado}
            value={colorId}
            onChange={(e) => { setColorId(e.target.value); setVarianteId('') }}
          >
            {producto.colores.map((c) => <MenuItem key={c.id} value={c.id}>{c.nombre}</MenuItem>)}
          </TextField>
        )}
        {requiereTalla && (
          <TextField
            select size="small" label="Talla" sx={{ minWidth: 100 }} disabled={deshabilitado || !colorElegido}
            value={varianteId}
            onChange={(e) => setVarianteId(e.target.value)}
          >
            {variantesDisponibles.map((v) => <MenuItem key={v.id} value={v.id}>{v.talla}</MenuItem>)}
          </TextField>
        )}
        <Button size="small" variant="outlined" disabled={deshabilitado || !listo || guardando} onClick={guardar}>Guardar</Button>
      </Stack>
    </Stack>
  )
}

function CotizacionContacto({ contacto, onCambio }) {
  const deshabilitado = ESTADOS_FINALES.includes(contacto.estado)
  const [error, setError] = useState('')
  const [productoSel, setProductoSel] = useState(null)
  const [cantidadNueva, setCantidadNueva] = useState('1')
  const [precioNuevo, setPrecioNuevo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { avisar } = useAviso()
  const { datos: datosProductos, cargando: cargandoProductos } = useDatos((s) => listarRecurso('productos', s), [])
  const productos = datosProductos?.datos ?? []
  const items = contacto.productos ?? []
  // El total estimado usa precio_catalogo como respaldo cuando aún no se ha fijado/persistido
  // un precio_unitario manual, para que no aparezca en 0 solo porque el vendedor no ha tocado
  // los campos todavía (el precio de catálogo ya se muestra como sugerencia en cada fila).
  const total = items.reduce((acc, it) => acc + Number(it.subtotal ?? (it.cantidad * (it.precio_unitario ?? it.precio_catalogo ?? 0))), 0)

  const guardarItem = async (item, cambio) => {
    setError('')
    try {
      await actualizarProductoContacto(contacto.id, item.id, cambio)
      onCambio()
    } catch (err) { setError(err.message) }
  }

  const eliminar = async (item) => {
    setError('')
    try {
      await eliminarProductoContacto(contacto.id, item.id)
      avisar('Producto eliminado')
      onCambio()
    } catch (err) { setError(err.message) }
  }

  const agregar = async () => {
    if (!productoSel) return
    setError('')
    setGuardando(true)
    try {
      await agregarProductoContacto(contacto.id, {
        productoId: productoSel.id,
        cantidad: cantidadNueva ? Number(cantidadNueva) : 1,
        precioUnitario: precioNuevo === '' ? null : Number(precioNuevo),
      })
      avisar('Producto agregado')
      setProductoSel(null); setCantidadNueva('1'); setPrecioNuevo('')
      onCambio()
    } catch (err) { setError(err.message) } finally { setGuardando(false) }
  }

  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2">Productos cotizados</Typography>
      {error && <Alert severity="error" sx={{ my: 1 }}>{error}</Alert>}
      <TableContainer component={Paper} variant="outlined" sx={{ mt: 1 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Producto</TableCell>
              <TableCell align="right">Cantidad</TableCell>
              <TableCell align="right">Precio unitario</TableCell>
              <TableCell align="right">Subtotal</TableCell>
              <TableCell align="right">Quitar</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((it) => (
              <TableRow key={it.id}>
                <TableCell>
                  {it.producto_nombre}{it.nota ? ` — ${it.nota}` : ''}
                  {(it.color_nombre || it.talla) && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      {[it.color_nombre, it.talla].filter(Boolean).join(' · ')}
                    </Typography>
                  )}
                  {!it.color_nombre && !it.talla && !it.producto_color_id && !it.producto_variante_id && (() => {
                    const producto = productos.find((p) => p.id === it.producto_id)
                    const requiereSeleccion = producto && (producto.colores?.length > 0)
                    if (!requiereSeleccion) return null
                    return (
                      <SelectorColorTalla
                        contacto={contacto}
                        item={it}
                        producto={producto}
                        deshabilitado={deshabilitado}
                        onGuardado={onCambio}
                      />
                    )
                  })()}
                </TableCell>
                <TableCell align="right">
                  <TextField
                    type="number" size="small" sx={{ width: 90 }} defaultValue={it.cantidad} disabled={deshabilitado}
                    onBlur={(e) => { const v = Number(e.target.value); if (v && v !== it.cantidad) guardarItem(it, { cantidad: v }) }}
                  />
                </TableCell>
                <TableCell align="right">
                  <TextField
                    type="number" size="small" sx={{ width: 120 }}
                    // Si el público nunca fijó precio_unitario, se muestra el precio de
                    // catálogo vigente como sugerencia visual (el vendedor ve de entrada el
                    // precio de venta real en vez de un campo vacío). Decisión deliberada: esto
                    // NO se persiste automáticamente; solo se guarda si el vendedor efectivamente
                    // modifica el valor mostrado, para evitar escrituras sorpresivas al backend
                    // con solo abrir/perder foco del campo sin intención de cambiarlo.
                    defaultValue={it.precio_unitario ?? it.precio_catalogo ?? ''} disabled={deshabilitado}
                    onBlur={(e) => {
                      const v = e.target.value
                      const nuevo = v === '' ? null : Number(v)
                      const mostrado = it.precio_unitario ?? it.precio_catalogo ?? null
                      if (nuevo !== mostrado) guardarItem(it, { precioUnitario: nuevo })
                    }}
                  />
                </TableCell>
                <TableCell align="right">{it.subtotal != null ? formatearPrecio(it.subtotal) : '—'}</TableCell>
                <TableCell align="right">
                  <IconButton size="small" aria-label="Eliminar" disabled={deshabilitado} onClick={() => eliminar(it)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
            {!items.length && (
              <TableRow><TableCell colSpan={5} align="center">Sin productos cotizados</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography sx={{ mt: 1, fontWeight: 700 }}>Total: {formatearPrecio(total)}</Typography>
      {!deshabilitado && (
        <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <Autocomplete
            options={productos}
            loading={cargandoProductos}
            value={productoSel}
            getOptionLabel={(p) => p.nombre ?? ''}
            isOptionEqualToValue={(p, v) => p.id === v.id}
            onChange={(_, v) => { setProductoSel(v); setPrecioNuevo(v?.precio_venta != null ? String(v.precio_venta) : '') }}
            sx={{ minWidth: 220, flex: 1 }}
            renderInput={(params) => <TextField {...params} label="Agregar producto" size="small" />}
          />
          <TextField label="Cantidad" type="number" size="small" sx={{ width: 100 }} value={cantidadNueva} onChange={(e) => setCantidadNueva(e.target.value)} />
          <TextField label="Precio unitario" type="number" size="small" sx={{ width: 140 }} value={precioNuevo} onChange={(e) => setPrecioNuevo(e.target.value)} />
          <Button variant="outlined" disabled={!productoSel || guardando} onClick={agregar}>Agregar</Button>
        </Stack>
      )}
    </Box>
  )
}

function DetalleContacto({ id, onCerrar, onCambiado }) {
  const { datos, cargando, error, recargar } = useDatos((s) => obtenerContacto(id, s), [id])
  const navegar = useNavigate()
  const contacto = datos?.datos
  const sinAcceso = error?.estado === 403
  return (
    <Dialog open onClose={onCerrar} fullWidth maxWidth="md">
      <DialogTitle>Detalle</DialogTitle>
      <DialogContent>
        {sinAcceso ? (
          <Alert severity="warning">No tienes acceso a este contacto: solo puedes consultar contactos con al menos una venta registrada en tu sede.</Alert>
        ) : (
          <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!contacto} textoVacio="No encontrado.">
            {contacto && (
              <Box>
                <Typography sx={{ fontWeight: 700 }}>{contacto.nombre}</Typography>
                <Typography color="text.secondary">{contacto.telefono} · {formatearFecha(contacto.creado_en?.slice(0, 10))}</Typography>
                <Chip size="small" label={ETIQUETA_ESTADO[contacto.estado] ?? contacto.estado} color={COLOR_ESTADO[contacto.estado]} sx={{ mt: 1 }} />
                <CotizacionContacto contacto={contacto} onCambio={() => { recargar(); onCambiado() }} />
                <Typography variant="subtitle2" sx={{ mt: 2 }}>Historial</Typography>
                <Stack spacing={0.5} sx={{ mt: 1 }}>
                  {(contacto.historial ?? []).slice().reverse().map((h) => (
                    <Typography key={h.id} variant="body2">
                      <Box component="span" sx={{ fontWeight: 700 }}>{ETIQUETA_ESTADO[h.estado_nuevo] ?? h.estado_nuevo}</Box>
                      {' · '}{formatearFechaHora(h.creado_en)}
                      {h.comentario && (
                        <Box component="span" sx={{ color: 'text.secondary' }}>{' — '}{h.comentario}</Box>
                      )}
                    </Typography>
                  ))}
                  {!(contacto.historial ?? []).length && (
                    <Typography variant="body2" color="text.secondary">Sin historial registrado.</Typography>
                  )}
                </Stack>
                <TransicionEstado
                  contacto={contacto}
                  onCambiado={() => { recargar(); onCambiado() }}
                  accionExtra={!ESTADOS_FINALES.includes(contacto.estado) ? (
                    <Button
                      color="success"
                      variant="outlined"
                      disabled={!contacto.productos?.length}
                      onClick={() => navegar(`/admin/ventas/nueva?contactoId=${contacto.id}`)}
                    >
                      Venta
                    </Button>
                  ) : null}
                />
              </Box>
            )}
          </Estado>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  )
}

export default function AdminContactos() {
  const [filtros, setFiltros] = useState({ estado: '', telefono: '', nombre: '' })
  const [detalleId, setDetalleId] = useState(null)
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(10)
  const { datos, cargando, error, recargar } = useDatos((s) => listarContactos(filtros, s), [filtros.estado, filtros.telefono, filtros.nombre])
  const filas = datos?.datos ?? []
  const paginaValida = Math.min(pagina, Math.max(0, Math.ceil(filas.length / porPagina) - 1))
  const filasPagina = filas.slice(paginaValida * porPagina, paginaValida * porPagina + porPagina)
  const modulo = moduloPorRuta('/admin/contactos')
  const cambiarFiltro = (campo, valor) => { setFiltros((f) => ({ ...f, [campo]: valor })); setPagina(0) }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
        <TextField select label="Estado" size="small" sx={{ minWidth: 160 }} value={filtros.estado} onChange={(e) => cambiarFiltro('estado', e.target.value)}>
          <MenuItem value="">Todos</MenuItem>
          {ESTADOS.map((e) => <MenuItem key={e} value={e}>{ETIQUETA_ESTADO[e] ?? e}</MenuItem>)}
        </TextField>
        <TextField label="Teléfono" size="small" value={filtros.telefono} onChange={(e) => cambiarFiltro('telefono', e.target.value)} />
        <TextField label="Nombre" size="small" value={filtros.nombre} onChange={(e) => cambiarFiltro('nombre', e.target.value)} />
      </Stack>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!filas.length} textoVacio="Sin contactos registrados.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Nombre</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Teléfono</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Estado</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Fecha</TableCell>
                <TableCell align="right" sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Ver</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filasPagina.map((f) => (
                <TableRow key={f.id} hover>
                  <TableCell>{f.nombre}</TableCell>
                  <TableCell>{f.telefono}</TableCell>
                  <TableCell><Chip size="small" label={ETIQUETA_ESTADO[f.estado] ?? f.estado} color={COLOR_ESTADO[f.estado]} /></TableCell>
                  <TableCell>{formatearFecha(f.creado_en?.slice(0, 10))}</TableCell>
                  <TableCell align="right">
                    <IconButton size="small" aria-label="Ver detalle" onClick={() => setDetalleId(f.id)}><VisibilityIcon fontSize="small" /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div" count={filas.length} page={paginaValida} rowsPerPage={porPagina}
            rowsPerPageOptions={[10, 25, 50, 100]} labelRowsPerPage="Filas por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            onPageChange={(_, p) => setPagina(p)} onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0) }}
          />
        </TableContainer>
      </Estado>
      {detalleId && <DetalleContacto id={detalleId} onCerrar={() => setDetalleId(null)} onCambiado={recargar} />}
    </Box>
  )
}
