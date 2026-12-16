import { Typography, Stack } from '@mui/material'
import { formatearPrecio } from '../../shared/formato'
import Insignia from '../../shared/ui/Insignia'
import { porcentajeDescuento } from '../../shared/producto'

export default function PrecioProducto({ producto, grande = false, conInsignia = false, compacto = false }) {
  const actual = grande ? 'h4' : 'h6'
  // En tarjetas el precio escala con el ancho para no desbordar a 320px
  const tamano = compacto ? { fontSize: { xs: '1rem', sm: '1.125rem' }, lineHeight: 1.3 } : {}
  if (producto.precio == null) {
    return <Typography color="text.secondary" sx={{ fontWeight: 600 }} variant={grande ? 'h6' : 'body1'}>Consultar precio</Typography>
  }
  // Precio anterior solo con datos completos y descuento real (> 0%)
  const pct = porcentajeDescuento(producto)
  if (pct > 0) {
    return (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', flexWrap: 'wrap', columnGap: 1, rowGap: 0 }}>
        <Typography variant={actual} component="span" color="primary" sx={{ fontWeight: 800, ...tamano }}>{formatearPrecio(producto.precioConDescuento)}</Typography>
        <Typography variant={grande ? 'body1' : 'body2'} component="span" color="text.secondary" sx={{ textDecoration: 'line-through', ...(compacto && { fontSize: '0.8125rem' }) }}>
          {formatearPrecio(producto.precio)}
        </Typography>
        {conInsignia && pct > 0 && <Insignia tipo="descuento">-{pct}%</Insignia>}
      </Stack>
    )
  }
  return <Typography variant={actual} component="span" sx={{ fontWeight: 800, display: 'block', ...tamano }}>{formatearPrecio(producto.precio)}</Typography>
}
