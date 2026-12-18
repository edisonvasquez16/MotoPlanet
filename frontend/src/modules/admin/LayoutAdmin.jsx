import { useState } from 'react'
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom'
import {
  Box, Drawer, AppBar, Toolbar, Typography, Button, IconButton, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader,
  Tooltip, Divider, Chip, useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import MenuIcon from '@mui/icons-material/Menu'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DashboardIcon from '@mui/icons-material/Dashboard'
import LogoutIcon from '@mui/icons-material/Logout'
import StorefrontIcon from '@mui/icons-material/Storefront'
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive'
import { useSesion } from './useSesion'
import { Cargando } from '../../shared/Estados'
import { modulosPorRol, agruparModulos } from './metadatosModulos'
import { AvisoProvider } from './ui/AvisoAdmin'
import SelectorSedeVendedor from './SelectorSedeVendedor'
import useCotizacionesNuevas from './useCotizacionesNuevas'
import logo from '../../assets/MotoPlanetLogo.jpeg'

const ANCHO = 256
const ANCHO_CONTRAIDO = 72
const CLAVE_MENU = 'mp_admin_menu_contraido'

function MarcaLogo({ compacto }) {
  return (
    <Box sx={{ p: 1, display: 'flex', justifyContent: 'center' }}>
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 2, p: 0.5, display: 'flex', width: compacto ? 40 : '100%', transition: 'width .2s' }}>
        <Box component="img" src={logo} alt="MotoPlanet Popayán" sx={{ width: '100%', height: compacto ? 34 : 56, objectFit: 'contain' }} />
      </Box>
    </Box>
  )
}

