import { useParams, useNavigate } from 'react-router-dom'
import { Box, Button, Paper, Typography, Table, TableHead, TableRow, TableCell, TableBody, Divider, Stack } from '@mui/material'
import PrintIcon from '@mui/icons-material/Print'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import { obtenerComprobanteVenta } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'
import logoMotoPlanet from '../../../assets/MotoPlanetLogo.jpeg'

// Vista imprimible del comprobante interno de una venta. Usa window.print() sin dependencias
// nuevas; los estilos @media print ocultan los botones de acción al imprimir.
export default function ComprobanteVenta() {
  const { id } = useParams()
  const navegar = useNavigate()
  const { datos, cargando, error, recargar } = useDatos((s) => obtenerComprobanteVenta(id, s), [id])
  const c = datos?.datos
  const tieneIva = (c?.items ?? []).some((it) => it.ivaValor > 0) || Number(c?.totalIva) > 0

  return (
    <Box sx={{ maxWidth: 680, mx: 'auto' }}>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} className="mp-no-imprimir">
        <Button startIcon={<ArrowBackIcon />} onClick={() => navegar('/admin/ventas')}>Volver</Button>
        <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()}>Imprimir</Button>
      </Stack>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!c} textoVacio="Comprobante no encontrado.">
        {c && (
          <Paper variant="outlined" sx={{ p: 3 }} id="comprobante-imprimible">
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 1.5 }}>
              <Box
                component="img"
                src={logoMotoPlanet}
                alt="MotoPlanet"
                sx={{ width: 68, height: 68, objectFit: 'contain', flexShrink: 0 }}
              />
              <Stack spacing={0.2} sx={{ textAlign: 'right' }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{c.tienda?.nombre}</Typography>
                {c.tienda?.razonSocial && <Typography variant="caption">{c.tienda.razonSocial}</Typography>}
                {c.tienda?.nit && <Typography variant="caption">NIT: {c.tienda.nit}</Typography>}
                {c.tienda?.direccion && <Typography variant="caption">{c.tienda.direccion}</Typography>}
                <Typography variant="caption">Sede: {c.sede?.nombre}{c.sede?.direccion ? ` · ${c.sede.direccion}` : ''}</Typography>
              </Stack>
            </Box>

            <Typography align="center" variant="subtitle2" sx={{ fontWeight: 700, bgcolor: 'warning.light', color: 'warning.contrastText', p: 1, borderRadius: 1, mb: 2 }}>
              COMPROBANTE INTERNO DE VENTA — NO ES FACTURA ELECTRÓNICA NI DOCUMENTO FISCAL
            </Typography>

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
                  {tieneIva && (
                    <>
                      <TableCell align="right" sx={{ px: 0.5 }}>Base</TableCell>
                      <TableCell align="right" sx={{ px: 0.5 }}>% IVA</TableCell>
                      <TableCell align="right" sx={{ px: 0.5 }}>IVA</TableCell>
                    </>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {(c.items ?? []).map((it, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      {it.productoNombre}
                      {(it.colorNombre || it.talla) && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {[it.colorNombre, it.talla].filter(Boolean).join(' · ')}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">{it.cantidad}</TableCell>
                    <TableCell align="right">{formatearPrecio(it.precioUnitario)}</TableCell>
                    <TableCell align="right">{formatearPrecio(it.descuentoUnitario)}</TableCell>
                    <TableCell align="right">{formatearPrecio(it.cantidad * (it.precioUnitario - it.descuentoUnitario))}</TableCell>
                    {tieneIva && (
                      <>
                        <TableCell align="right" sx={{ px: 0.5 }}>{formatearPrecio(it.baseGravable)}</TableCell>
                        <TableCell align="right" sx={{ px: 0.5 }}>{it.ivaPorcentaje}%</TableCell>
                        <TableCell align="right" sx={{ px: 0.5 }}>{formatearPrecio(it.ivaValor)}</TableCell>
                      </>
                    )}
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
            {tieneIva && (
              <>
                <Typography align="right" variant="body2">Subtotal / base gravable: {formatearPrecio(c.subtotalBase)}</Typography>
                <Typography align="right" variant="body2">Total IVA: {formatearPrecio(c.totalIva)}</Typography>
              </>
            )}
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
