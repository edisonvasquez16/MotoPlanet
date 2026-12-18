import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Paper, Table, TableHead, TableRow, TableCell, TableBody, TableContainer, TextField,
  MenuItem, Stack, Chip, IconButton, TablePagination,
} from '@mui/material'
import VisibilityIcon from '@mui/icons-material/Visibility'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useSesion } from '../useSesion'
import { moduloPorRuta } from '../metadatosModulos'
import { historialCaja, listarRecurso } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'

const ESTADOS_ARQUEO = ['CUADRADO', 'SOBRANTE', 'FALTANTE']
const COLOR_ESTADO = { CUADRADO: 'success', SOBRANTE: 'info', FALTANTE: 'error' }

export default function HistorialCaja() {
  const navegar = useNavigate()
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const modulo = moduloPorRuta('/admin/caja/historial')

  const [filtros, setFiltros] = useState({ sedeId: '', desde: '', hasta: '', estado: '' })
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(20)

  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []

  const consulta = {
    sedeId: esAdmin ? (filtros.sedeId || undefined) : undefined,
    desde: filtros.desde || undefined,
    hasta: filtros.hasta || undefined,
    estado: filtros.estado || undefined,
    pagina: pagina + 1,
    limite: porPagina,
  }
  const { datos, cargando, error, recargar } = useDatos(
    (s) => historialCaja(consulta, s),
    [filtros.sedeId, filtros.desde, filtros.hasta, filtros.estado, pagina, porPagina],
  )
  const filas = datos?.datos ?? []
  const total = datos?.meta?.total ?? filas.length

  const cambiarFiltro = (campo, valor) => { setFiltros((f) => ({ ...f, [campo]: valor })); setPagina(0) }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
        {esAdmin && (
          <TextField select label="Sede" size="small" sx={{ minWidth: 200 }} value={filtros.sedeId} onChange={(e) => cambiarFiltro('sedeId', e.target.value)}>
            <MenuItem value="">Todas</MenuItem>
            {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
          </TextField>
        )}
        <TextField label="Desde" type="date" size="small" value={filtros.desde} onChange={(e) => cambiarFiltro('desde', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 160 }} />
        <TextField label="Hasta" type="date" size="small" value={filtros.hasta} onChange={(e) => cambiarFiltro('hasta', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 160 }} />
        <TextField select label="Estado del arqueo" size="small" sx={{ minWidth: 180 }} value={filtros.estado} onChange={(e) => cambiarFiltro('estado', e.target.value)}>
          <MenuItem value="">Todos</MenuItem>
          {ESTADOS_ARQUEO.map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
        </TextField>
      </Stack>

      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!filas.length} textoVacio="Sin cierres de caja registrados.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Cerrada en</TableCell>
                <TableCell>Fondo inicial</TableCell>
                <TableCell align="right">Efectivo esperado</TableCell>
                <TableCell>Resultado del arqueo</TableCell>
                <TableCell align="right">Diferencia</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.id} hover>
                  <TableCell>{(f.cerrada_en ?? '').slice(0, 16).replace('T', ' ')}</TableCell>
                  <TableCell>{formatearPrecio(f.fondo_inicial)}</TableCell>
                  <TableCell align="right">{formatearPrecio(f.efectivo_esperado_snapshot ?? 0)}</TableCell>
                  <TableCell>
                    {f.arqueo_estado ? <Chip size="small" label={f.arqueo_estado} color={COLOR_ESTADO[f.arqueo_estado]} /> : '—'}
                  </TableCell>
                  <TableCell align="right">{f.arqueo_diferencia != null ? formatearPrecio(f.arqueo_diferencia) : '—'}</TableCell>
                  <TableCell align="right">
                    <IconButton size="small" aria-label="Ver detalle" onClick={() => navegar(`/admin/caja/historial/${f.id}`)}>
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div" count={total} page={pagina} rowsPerPage={porPagina}
            rowsPerPageOptions={[10, 20, 50, 100]} labelRowsPerPage="Filas por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            onPageChange={(_, p) => setPagina(p)} onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0) }}
          />
        </TableContainer>
      </Estado>
    </Box>
  )
}