function ItemMenu({ a, icono: Icono, texto, compacto, exacto, onNavegar, conAviso }) {
  // El ícono del módulo ya no lleva ningún indicador superpuesto; el aviso se
  // muestra como un elemento aparte, al lado del texto (solo cuando hay texto).
  // En modo compacto no hay texto junto al cual mostrarlo, así que se omite.
  const item = (
    <ListItemButton
      component={NavLink} to={a} end={exacto} onClick={onNavegar} aria-label={compacto ? texto : undefined}
      sx={{
        mx: 1, mb: 0.5, borderRadius: 2, minHeight: { xs: 44, md: 38 }, color: 'secondary.contrastText', transition: 'background-color .15s, color .15s',
        justifyContent: compacto ? 'center' : 'flex-start',
        '&:hover': { bgcolor: 'secondary.light' },
        '&.active': { bgcolor: 'accent.main', color: 'accent.contrastText', '&:hover': { bgcolor: 'accent.dark' } },
      }}
    >
      <ListItemIcon sx={{ color: 'inherit', minWidth: compacto ? 0 : 40 }}><Icono /></ListItemIcon>
      {!compacto && <ListItemText primary={texto} slotProps={{ primary: { sx: { fontWeight: 600 } } }} />}
      {!compacto && conAviso && (
        <Box
          sx={{
            ml: 0.75, width: 16, height: 16, borderRadius: '50%', bgcolor: 'error.main',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}
        >
          <NotificationsActiveIcon sx={{ fontSize: 10, color: '#fff' }} />
        </Box>
      )}
    </ListItemButton>
  )
  return compacto ? <Tooltip title={texto} placement="right">{item}</Tooltip> : item
}

function Menu({ usuario, compacto, onNavegar, onAlternar, mostrarAlternar }) {
  const grupos = agruparModulos(modulosPorRol(usuario.rol).filter((m) => !m.ocultarEnMenu))
  // Sin WebSocket/push en el proyecto: se consulta periódicamente si hay cotizaciones sin atender.
  const cotizacionesNuevas = useCotizacionesNuevas()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: 'secondary.main', color: 'secondary.contrastText' }}>
      <MarcaLogo compacto={compacto} />
      <Box component="nav" aria-label="Administración" sx={{ flexGrow: 1, overflowY: 'auto' }}>
        <List disablePadding>
          <ItemMenu a="/admin" icono={DashboardIcon} texto="Inicio" exacto compacto={compacto} onNavegar={onNavegar} />
          {grupos.map((g) => (
            <li key={g.grupo}>
              {compacto ? <Divider sx={{ my: 1, borderColor: 'secondary.light' }} /> : (
                <ListSubheader disableSticky sx={{ bgcolor: 'transparent', color: 'primary.light', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.875rem', lineHeight: '36px', mt: 1 }}>{g.grupo}</ListSubheader>
              )}
              <List disablePadding>
                {g.items.map((m) => (
                  <ItemMenu key={m.a} {...m} compacto={compacto} onNavegar={onNavegar} conAviso={m.a === '/admin/contactos' && cotizacionesNuevas > 0} />
                ))}
              </List>
            </li>
          ))}
        </List>
      </Box>
      {mostrarAlternar && (
        <Box sx={{ p: 1, display: 'flex', justifyContent: compacto ? 'center' : 'flex-end' }}>
          <Tooltip title={compacto ? 'Expandir menú' : 'Contraer menú'}>
            <IconButton onClick={onAlternar} aria-label={compacto ? 'Expandir menú' : 'Contraer menú'} sx={{ color: 'inherit' }}>
              {compacto ? <ChevronRightIcon /> : <ChevronLeftIcon />}
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </Box>
  )
}

export default function LayoutAdmin() {
  const { usuario, cargando, cerrar } = useSesion()
  const tema = useTheme()
  const esEscritorio = useMediaQuery(tema.breakpoints.up('md'))
  const [movilAbierto, setMovilAbierto] = useState(false)
  const [contraido, setContraido] = useState(() => localStorage.getItem(CLAVE_MENU) === '1')
  const { pathname } = useLocation()

  if (cargando) return <Cargando />
  if (!usuario) return <Navigate to="/admin/login" replace />
  if (usuario.rol === 'vendedor' && !usuario.sedeActivaId) return <SelectorSedeVendedor />

  const alternar = () => setContraido((c) => { localStorage.setItem(CLAVE_MENU, c ? '0' : '1'); return !c })
  const ancho = contraido ? ANCHO_CONTRAIDO : ANCHO

  return (
    <AvisoProvider>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
        {esEscritorio ? (
          <Drawer variant="permanent" open sx={{ width: ancho, flexShrink: 0, transition: 'width .2s', '& .MuiDrawer-paper': { width: ancho, boxSizing: 'border-box', border: 0, transition: 'width .2s', overflowX: 'hidden' } }}>
            <Menu usuario={usuario} compacto={contraido} onAlternar={alternar} mostrarAlternar />
          </Drawer>
        ) : (
          <Drawer variant="temporary" open={movilAbierto} onClose={() => setMovilAbierto(false)} ModalProps={{ keepMounted: true }} sx={{ '& .MuiDrawer-paper': { width: ANCHO, border: 0 } }}>
            <Menu usuario={usuario} onNavegar={() => setMovilAbierto(false)} />
          </Drawer>
        )}
        <Box sx={{ ml: { md: `${ancho}px` }, transition: 'margin-left .2s' }}>
          <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
            <Toolbar sx={{ gap: 1, minHeight: { xs: 48, sm: 52 }, height: { xs: 48, sm: 52 } }}>
              {!esEscritorio && <IconButton edge="start" aria-label="Abrir menú" onClick={() => setMovilAbierto(true)}><MenuIcon /></IconButton>}
              <Box sx={{ flexGrow: 1 }} />
              <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }}>{usuario.nombre}</Typography>
              <Chip size="small" label={usuario.rol} color="primary" variant="outlined" sx={{ display: { xs: 'none', sm: 'inline-flex' } }} />
              {usuario.sedeActivaNombre && (
                <Chip size="small" label={`Sede: ${usuario.sedeActivaNombre}`} color="accent" sx={{ display: { xs: 'none', sm: 'inline-flex' } }} />
              )}
              <Button color="inherit" href="/" startIcon={<StorefrontIcon />} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Tienda</Button>
              <Tooltip title="Salir"><IconButton aria-label="Salir" onClick={cerrar}><LogoutIcon /></IconButton></Tooltip>
            </Toolbar>
          </AppBar>
          <Box component="main" id="contenido" sx={{ p: { xs: 1.5, md: 2 }, animation: 'mp-entrada .2s ease-out' }} key={pathname}>
            <Outlet />
          </Box>
        </Box>
      </Box>
    </AvisoProvider>
  )
}
