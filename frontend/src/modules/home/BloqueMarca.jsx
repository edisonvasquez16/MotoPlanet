import { Box, Container, Grid, Stack, Typography, Button, Skeleton } from '@mui/material'
import FlagIcon from '@mui/icons-material/Flag'
import ExploreIcon from '@mui/icons-material/Explore'
import GroupsIcon from '@mui/icons-material/Groups'
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler'
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser'
import FavoriteIcon from '@mui/icons-material/Favorite'
import RouteIcon from '@mui/icons-material/Route'
import { useTienda } from '../tienda/useTienda'
import logo from '../../assets/MotoPlanetLogo.jpeg'
import hero from '../../assets/hero.png'
import { alfa } from '../../theme/tokens'

const MISION = '«Brindar a los motociclistas de Popayán y el Cauca equipamiento, protección y asesoría de confianza, promoviendo una cultura motera donde la seguridad, la cercanía y el compañerismo sean protagonistas de cada recorrido».'
const VISION = '«Ser el referente de la cultura motera en el suroccidente colombiano, convirtiéndonos en un punto de encuentro para una comunidad que comparte el espíritu aventurero, promueve la conducción segura y encuentra en MotoPlanet mucho más que una tienda: un lugar al que siempre quiera regresar».'

const ESENCIA = [
  { concepto: 'Identidad', frase: 'Más que una tienda, somos parte de tu camino.', icono: TwoWheelerIcon },
  { concepto: 'Comunidad', frase: 'La pasión nos conecta.', icono: GroupsIcon },
  { concepto: 'Confianza', frase: 'Tu seguridad es parte de nuestra ruta.', icono: VerifiedUserIcon },
  { concepto: 'Cercanía', frase: 'Un lugar al que siempre quieras regresar.', icono: FavoriteIcon },
  { concepto: 'Espíritu motero', frase: 'Cada kilómetro tiene una historia.', icono: RouteIcon },
]

const panelSx = { height: '100%', p: { xs: 2.5, md: 3 }, borderRadius: 2, bgcolor: alfa.blanco06, border: `1px solid ${alfa.blanco12}` }

const Tarjeta = ({ icono: Icono, etiqueta, titulo, texto }) => (
  <Box sx={{ ...panelSx, transition: 'border-color .2s, transform .2s', '&:hover': { borderColor: 'accent.main', transform: 'translateY(-2px)' }, '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&:hover': { transform: 'none' } } }}>
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
      <Icono sx={{ color: 'accent.main' }} aria-hidden="true" />
      <Box>
        <Typography variant="overline" component="p" sx={{ color: 'accent.main', fontWeight: 800, letterSpacing: '.12em', lineHeight: 1.2 }}>{etiqueta}</Typography>
        <Typography variant="h5" component="h3" sx={{ fontWeight: 800 }}>{titulo}</Typography>
      </Box>
    </Stack>
    <Typography sx={{ color: 'grey.100', fontSize: '1rem', lineHeight: 1.6 }}>{texto}</Typography>
  </Box>
)

