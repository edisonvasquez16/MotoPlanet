import { Box } from '@mui/material'

// Grilla de productos. Ancho completo: media queries de viewport (2/3/4/5 col).
// Con panel lateral (Catálogo escritorio): container queries según el ancho real disponible.
const COLUMNAS_GRILLA = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: { xs: 1.5, sm: 2 },
  // Ancho completo: breakpoints de viewport exactos del requerimiento (2 <768 · 3 768–1023 · 4 1024–1439 · 5 ≥1440)
  '@media (min-width: 768px)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  '@media (min-width: 1024px)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
  '@media (min-width: 1440px)': { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
}

// Catálogo con panel lateral: umbrales algo menores para aprovechar el espacio sin tarjetas estrechas (≥ ~200px)
const COLUMNAS_CON_PANEL = {
  '@media (min-width: 768px)': {}, '@media (min-width: 1024px)': {}, '@media (min-width: 1440px)': {},
  '@container grilla (min-width: 640px)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  '@container grilla (min-width: 880px)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
  '@container grilla (min-width: 1100px)': { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
}

export default function GrillaAdaptable({ conPanel = false, children, ...props }) {
  return (
    <Box sx={{ containerType: 'inline-size', containerName: 'grilla', width: '100%' }}>
      <Box sx={{ ...COLUMNAS_GRILLA, ...(conPanel ? COLUMNAS_CON_PANEL : {}) }} {...props}>{children}</Box>
    </Box>
  )
}
