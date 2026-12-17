import { Box, Stack, Typography } from '@mui/material'

export default function EncabezadoModulo({ icono: Icono, titulo, descripcion, children }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2, mb: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
        {Icono && (
          <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: 'primary.contrastText', flexShrink: 0 }}>
            <Icono />
          </Box>
        )}
        <Box>
          <Typography variant="h6" component="h1">{titulo}</Typography>
          {descripcion && <Typography variant="body2" color="text.secondary">{descripcion}</Typography>}
        </Box>
      </Stack>
      {children && <Box>{children}</Box>}
    </Stack>
  )
}
