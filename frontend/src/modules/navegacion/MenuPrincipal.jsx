import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import {
  AppBar, Toolbar, Box, Button, IconButton, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Container, Typography, Stack, Divider, Tooltip,
} from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import CloseIcon from '@mui/icons-material/Close'
import HomeIcon from '@mui/icons-material/Home'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import logo from '../../assets/MotoPlanetLogo.jpeg'
import { useNavegacion } from './useNavegacion'
import SubmenuCategoria from './SubmenuCategoria'
import ItemDrawerCategoria from './ItemDrawerCategoria'
import BuscadorCabecera from './BuscadorCabecera'
import BotonWhatsApp from '../whatsapp/BotonWhatsApp'
import { mensajeGeneral } from '../whatsapp/whatsapp'
import useFormularioWhatsApp from '../whatsapp/useFormularioWhatsApp'
import FormularioContacto from '../whatsapp/FormularioContacto'
import IndicadorConsulta from '../consulta/IndicadorConsulta'
import { alfa } from '../../theme/tokens'

const estiloEnlace = {
  color: 'common.white', borderRadius: 0, px: { md: 1, lg: 1.5 }, minHeight: 48, position: 'relative', whiteSpace: 'nowrap',
  '&:hover': { bgcolor: alfa.blanco08 },
  '&.active': { color: 'common.white', '&::after': { content: '""', position: 'absolute', left: 12, right: 12, bottom: 0, height: 3, bgcolor: 'accent.main', borderRadius: '3px 3px 0 0' } },
}

export default function MenuPrincipal() {
  const [abierto, setAbierto] = useState(false)
  const cerrar = () => setAbierto(false)
  const { secciones } = useNavegacion()
  const { dialogoAbierto, cerrarDialogo, solicitar, confirmarDesdeFormulario, habilitado } = useFormularioWhatsApp()
  const escribirWhatsApp = () => solicitar(() => mensajeGeneral())

  return (
    <AppBar position="sticky" color="secondary" component="header" elevation={0} sx={{ boxShadow: `0 2px 8px ${alfa.sombraHeader}` }}>
      {/* Barra móvil; en escritorio la fila de secciones incluye su propio logo */}
      <Container maxWidth="xl" sx={{ display: { md: 'none' } }}>
        <Toolbar disableGutters sx={{ gap: { xs: 1, md: 3 }, flexWrap: { xs: 'wrap', md: 'nowrap' }, py: 1 }}>
          <IconButton
            color="inherit" aria-label="Abrir menú de secciones" aria-expanded={abierto} aria-controls="menu-movil"
            sx={{ display: { md: 'none' }, width: 48, height: 48 }} onClick={() => setAbierto(true)}
          >
            <MenuIcon />
          </IconButton>
          <Link to="/" aria-label="MotoPlanet Popayán, ir al inicio" style={{ display: 'flex', alignItems: 'center', flexShrink: 0, marginRight: 'auto' }} className="enlace-logo">
            <Box component="img" src={logo} alt="MotoPlanet Popayán" sx={{ height: { xs: 48, md: 56 }, width: { xs: 48, md: 56 }, borderRadius: 1, objectFit: 'cover', bgcolor: 'common.white', boxShadow: `0 0 0 2px ${alfa.blanco90}` }} />
          </Link>
          <Box sx={{ display: { xs: 'block', md: 'none' }, order: 3, flexBasis: '100%', pb: 0.5 }}>
            <BuscadorCabecera />
          </Box>
          <Box sx={{ display: { xs: 'block', md: 'none' } }}>
            <BotonWhatsApp mensaje={mensajeGeneral()} texto="WhatsApp" size="small" />
          </Box>
          <IndicadorConsulta />
          <Tooltip title="Escríbenos por WhatsApp">
            <IconButton onClick={escribirWhatsApp} disabled={!habilitado} color="inherit" aria-label="Escribir por WhatsApp" sx={{ width: 48, height: 48 }}>
              <WhatsAppIcon />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </Container>
      <Box sx={{ display: { xs: 'none', md: 'block' }, py: 0.5 }}>
        <Container maxWidth="xl">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { md: 1, lg: 2 } }}>
          <Box component={Link} to="/" aria-label="MotoPlanet Popayán, ir al inicio" sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, color: 'common.white', textDecoration: 'none', borderRadius: 1, '&:focus-visible': { outline: '3px solid', outlineColor: 'common.white', outlineOffset: 2 } }}>
            <Box component="img" src={logo} alt="MotoPlanet Popayán" sx={{ height: 52, width: 52, borderRadius: 1, objectFit: 'cover', bgcolor: 'common.white', boxShadow: `0 0 0 2px ${alfa.blanco90}` }} />
            <Box sx={{ display: { md: 'none', lg: 'block' }, lineHeight: 1.1 }} aria-hidden="true">
              <Typography component="span" sx={{ display: 'block', fontWeight: 800, fontSize: '1.0625rem', letterSpacing: '.02em' }}>MotoPlanet</Typography>
              <Typography component="span" sx={{ display: 'block', fontSize: '0.875rem', color: 'accent.main', fontWeight: 600 }}>Popayán</Typography>
            </Box>
          </Box>
          <Box component="nav" aria-label="Secciones" sx={{ display: 'flex', flex: 1, minWidth: 0 }}>
            {secciones.map((s) => (s.subcategorias?.length
              ? <SubmenuCategoria key={s.slug} seccion={s} estiloEnlace={estiloEnlace} />
              : (
                <Button key={s.slug} component={NavLink} to={`/${s.slug}`} sx={{ ...estiloEnlace, ...(s.slug === 'descuentos' && { color: 'accent.main' }) }}>
                  {s.nombre}
                </Button>
              )))}
          </Box>
          <Box sx={{ ml: 'auto', flexShrink: 0, width: { md: 200, lg: 280, xl: 340 }, py: 0.5 }}>
            <BuscadorCabecera compacto />
          </Box>
          <Stack direction="row" sx={{ flexShrink: 0 }}>
            <IndicadorConsulta />
            <Tooltip title="Escríbenos por WhatsApp">
              <IconButton onClick={escribirWhatsApp} disabled={!habilitado} color="inherit" aria-label="Escribir por WhatsApp" sx={{ width: 48, height: 48 }}>
                <WhatsAppIcon />
              </IconButton>
            </Tooltip>
          </Stack>
          </Box>
        </Container>
      </Box>
      <Drawer anchor="left" open={abierto} onClose={cerrar} slotProps={{ paper: { id: 'menu-movil', sx: { width: 300, maxWidth: '85vw' } } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, pl: 2 }}>
          <Typography variant="h6" component="span">Menú</Typography>
          <IconButton aria-label="Cerrar menú" onClick={cerrar} sx={{ width: 48, height: 48 }}><CloseIcon /></IconButton>
        </Box>
        <Divider />
        <List component="nav" aria-label="Secciones">
          <ListItemButton component={NavLink} to="/" end onClick={cerrar} sx={{ minHeight: 48, '&.active': { bgcolor: 'action.selected', borderLeft: '4px solid', borderColor: 'primary.main' } }}>
            <ListItemIcon sx={{ minWidth: 40 }}><HomeIcon /></ListItemIcon>
            <ListItemText primary="Inicio" />
          </ListItemButton>
          {secciones.map((s) => <ItemDrawerCategoria key={s.slug} seccion={s} alNavegar={cerrar} />)}
        </List>
      </Drawer>
      <FormularioContacto abierto={dialogoAbierto} onCerrar={cerrarDialogo} onConfirmar={confirmarDesdeFormulario} origen="menu_principal" />
    </AppBar>
  )
}
