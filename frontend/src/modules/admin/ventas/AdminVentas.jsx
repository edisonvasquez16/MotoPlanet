import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Table, TableHead, TableRow, TableCell, TableBody, Paper, TableContainer, TextField, MenuItem,
  Stack, Chip, IconButton, TablePagination, Button,
} from '@mui/material'
import VisibilityIcon from '@mui/icons-material/Visibility'
import BlockIcon from '@mui/icons-material/Block'
import AssignmentReturnIcon from '@mui/icons-material/AssignmentReturn'
import AddIcon from '@mui/icons-material/Add'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { useSesion } from '../useSesion'
import { moduloPorRuta } from '../metadatosModulos'
import { listarVentas, listarRecurso, anularVenta, devolverItemsVenta, usuariosActivosVenta } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'
import AnularVenta from './AnularVenta'
import DevolucionVenta from './DevolucionVenta'

const CANALES = ['TIENDA', 'WEB']
const ESTADOS = ['CONFIRMADA', 'ANULADA']
const COLOR_ESTADO = { CONFIRMADA: 'success', ANULADA: 'error' }

export default function AdminVentas() {
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const navegar = useNavigate()
  const { avisar } = useAviso()

  const [filtros, setFiltros] = useState({ desde: '', hasta: '', canal: '', estado: '', sedeId: '', atendidoPorId: '', numeroComprobante: '' })
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(10)
  const [ventaAnular, setVentaAnular] = useState(null)
  const [ventaDevolver, setVentaDevolver] = useState(null)

  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []
  const { datos: datosUsuariosVenta } = useDatos((s) => usuariosActivosVenta(s), [])
  const usuariosVenta = datosUsuariosVenta?.datos ?? []

  const parametros = {
    desde: filtros.desde || undefined,
    hasta: filtros.hasta || undefined,
    canal: filtros.canal || undefined,
    estado: filtros.estado || undefined,
    sedeId: esAdmin ? (filtros.sedeId || undefined) : undefined,
    atendidoPorId: filtros.atendidoPorId || undefined,
    numeroComprobante: filtros.numeroComprobante || undefined,
    pagina: pagina + 1,
    limite: porPagina,
  }
  const { datos, cargando, error, recargar } = useDatos(
    (s) => listarVentas(parametros, s),
    [filtros.desde, filtros.hasta, filtros.canal, filtros.estado, filtros.sedeId, filtros.atendidoPorId, filtros.numeroComprobante, pagina, porPagina],
  )
  const filas = datos?.datos ?? []
  const total = datos?.meta?.total ?? filas.length
  const modulo = moduloPorRuta('/admin/ventas')

  const cambiarFiltro = (campo, valor) => { setFiltros((f) => ({ ...f, [campo]: valor })); setPagina(0) }

  // El selector de fecha exacta de la columna "Fecha" comparte estado con Desde/Hasta de arriba:
  // seleccionar un día aplica el mismo valor a ambos (rango de un solo día), y se muestra vacío
  // si el rango actual no corresponde a un único día (para no mostrar un valor ambiguo/contradictorio).
  const fechaExacta = filtros.desde && filtros.desde === filtros.hasta ? filtros.desde : ''
  const cambiarFechaExacta = (valor) => { setFiltros((f) => ({ ...f, desde: valor, hasta: valor })); setPagina(0) }

  const anular = async (motivo) => {
    await anularVenta(ventaAnular.id, motivo)
    avisar('Venta anulada')
    setVentaAnular(null)
    recargar()
  }

  const devolver = async (cuerpo) => {
    const r = await devolverItemsVenta(ventaDevolver.id, cuerpo)
    avisar(`Devolución registrada · Crédito generado: ${formatearPrecio(r.datos.creditoGenerado?.valor ?? 0)}`)
    recargar()
    return r
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion}>
        <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField label="Desde" type="date" size="small" value={filtros.desde} onChange={(e) => cambiarFiltro('desde', e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 170 }} />
          <TextField label="Hasta" type="date" size="small" value={filtros.hasta} onChange={(e) => cambiarFiltro('hasta', e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 170 }} />
          <Button variant="outlined" onClick={() => navegar('/admin/ventas/pendientes')}>Ventas pendientes</Button>
          <Button variant="contained" color="accent" startIcon={<AddIcon />} onClick={() => navegar('/admin/ventas/nueva')}>Nueva venta</Button>
        </Stack>
      </EncabezadoModulo>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!filas.length} textoVacio="Sin ventas registradas.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Comprobante</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Fecha</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Sede</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Canal</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Atendió</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Estado</TableCell>
                <TableCell align="right" sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Total</TableCell>
                <TableCell align="right" sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Acciones</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }}>
                  <TextField size="small" fullWidth placeholder="Buscar…" value={filtros.numeroComprobante}
                    onChange={(e) => cambiarFiltro('numeroComprobante', e.target.value)} sx={{ minWidth: 140 }} />
                </TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }}>
                  <TextField type="date" size="small" fullWidth value={fechaExacta}
                    onChange={(e) => cambiarFechaExacta(e.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 150 }} />
                </TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }}>
                  {esAdmin && (
                    <TextField select size="small" fullWidth value={filtros.sedeId} onChange={(e) => cambiarFiltro('sedeId', e.target.value)}
                      slotProps={{ select: { displayEmpty: true } }} sx={{ minWidth: 140 }}>
                      <MenuItem value="">Todas</MenuItem>
                      {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
                    </TextField>
                  )}
                </TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }}>
                  <TextField select size="small" fullWidth value={filtros.canal} onChange={(e) => cambiarFiltro('canal', e.target.value)}
                    slotProps={{ select: { displayEmpty: true } }} sx={{ minWidth: 120 }}>
                    <MenuItem value="">Todos</MenuItem>
                    {CANALES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }}>
                  <TextField select size="small" fullWidth value={filtros.atendidoPorId} onChange={(e) => cambiarFiltro('atendidoPorId', e.target.value)}
                    slotProps={{ select: { displayEmpty: true } }} sx={{ minWidth: 150 }}>
                    <MenuItem value="">Todos</MenuItem>
                    {usuariosVenta.map((u) => <MenuItem key={u.id} value={u.id}>{u.nombre}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }}>
                  <TextField select size="small" fullWidth value={filtros.estado} onChange={(e) => cambiarFiltro('estado', e.target.value)}
                    slotProps={{ select: { displayEmpty: true } }} sx={{ minWidth: 130 }}>
                    <MenuItem value="">Todos</MenuItem>
                    {ESTADOS.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }} />
                <TableCell sx={{ bgcolor: 'surfaceVariant.main' }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.id} hover>
                  <TableCell>{f.numero_comprobante}</TableCell>
                  <TableCell>{(f.fecha ?? '').slice(0, 10)}</TableCell>
                  <TableCell>{f.sede_nombre}</TableCell>
                  <TableCell>{f.canal}</TableCell>
                  <TableCell>{f.atendido_por_nombre ?? '—'}</TableCell>
                  <TableCell><Chip size="small" label={f.estado} color={COLOR_ESTADO[f.estado]} /></TableCell>
                  <TableCell align="right">{formatearPrecio(f.total)}</TableCell>
                  <TableCell align="right">
                    <IconButton size="small" aria-label="Ver comprobante" onClick={() => navegar(`/admin/ventas/${f.id}/comprobante`)}>
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                    {esAdmin && f.estado === 'CONFIRMADA' && (
                      <>
                        <IconButton size="small" aria-label="Devolver ítems" onClick={() => setVentaDevolver(f)}>
                          <AssignmentReturnIcon fontSize="small" />
                        </IconButton>
                        <IconButton size="small" aria-label="Anular venta" onClick={() => setVentaAnular(f)}>
                          <BlockIcon fontSize="small" />
                        </IconButton>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div" count={total} page={pagina} rowsPerPage={porPagina}
            rowsPerPageOptions={[10, 25, 50, 100]} labelRowsPerPage="Filas por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            onPageChange={(_, p) => setPagina(p)} onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0) }}
          />
        </TableContainer>
      </Estado>
      {ventaAnular && (
        <AnularVenta abierto={!!ventaAnular} onCerrar={() => setVentaAnular(null)} onConfirmar={anular} />
      )}
      {ventaDevolver && (
        <DevolucionVenta venta={ventaDevolver} onCerrar={() => setVentaDevolver(null)} onConfirmar={devolver} />
      )}
    </Box>
  )
}
