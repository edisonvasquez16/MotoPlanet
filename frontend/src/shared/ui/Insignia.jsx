import { Box } from '@mui/material'

const ESTILOS = {
  descuento: { bgcolor: 'accent.main', color: 'accent.contrastText' },
  nuevo: { bgcolor: 'warning.main', color: 'warning.contrastText' },
  agotado: { bgcolor: 'secondary.main', color: 'secondary.contrastText' },
  consultar: { bgcolor: 'background.paper', color: 'text.primary', border: '1px solid', borderColor: 'divider' },
}

// Etiqueta compacta sobre la imagen o junto al precio
export default function Insignia({ tipo = 'consultar', compacta = false, children }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block', px: compacta ? 0.75 : 1, py: compacta ? 0.125 : 0.25, borderRadius: 1, fontSize: compacta ? '0.75rem' : '0.875rem', fontWeight: 700, lineHeight: 1.5,
        whiteSpace: 'nowrap', ...ESTILOS[tipo],
      }}
    >
      {children}
    </Box>
  )
}
