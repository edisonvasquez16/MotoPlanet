import { Box, Link as EnlaceMui, Stack, SvgIcon, Typography } from '@mui/material'
import InstagramIcon from '@mui/icons-material/Instagram'
import FacebookIcon from '@mui/icons-material/Facebook'
import { alfa, redesColor } from '../../theme/tokens'

// Icono de TikTok (no existe en @mui/icons-material): nota musical
function TikTokIcon(props) {
  return (
    <SvgIcon {...props}>
      <path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.3 7.3 0 0 0 4.2 1.3V7.3a4.3 4.3 0 0 1-3.1-1.5z" />
    </SvgIcon>
  )
}

const REDES_SOCIALES = [
  { id: 'instagram', nombre: 'Instagram', url: 'https://www.instagram.com/motoplanetpopayan', Icono: InstagramIcon, color: redesColor.instagram },
  { id: 'facebook', nombre: 'Facebook', url: 'https://www.facebook.com/100076122198573/', Icono: FacebookIcon, color: redesColor.facebook },
  { id: 'tiktok', nombre: 'TikTok', url: 'https://www.tiktok.com/@motoplanetpopayan', Icono: TikTokIcon, color: redesColor.tiktok },
]

export function BloqueRedes() {
  return (
    <Box id="redes" sx={{ scrollMarginTop: 96 }}>
      <Typography variant="h6" component="h2" gutterBottom>Síguenos en nuestras redes</Typography>
      <Stack direction="row" spacing={1.5}>
        {REDES_SOCIALES.map(({ id, nombre, url, Icono, color }) => (
          <EnlaceMui
            key={id} href={url} target="_blank" rel="noopener noreferrer"
            aria-label={`MotoPlanet en ${nombre} (se abre en una pestaña nueva)`}
            sx={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48,
              borderRadius: '50%', border: `1px solid ${alfa.blanco12}`, color: 'grey.300',
              transition: 'color .2s, background-color .2s, border-color .2s, transform .2s',
              '&:hover, &:focus-visible': { color, bgcolor: alfa.blanco08, borderColor: color },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.main', outlineOffset: 2 },
              '&:active': { transform: 'scale(.94)', bgcolor: alfa.blanco12 },
              '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:active': { transform: 'none' } },
            }}
          >
            <Icono aria-hidden="true" />
          </EnlaceMui>
        ))}
      </Stack>
    </Box>
  )
}

export default BloqueRedes