// Sección de marca: quiénes somos, misión y visión
export default function BloqueMarca() {
  const { cargando, error } = useTienda()
  if (error) return null

  return (
    <Box
      component="section" aria-labelledby="titulo-marca"
      sx={{ position: 'relative', overflow: 'hidden', bgcolor: 'secondary.main', color: 'common.white', py: { xs: 5, md: 8 }, mt: { xs: 2, md: 4 }, mb: -8 }}
    >
      <Box component="img" src={hero} alt="" aria-hidden="true" loading="lazy" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.2 }} />
      <Box sx={{ position: 'absolute', inset: 0, background: `linear-gradient(120deg, ${alfa.marino96} 35%, ${alfa.marino72})` }} />
      <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, bgcolor: 'accent.main' }} />
      <Container maxWidth={false} sx={{ position: 'relative', maxWidth: 1600, px: { xs: 2, sm: 3, lg: 4 } }}>
        <Grid container spacing={{ xs: 3, md: 5 }} sx={{ alignItems: 'stretch' }}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2 }}>
              <Box component="img" src={logo} alt="Logo de MotoPlanet Popayán" sx={{ width: { xs: 64, md: 80 }, height: { xs: 64, md: 80 }, borderRadius: 2, objectFit: 'cover', flexShrink: 0, bgcolor: 'common.white', boxShadow: `0 0 0 3px ${alfa.blanco90}` }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="overline" component="p" sx={{ color: 'accent.main', fontWeight: 800, letterSpacing: '.12em' }}>Quiénes somos</Typography>
                <Typography id="titulo-marca" variant="h3" component="h2" sx={{ fontWeight: 800, fontSize: { xs: '1.75rem', md: '2.5rem' }, lineHeight: 1.1, overflowWrap: 'anywhere' }}>
                  {cargando ? <Skeleton width={260} sx={{ bgcolor: alfa.blanco12 }} /> : 'MotoPlanet'}
                </Typography>
              </Box>
            </Stack>
            <Typography variant="h5" component="p" sx={{ fontWeight: 700, color: 'accent.main', mb: 2 }}>Más que una tienda, somos parte de tu camino.</Typography>
            <Typography sx={{ color: 'grey.100', fontSize: { xs: '1rem', md: '1.125rem' }, lineHeight: 1.7, maxWidth: 720 }}>
              Nacimos de la pasión por las dos ruedas y del espíritu que nos une en cada recorrido. Somos un espacio donde encuentras el equipo que necesitas, la confianza que buscas y una comunidad que entiende lo que significa ser motociclista.
            </Typography>
            <Typography sx={{ color: 'grey.100', fontSize: { xs: '1rem', md: '1.125rem' }, lineHeight: 1.7, maxWidth: 720, mt: 2 }}>
              Desde Popayán para el Cauca, queremos acompañarte en cada aventura, porque sabemos que cada destino tiene una historia y cada kilómetro merece vivirse al máximo.
            </Typography>
            <Typography sx={{ fontWeight: 800, mt: 2.5, fontSize: { xs: '1.0625rem', md: '1.25rem' } }}>Tu camino es nuestra pasión. ¡Bienvenido a MotoPlanet!</Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', justifyContent: 'center', borderLeft: 4, borderLeftColor: 'accent.main' }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1 }}>
                <GroupsIcon sx={{ color: 'accent.main' }} aria-hidden="true" />
                <Typography variant="overline" component="p" sx={{ color: 'accent.main', fontWeight: 800, letterSpacing: '.12em' }}>Nuestra comunidad</Typography>
              </Stack>
              <Typography variant="h5" component="h3" sx={{ fontWeight: 800, mb: 1.5 }}>La pasión nos conecta</Typography>
              <Typography sx={{ color: 'grey.100', lineHeight: 1.6 }}>
                Cada rodada nos une y cada historia nos inspira. Nuestra comunidad sigue creciendo, y queremos que hagas parte de ella. Síguenos en nuestras redes sociales, comparte tus experiencias y mantente conectado con todo lo que mueve al mundo MotoPlanet.
              </Typography>
              <Button href="#redes" variant="outlined" color="inherit" sx={{ minHeight: 44, mt: 2, alignSelf: 'flex-start' }}>Ver nuestras redes</Button>
            </Box>
          </Grid>
        </Grid>
        <Grid container spacing={2.5} sx={{ mt: { xs: 3, md: 5 } }}>
          <Grid size={{ xs: 12, md: 6 }}><Tarjeta icono={FlagIcon} etiqueta="Misión" titulo="Nuestro propósito" texto={MISION} /></Grid>
          <Grid size={{ xs: 12, md: 6 }}><Tarjeta icono={ExploreIcon} etiqueta="Visión" titulo="Hacia dónde vamos" texto={VISION} /></Grid>
        </Grid>
        <Typography variant="h5" component="h3" sx={{ fontWeight: 800, mt: { xs: 4, md: 6 }, mb: 2 }}>La esencia de la marca</Typography>
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' } }}>
          {ESENCIA.map(({ concepto, frase, icono: Icono }) => (
            <Box component="li" key={concepto} sx={{ p: 2, borderRadius: 2, bgcolor: alfa.blanco06, border: `1px solid ${alfa.blanco12}`, minWidth: 0 }}>
              <Icono sx={{ color: 'accent.main', mb: 0.5 }} aria-hidden="true" />
              <Typography variant="overline" component="p" sx={{ color: 'accent.main', fontWeight: 800, letterSpacing: '.1em', lineHeight: 1.4 }}>{concepto}</Typography>
              <Typography sx={{ fontWeight: 600, lineHeight: 1.4 }}>{frase}</Typography>
            </Box>
          ))}
        </Box>
        <Typography variant="h5" component="p" sx={{ fontWeight: 800, textAlign: 'center', mt: { xs: 4, md: 6 }, color: 'accent.main' }}>Más que una tienda, una pasión que nos une.</Typography>
      </Container>
    </Box>
  )
}
