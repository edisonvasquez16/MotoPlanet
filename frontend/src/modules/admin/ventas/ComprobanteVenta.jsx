import { useParams, useNavigate } from 'react-router-dom'
import { Box, Button, Paper, Typography, Table, TableHead, TableRow, TableCell, TableBody, Divider, Stack } from '@mui/material'
import PrintIcon from '@mui/icons-material/Print'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import { obtenerComprobanteVenta } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'

// Vista imprimible del comprobante interno de una venta. Usa window.print() sin dependencias
// nuevas; los estilos @media print ocultan los botones de acción al imprimir.
export default function ComprobanteVenta() {
  const { id } = useParams()
  const navegar = useNavigate()
  const { datos, cargando, error, recargar } = useDatos((s) => obtenerComprobanteVenta(id, s), [id])
  const c = datos?.datos

  return (
    <Box sx={{ maxWidth: 680, mx: 'auto' }}>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} className="mp-no-imprimir">
        <Button startIcon={<ArrowBackIcon />} onClick={() => navegar('/admin/ventas')}>Volver</Button>
        <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()}>Imprimir</Button>
      </Stack>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!c} textoVacio="Comprobante no encontrado.">
        {c && (
          <Paper variant="outlined" sx={{ p: 3 }} id="comprobante-imprimible">
            <Typography align="center" variant="subtitle2" sx={{ fontWeight: 700, bgcolor: 'warning.light', color: 'warning.contrastText', p: 1, borderRadius: 1, mb: 2 }}>
              COMPROBANTE INTERNO DE VENTA — NO ES FACTURA ELECTRÓNICA NI DOCUMENTO FISCAL
            </Typography>

            <Typography align="center" variant="h6">{c.tienda?.nombre}</Typography>
            {c.tienda?.razonSocial && <Typography align="center" variant="body2">{c.tienda.razonSocial}</Typography>}
            {c.tienda?.nit && <Typography align="center" variant="body2">NIT: {c.tienda.nit}</Typography>}
            {c.tienda?.direccion && <Typography align="center" variant="body2">{c.tienda.direccion}</Typography>}
            <Typography align="center" variant="body2" sx={{ mb: 2 }}>Sede: {c.sede?.nombre}{c.sede?.direccion ? ` · ${c.sede.direccion}` : ''}</Typography>

            <Divider sx={{ my: 1.5 }} />

            <Stack direction="row" sx={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <Typography variant="body2">Comprobante: <strong>{c.numeroComprobante}</strong></Typography>
              <Typography variant="body2">Fecha: {(c.fecha ?? '').slice(0, 19).replace('T', ' ')}</Typography>
            </Stack>
            <Typography variant="body2">Vendedor: {c.vendedor?.nombre ?? '—'}</Typography>
            {c.atendidoPor?.nombre && (
              <Typography variant="body2">Atendido por: {c.atendidoPor.nombre}</Typography>
            )}
            <Typography variant="body2">Cliente: {c.cliente?.nombre ?? 'Cliente ocasional'}{c.cliente?.telefono ? ` · ${c.cliente.telefono}` : ''}</Typography>
            <Typography variant="body2">Estado: {c.estado}</Typography>

            <Divider sx={{ my: 1.5 }} />

            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Producto</TableCell>
                  <TableCell align="right">Cant.</TableCell>
                  <TableCell align="right">Precio</TableCell>
                  <TableCell align="right">Desc.</TableCell>
                  <TableCell align="right">Subtotal</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(c.items ?? []).map((it, i) => (
                  <TableRow key={i}>
                    <TableCell>{it.productoNombre}</TableCell>
                    <TableCell align="right">{it.cantidad}</TableCell>
                    <TableCell align="right">{formatearPrecio(it.precioUnitario)}</TableCell>
                    <TableCell align="right">{formatearPrecio(it.descuentoUnitario)}</TableCell>
                    <TableCell align="right">{formatearPrecio(it.cantidad * (it.precioUnitario - it.descuentoUnitario))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <Divider sx={{ my: 1.5 }} />

            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Pagos</Typography>
            {(c.pagos ?? []).map((p, i) => (
              <Stack key={i} direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2">{p.medioPago}{p.referencia ? ` — Ref: ${p.referencia}` : ''}</Typography>
                <Typography variant="body2">{formatearPrecio(p.valor)}</Typography>
              </Stack>
            ))}

            <Divider sx={{ my: 1.5 }} />
            <Typography align="right" variant="h6">Total: {formatearPrecio(c.total)}</Typography>
          </Paper>
        )}
      </Estado>
      <style>{`
        @media print {
          .mp-no-imprimir { display: none !important; }
          body * { visibility: hidden; }
          #comprobante-imprimible, #comprobante-imprimible * { visibility: visible; }
          #comprobante-imprimible { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>
    </Box>
  )
}
