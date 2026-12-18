import { useState } from 'react'
import { Box, Table, TableHead, TableRow, TableCell, TableBody, Paper, TableContainer, TextField, MenuItem, Stack, TablePagination } from '@mui/material'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import EncabezadoModulo from './ui/EncabezadoModulo'
import { moduloPorRuta } from './metadatosModulos'
import { listarRecurso, rentabilidadVentas } from './servicioAdmin'
import { formatearPrecio } from '../../shared/formato'

export default function AdminRentabilidadVentas() {
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [sedeId, setSedeId] = useState('')
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(10)
  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []
  const { datos, cargando, error, recargar } = useDatos(
    (s) => rentabilidadVentas({ desde: desde || undefined, hasta: hasta || undefined, sedeId: sedeId || undefined }, s),
    [desde, hasta, sedeId],
  )
  const modulo = moduloPorRuta('/admin/ventas/rentabilidad')
  const porProducto = datos?.datos?.porProducto ?? []
  const totales = datos?.datos?.totales
  const paginaValida = Math.min(pagina, Math.max(0, Math.ceil(porProducto.length / porPagina) - 1))
  const porProductoPagina = porProducto.slice(paginaValida * porPagina, paginaValida * porPagina + porPagina)
  const cambiarDesde = (v) => { setDesde(v); setPagina(0) }
  const cambiarHasta = (v) => { setHasta(v); setPagina(0) }
  const cambiarSede = (v) => { setSedeId(v); setPagina(0) }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
        <TextField label="Desde" type="date" size="small" value={desde} onChange={(e) => cambiarDesde(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 180 }} />
        <TextField label="Hasta" type="date" size="small" value={hasta} onChange={(e) => cambiarHasta(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 180 }} />
        <TextField select label="Sede" size="small" sx={{ minWidth: 220 }} value={sedeId} onChange={(e) => cambiarSede(e.target.value)}>
          <MenuItem value="">Todas</MenuItem>
          {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
        </TextField>
      </Stack>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!porProducto.length} textoVacio="Sin ventas registradas en el periodo seleccionado.">
        <>
          {totales && (
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Stack direction="row" spacing={4} sx={{ flexWrap: 'wrap' }}>
                <Box><strong>Utilidad total:</strong> {formatearPrecio(totales.utilidadTotal)}</Box>
                <Box><strong>Margen promedio:</strong> {totales.margenPromedio != null ? `${totales.margenPromedio}%` : '—'}</Box>
                <Box><strong>Unidades vendidas:</strong> {totales.cantidadVendida}</Box>
                <Box><strong>Ingresos totales:</strong> {formatearPrecio(totales.ingresos)}</Box>
                <Box><strong>Costos totales:</strong> {formatearPrecio(totales.costos)}</Box>
              </Stack>
            </Paper>
          )}
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Producto</TableCell>
                  <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }} align="right">Unidades</TableCell>
                  <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }} align="right">Ingresos</TableCell>
                  <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }} align="right">Costos</TableCell>
                  <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }} align="right">Utilidad</TableCell>
                  <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }} align="right">Margen</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {porProductoPagina.map((f) => (
                  <TableRow key={f.productoId} hover>
                    <TableCell>
                      {f.productoNombre}
                      {f.itemsSinCosto > 0 && <Box component="span" sx={{ color: 'text.secondary', fontSize: 12 }}> (costo no registrado en {f.itemsSinCosto} ítem{f.itemsSinCosto > 1 ? 's' : ''})</Box>}
                    </TableCell>
                    <TableCell align="right">{f.cantidadVendida}</TableCell>
                    <TableCell align="right">{formatearPrecio(f.ingresos)}</TableCell>
                    <TableCell align="right">{formatearPrecio(f.costos)}</TableCell>
                    <TableCell align="right">{formatearPrecio(f.utilidadTotal)}</TableCell>
                    <TableCell align="right">{f.margenPromedio != null ? `${f.margenPromedio}%` : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              component="div" count={porProducto.length} page={paginaValida} rowsPerPage={porPagina}
              rowsPerPageOptions={[10, 25, 50, 100]} labelRowsPerPage="Filas por página"
              labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
              onPageChange={(_, p) => setPagina(p)} onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0) }}
            />
          </TableContainer>
        </>
      </Estado>
    </Box>
  )
}
