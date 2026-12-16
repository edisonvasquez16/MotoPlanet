import { Skeleton, Box, Card } from '@mui/material'
import GrillaAdaptable from './GrillaAdaptable'

export function EsqueletoTarjeta() {
  return (
    <Card>
      <Skeleton variant="rectangular" sx={{ width: '100%', aspectRatio: '1 / 1', height: 'auto' }} />
      <Box sx={{ p: { xs: 1.25, sm: 1.5 } }}>
        <Skeleton width="40%" />
        <Skeleton width="90%" />
        <Skeleton width="60%" />
      </Box>
    </Card>
  )
}

export function EsqueletoGrilla({ cantidad = 8, conPanel = false }) {
  return (
    <GrillaAdaptable conPanel={conPanel} role="status" aria-label="Cargando productos">
      {Array.from({ length: cantidad }, (_, i) => <EsqueletoTarjeta key={i} />)}
    </GrillaAdaptable>
  )
}

export function EsqueletoBloque({ lineas = 3 }) {
  return (
    <Box role="status" aria-label="Cargando">
      {Array.from({ length: lineas }, (_, i) => <Skeleton key={i} variant="rounded" height={72} sx={{ mb: 2 }} />)}
    </Box>
  )
}
