import { Stack, Chip, Button } from '@mui/material'
import { formatearPrecio } from '../../shared/formato'

// Filtros activos removibles + "Limpiar todo"
export default function ChipsFiltros({ filtros, facetas, cambiar, limpiar, hayFiltros, mostrarQ, quitarQ }) {
  const nombreMarca = (slug) => facetas?.marcas?.find((m) => m.slug === slug)?.nombre ?? slug
  const chips = [
    ...(mostrarQ && filtros.q ? [{ clave: 'q', texto: `Búsqueda: ${filtros.q}`, quitar: quitarQ }] : []),
    ...filtros.marca.map((m) => ({ clave: `m-${m}`, texto: nombreMarca(m), quitar: () => cambiar({ marca: filtros.marca.filter((x) => x !== m) }) })),
    ...filtros.talla.map((t) => ({ clave: `t-${t}`, texto: `Talla ${t}`, quitar: () => cambiar({ talla: filtros.talla.filter((x) => x !== t) }) })),
    ...(filtros.disponible ? [{ clave: 'd', texto: filtros.disponible === 'true' ? 'Disponibles' : 'Agotados', quitar: () => cambiar({ disponible: '' }) }] : []),
    ...(filtros.precioMin != null ? [{ clave: 'pmin', texto: `Desde ${formatearPrecio(filtros.precioMin)}`, quitar: () => cambiar({ precioMin: null }) }] : []),
    ...(filtros.precioMax != null ? [{ clave: 'pmax', texto: `Hasta ${formatearPrecio(filtros.precioMax)}`, quitar: () => cambiar({ precioMax: null }) }] : []),
    ...(filtros.modeloMoto ? [{ clave: 'mm', texto: `Moto: ${filtros.modeloMoto}`, quitar: () => cambiar({ modeloMoto: '' }) }] : []),
    ...(filtros.modeloCasco ? [{ clave: 'mc', texto: `Casco: ${filtros.modeloCasco}`, quitar: () => cambiar({ modeloCasco: '' }) }] : []),
  ]
  if (!chips.length) return null
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mb: 2, alignItems: 'center' }} aria-label="Filtros activos" role="group">
      {chips.map((c) => <Chip key={c.clave} label={c.texto} onDelete={c.quitar} color="primary" variant="outlined" />)}
      {hayFiltros && <Button size="small" onClick={limpiar}>Limpiar todo</Button>}
    </Stack>
  )
}
