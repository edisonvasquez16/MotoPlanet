import { Box, Container, Typography, Stack } from '@mui/material'
import { useTienda } from '../modules/tienda/useTienda'
import logo from '../assets/MotoPlanetLogo.jpeg'
import { BloqueRedes } from '../modules/redes/redes'
import { alfa } from '../theme/tokens'

export default function Pie() {
  const { tienda } = useTienda()
  const nombre = tienda?.nombre ?? 'MotoPlanet Popayán'
  return (
    <Box component="footer" sx={{ bgcolor: 'secondary.main', color: 'common.white', mt: 8, pt: 5, pb: 3 }}>
      <Container maxWidth="xl">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 3, md: 4 }} sx={{ alignItems: { xs: 'flex-start', md: 'center' }, justifyContent: 'space-between' }}>
          <Box>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1 }}>
              <Box component="img" src={logo} alt="Logo de MotoPlanet Popayán" sx={{ width: 48, height: 48, borderRadius: 1, objectFit: 'cover', bgcolor: 'common.white' }} />
              <Typography variant="h6" component="h2">{nombre}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'grey.300' }}>{`Tu casa motera en ${tienda?.ciudad || 'Popayán'}.`}</Typography>
          </Box>
          <BloqueRedes />
        </Stack>
        <Typography variant="body2" sx={{ color: 'primary.light', mt: 4, borderTop: `1px solid ${alfa.blanco12}`, pt: 2 }}>
          © {new Date().getFullYear()} {nombre}
        </Typography>
      </Container>
    </Box>
  )
}
