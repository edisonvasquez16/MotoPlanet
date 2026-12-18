import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Table, TableHead, TableRow, TableCell, TableBody, Paper, TableContainer, TextField, MenuItem,
  Stack, IconButton, Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert,
} from '@mui/material'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import DeleteIcon from '@mui/icons-material/Delete'
import AddIcon from '@mui/icons-material/Add'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { useSesion } from '../useSesion'
import { moduloPorRuta } from '../metadatosModulos'
import { listarBorradoresVenta, eliminarBorradorVenta, listarRecurso } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'

// Listado de borradores de venta en vivo guardados (snapshot JSON editable): permite continuar
// un formulario interrumpido o descartarlo. No representa ventas reales ni afecta inventario/caja.
export default function VentasPendientes() {
  const navegar = useNavigate()
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const { avisar } = useAviso()

  const [sedeId, setSedeId] = useState('')
  const [borradorAEliminar, setBorradorAEliminar] = useState(null)
  const [eliminando, setEliminando] = useState(false)
  const [error, setError] = useState('')

  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []

  const { datos, cargando, error: errorLista, recargar } = useDatos(
    (s) => listarBorradoresVenta(esAdmin ? (sedeId || undefined) : undefined, s),
    [sedeId],
  )
  const filas = datos?.datos ?? []
  const modulo = moduloPorRuta('/admin/ventas/pendientes')

  const eliminar = async () => {
    setEliminando(true)
    setError('')
    try {
      await eliminarBorradorVenta(borradorAEliminar.id)
      avisar('Borrador eliminado')
      setBorradorAEliminar(null)
      recargar()
    } catch (err) {
      setError(err.message)
    } finally {
      setEliminando(false)
    }
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion}>
        <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {esAdmin && (
            <TextField select label="Sede" size="small" sx={{ minWidth: 180 }} value={sedeId} onChange={(e) => setSedeId(e.target.value)}
              slotProps={{ select: { displayEmpty: true } }}>
              <MenuItem value="">Todas</MenuItem>
              {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
            </TextField>
          )}
          <Button variant="contained" color="accent" startIcon={<AddIcon />} onClick={() => navegar('/admin/ventas/nueva')}>Nueva venta</Button>
        </Stack>
      </EncabezadoModulo>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Estado cargando={cargando} error={errorLista} onReintentar={recargar} vacio={!filas.length} textoVacio="No hay borradores de venta guardados.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Cliente</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Sede</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Canal</TableCell>
                <TableCell align="right" sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Productos</TableCell>
                <TableCell align="right" sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Total</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Creado</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Actualizado</TableCell>
                <TableCell align="right" sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.id} hover>
                  <TableCell>{f.cliente ?? 'Cliente ocasional'}</TableCell>
                  <TableCell>{f.sede_nombre ?? '—'}</TableCell>
                  <TableCell>{f.canal ?? '—'}</TableCell>
                  <TableCell align="right">{f.cantidad_items ?? 0}</TableCell>
                  <TableCell align="right">{formatearPrecio(f.total ?? 0)}</TableCell>
                  <TableCell>{f.creado_en ? new Date(f.creado_en).toLocaleString('es-CO') : '—'}</TableCell>
                  <TableCell>{f.actualizado_en ? new Date(f.actualizado_en).toLocaleString('es-CO') : '—'}</TableCell>
                  <TableCell align="right">
                    <IconButton size="small" aria-label="Continuar" onClick={() => navegar(`/admin/ventas/nueva?borradorId=${f.id}`)}>
                      <PlayArrowIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" aria-label="Eliminar" onClick={() => setBorradorAEliminar(f)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Estado>

      <Dialog open={!!borradorAEliminar} onClose={() => setBorradorAEliminar(null)} fullWidth maxWidth="xs">
        <DialogTitle>Eliminar borrador</DialogTitle>
        <DialogContent>
          <Alert severity="warning">
            Esta acción elimina el borrador guardado de forma permanente. No afecta ventas, inventario ni caja.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBorradorAEliminar(null)}>Cancelar</Button>
          <Button variant="contained" color="error" disabled={eliminando} onClick={eliminar}>
            {eliminando ? 'Eliminando…' : 'Eliminar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
