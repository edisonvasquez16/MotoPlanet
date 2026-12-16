import { Box, Typography } from '@mui/material'

export default function SeccionFormulario({ titulo, children }) {
  return (
    <Box component="section" sx={{ mb: 2 }}>
      <Typography variant="overline" component="h3" color="primary" sx={{ display: 'block', borderBottom: 1, borderColor: 'divider', mb: 1 }}>{titulo}</Typography>
      {children}
    </Box>
  )
}
