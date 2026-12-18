import { useParams, useNavigate } from 'react-router-dom'
import {
  Box, Paper, Typography, Grid, Table, TableHead, TableRow, TableCell, TableBody, Chip, Button, Stack,
} from '@mui/material'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { moduloPorRuta } from '../metadatosModulos'
import { detalleCierreCaja } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'

const COLOR_ESTADO_ARQUEO = { CUADRADO: 'success', SOBRANTE: 'info', FALTANTE: 'error' }
const COLOR_ESTADO_VENTA = { CONFIRMADA: 'success', ANULADA: 'error' }

export default function DetalleCierreCaja() {
  const { id } = useParams()
  const navegar = useNavigate()
  const modulo = moduloPorRuta('/admin/caja/historial')
  const { datos, cargando, error, recargar } = useDatos((s) => detalleCierreCaja(id, s), [id])
  const detalle = datos?.datos

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto ? `${modulo.texto} · Detalle` : 'Detalle'} descripcion={modulo?.descripcion} />
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!detalle} textoVacio="No se encontró el cierre de caja.">
        {detalle && (
          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Snapshot del cierre</Typography>
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Fondo inicial</Typography><Typography>{formatearPrecio(detalle.fondo_inicial)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Total ventas</Typography><Typography>{formatearPrecio(detalle.total_ventas_snapshot ?? 0)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Efectivo</Typography><Typography>{formatearPrecio(detalle.total_efectivo_snapshot ?? 0)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Transferencia</Typography><Typography>{formatearPrecio(detalle.total_transferencia_snapshot ?? 0)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Tarjeta</Typography><Typography>{formatearPrecio(detalle.total_tarjeta_snapshot ?? 0)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Addi/Esmiopción</Typography><Typography>{formatearPrecio(detalle.total_addi_snapshot ?? 0)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Ingresos</Typography><Typography>{formatearPrecio(detalle.total_ingresos_snapshot ?? 0)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Retiros</Typography><Typography>{formatearPrecio(detalle.total_retiros_snapshot ?? 0)}</Typography></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Typography variant="body2" color="text.secondary">Efectivo esperado</Typography><Typography>{formatearPrecio(detalle.efectivo_esperado_snapshot ?? 0)}</Typography></Grid>
              </Grid>
            </Paper>

            {detalle.arqueo && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Arqueo</Typography>
                  <Chip size="small" label={detalle.arqueo.estado} color={COLOR_ESTADO_ARQUEO[detalle.arqueo.estado]} />
                </Stack>
                <Typography variant="body2">Efectivo esperado: {formatearPrecio(detalle.arqueo.efectivo_esperado)}</Typography>
                <Typography variant="body2">Efectivo contado: {formatearPrecio(detalle.arqueo.efectivo_contado)}</Typography>
                <Typography variant="body2" sx={{ mb: 1.5 }}>Diferencia: {formatearPrecio(detalle.arqueo.diferencia)}</Typography>
                {detalle.arqueo.observaciones && <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Observaciones: {detalle.arqueo.observaciones}</Typography>}
                {!!detalle.arqueo.denominaciones?.length && (
                  <Table size="small">
                    <TableHead>
                      <TableRow><TableCell>Denominación</TableCell><TableCell align="right">Cantidad</TableCell><TableCell align="right">Subtotal</TableCell></TableRow>
                    </TableHead>
                    <TableBody>
                      {detalle.arqueo.denominaciones.map((d) => (
                        <TableRow key={d.id}>
                          <TableCell>{formatearPrecio(d.denominacion)}</TableCell>
                          <TableCell align="right">{d.cantidad}</TableCell>
                          <TableCell align="right">{formatearPrecio(d.subtotal)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Paper>
            )}

            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Movimientos</Typography>
              {detalle.movimientos.length ? (
                <Table size="small">
                  <TableHead>
                    <TableRow><TableCell>Fecha</TableCell><TableCell>Tipo</TableCell><TableCell>Categoría</TableCell><TableCell>Descripción</TableCell><TableCell align="right">Valor</TableCell></TableRow>
                  </TableHead>
                  <TableBody>
                    {detalle.movimientos.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell>{(m.creado_en ?? '').slice(0, 16).replace('T', ' ')}</TableCell>
                        <TableCell>{m.tipo}</TableCell>
                        <TableCell>{m.categoria}</TableCell>
                        <TableCell>{m.descripcion}</TableCell>
                        <TableCell align="right">{formatearPrecio(m.valor)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : <Typography variant="body2" color="text.secondary">Sin movimientos registrados.</Typography>}
            </Paper>

            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Ventas</Typography>
              {detalle.ventas.length ? (
                <Table size="small">
                  <TableHead>
                    <TableRow><TableCell>Comprobante</TableCell><TableCell>Fecha</TableCell><TableCell>Estado</TableCell><TableCell align="right">Total</TableCell></TableRow>
                  </TableHead>
                  <TableBody>
                    {detalle.ventas.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell>{v.numero_comprobante}</TableCell>
                        <TableCell>{(v.creado_en ?? '').slice(0, 16).replace('T', ' ')}</TableCell>
                        <TableCell><Chip size="small" label={v.estado} color={COLOR_ESTADO_VENTA[v.estado]} /></TableCell>
                        <TableCell align="right">{formatearPrecio(v.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : <Typography variant="body2" color="text.secondary">Sin ventas registradas.</Typography>}
            </Paper>

            <Button variant="outlined" onClick={() => navegar('/admin/caja/historial')}>Volver al historial</Button>
          </Stack>
        )}
      </Estado>
    </Box>
  )
}
