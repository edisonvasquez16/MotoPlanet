import { useEffect } from 'react'
import { Container, Typography, Paper } from '@mui/material'
import { useConsulta } from './useConsulta'
import ResumenConsulta from './ResumenConsulta'

export default function PaginaConsulta() {
  const { refrescar, cerrarPanel } = useConsulta()
  useEffect(() => { cerrarPanel(); refrescar() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 4 } }}>
      <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', md: '2.25rem' }, mb: 1 }}>Mi consulta</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Revisa tallas y cantidades y envíanos una sola consulta por WhatsApp.</Typography>
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}><ResumenConsulta /></Paper>
    </Container>
  )
}
