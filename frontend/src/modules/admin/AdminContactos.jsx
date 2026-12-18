import { useState } from 'react'
import {
  Box, Table, TableHead, TableRow, TableCell, TableBody, Paper, TableContainer, TextField, MenuItem,
  Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert, Stack, Chip, Typography, IconButton, TablePagination,
} from '@mui/material'
import VisibilityIcon from '@mui/icons-material/Visibility'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import EncabezadoModulo from './ui/EncabezadoModulo'
import { useAviso } from './ui/useAviso'
import { moduloPorRuta } from './metadatosModulos'
import { formatearFecha } from '../../shared/formato'
import { listarContactos, obtenerContacto, cambiarEstadoContacto, listarRecurso, confirmarVenta } from './servicioAdmin'

const ESTADOS = ['ABIERTO', 'INCONCLUSO', 'CERRADO']
const COLOR_ESTADO = { ABIERTO: 'warning', INCONCLUSO: 'info', CERRADO: 'default' }

function TransicionEstado({ contacto, onCambiado }) {
  const [estado, setEstado] = useState('')
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState('')
  const { avisar } = useAviso()
  const opciones = ESTADOS.filter((e) => e !== contacto.estado)
  if (contacto.estado === 'CERRADO') return <Typography color="text.secondary">Contacto cerrado; no admite más cambios de estado.</Typography>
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
      <Stack direction="row" spacing={1}>
        <TextField select size="small" label="Nuevo estado" sx={{ minWidth: 160 }} value={estado} onChange={(e) => setEstado(e.target.value)}>
          {opciones.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Comentario" sx={{ flex: 1 }} value={comentario} onChange={(e) => setComentario(e.target.value)} />
        <Button variant="contained" disabled={!estado} onClick={aplicar}>Cambiar</Button>
      </Stack>
    </Stack>
  )
}

