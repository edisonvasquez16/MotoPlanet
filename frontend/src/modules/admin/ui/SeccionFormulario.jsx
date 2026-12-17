import { Box, Typography } from '@mui/material'

export default function SeccionFormulario({ titulo, children }) {
  return (
    <Box component="section" sx={{ mb: 1.5 }}>
      <Typography variant="overline" component="h3" color="primary" sx={{ display: 'block', borderBottom: 1, borderColor: 'divider', mb: 0.75 }}>{titulo}</Typography>
      {children}
    </Box>
  )
}
