import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material'

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <Box role="status" sx={{ py: 6, textAlign: 'center' }}>
      <CircularProgress />
      <Typography sx={{ mt: 2 }} color="text.secondary">{texto}</Typography>
    </Box>
  )
}

export function Vacio({ texto = 'No hay resultados para mostrar.', children }) {
  return (
    <Box sx={{ py: 6, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      <Typography color="text.secondary">{texto}</Typography>
      {children}
    </Box>
  )
}

export function ErrorCarga({ error, onReintentar }) {
  return (
    <Alert
      severity="error"
      sx={{ my: 3 }}
      action={onReintentar && <Button color="inherit" size="small" onClick={onReintentar}>Reintentar</Button>}
    >
      {error?.message || 'No se pudo cargar la información.'}
    </Alert>
  )
}

// Resuelve los tres estados comunes; renderiza hijos solo cuando hay datos
export function Estado({ cargando, error, vacio, onReintentar, textoVacio, esqueleto, accionVacio, children }) {
  if (cargando) return esqueleto ?? <Cargando />
  if (error) return <ErrorCarga error={error} onReintentar={onReintentar} />
  if (vacio) return <Vacio texto={textoVacio}>{accionVacio}</Vacio>
  return children
}