function FormularioConfirmarVenta({ contacto, sedes, abierto, onCerrar, onGuardado }) {
  const [sedeId, setSedeId] = useState('')
  const [seleccion, setSeleccion] = useState(() => (contacto.productos ?? []).map((p) => ({ ...p, marcar: false, cantidad: 1, precioUnitario: '' })))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { avisar } = useAviso()

  const actualizar = (i, cambio) => setSeleccion((s) => s.map((it, j) => (j === i ? { ...it, ...cambio } : it)))

  const guardar = async () => {
    setError('')
    const items = seleccion.filter((s) => s.marcar)
    if (!sedeId) { setError('Selecciona la sede'); return }
    if (!items.length) { setError('Marca al menos un producto vendido'); return }
    for (const it of items) {
      if (!Number(it.cantidad) || Number(it.cantidad) < 1) { setError('La cantidad debe ser mayor a 0'); return }
      if (it.precioUnitario === '' || Number(it.precioUnitario) < 0) { setError('Indica el precio unitario de cada producto'); return }
    }
    setGuardando(true)
    try {
      await confirmarVenta({
        contactoId: contacto.id, sedeId: Number(sedeId),
        items: items.map((it) => ({
          productoId: it.producto_id, productoColorId: it.producto_color_id, productoVarianteId: it.producto_variante_id,
          cantidad: Number(it.cantidad), precioUnitario: Number(it.precioUnitario),
        })),
      })
      avisar('Venta registrada')
      onGuardado()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="sm">
      <DialogTitle>Confirmar venta</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          Esto registra una venta YA ACORDADA por WhatsApp o en tienda; no es una compra en línea.
          Selecciona solo los productos que realmente se vendieron.
        </Alert>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField select label="Sede" fullWidth margin="dense" required value={sedeId} onChange={(e) => setSedeId(e.target.value)}>
          {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
        </TextField>
        {seleccion.map((it, i) => (
          <Paper key={it.id} variant="outlined" sx={{ p: 1.5, mt: 1.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip label={it.marcar ? 'Vendido' : 'No vendido'} color={it.marcar ? 'success' : 'default'}
                onClick={() => actualizar(i, { marcar: !it.marcar })} clickable sx={{ mr: 1 }} />
              <Typography sx={{ flex: 1, minWidth: 120 }}>{it.producto_nombre}</Typography>
              <TextField label="Cantidad" size="small" type="number" sx={{ width: 100 }} value={it.cantidad}
                onChange={(e) => actualizar(i, { cantidad: e.target.value })} disabled={!it.marcar} />
              <TextField label="Precio unitario" size="small" type="number" sx={{ width: 150 }} value={it.precioUnitario}
                onChange={(e) => actualizar(i, { precioUnitario: e.target.value })} disabled={!it.marcar} />
            </Stack>
          </Paper>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cancelar</Button>
        <Button variant="contained" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Confirmar venta'}</Button>
      </DialogActions>
    </Dialog>
  )
}

function DetalleContacto({ id, sedes, onCerrar, onCambiado }) {
  const { datos, cargando, error, recargar } = useDatos((s) => obtenerContacto(id, s), [id])
  const [dialogoVenta, setDialogoVenta] = useState(false)
  const contacto = datos?.datos
  const sinAcceso = error?.estado === 403
  return (
    <Dialog open onClose={onCerrar} fullWidth maxWidth="sm">
      <DialogTitle>Detalle del contacto</DialogTitle>
      <DialogContent>
        {sinAcceso ? (
          <Alert severity="warning">No tienes acceso a este contacto: solo puedes consultar contactos con al menos una venta registrada en tu sede.</Alert>
        ) : (
          <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!contacto} textoVacio="No encontrado.">
            {contacto && (
              <Box>
                <Typography sx={{ fontWeight: 700 }}>{contacto.nombre}</Typography>
                <Typography color="text.secondary">{contacto.telefono} · {formatearFecha(contacto.creado_en?.slice(0, 10))}</Typography>
                <Chip size="small" label={contacto.estado} color={COLOR_ESTADO[contacto.estado]} sx={{ mt: 1 }} />
                <Typography variant="subtitle2" sx={{ mt: 2 }}>Productos consultados</Typography>
                {(contacto.productos ?? []).map((p) => (
                  <Typography key={p.id} variant="body2" color="text.secondary">• {p.producto_nombre}{p.nota ? ` — ${p.nota}` : ''}</Typography>
                ))}
                <Typography variant="subtitle2" sx={{ mt: 2 }}>Historial</Typography>
                {(contacto.historial ?? []).map((h) => (
                  <Typography key={h.id} variant="body2" color="text.secondary">
                    {h.estado_anterior ?? '—'} → {h.estado_nuevo} · {formatearFecha(h.creado_en?.slice(0, 10))}{h.comentario ? ` (${h.comentario})` : ''}
                  </Typography>
                ))}
                <TransicionEstado contacto={contacto} onCambiado={() => { recargar(); onCambiado() }} />
                <Button sx={{ mt: 2 }} variant="outlined" disabled={!contacto.productos?.length} onClick={() => setDialogoVenta(true)}>
                  Confirmar venta
                </Button>
              </Box>
            )}
          </Estado>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cerrar</Button>
      </DialogActions>
      {contacto && dialogoVenta && (
        <FormularioConfirmarVenta
          contacto={contacto} sedes={sedes} abierto={dialogoVenta} onCerrar={() => setDialogoVenta(false)}
          onGuardado={() => { setDialogoVenta(false); recargar(); onCambiado() }}
        />
      )}
    </Dialog>
  )
}

export default function AdminContactos() {
  const [filtros, setFiltros] = useState({ estado: '', telefono: '', nombre: '' })
  const [detalleId, setDetalleId] = useState(null)
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(10)
  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []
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
          {ESTADOS.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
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
                  <TableCell><Chip size="small" label={f.estado} color={COLOR_ESTADO[f.estado]} /></TableCell>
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
      {detalleId && <DetalleContacto id={detalleId} sedes={sedes} onCerrar={() => setDetalleId(null)} onCambiado={recargar} />}
    </Box>
  )
}
