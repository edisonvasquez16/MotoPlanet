import { Outlet, ScrollRestoration } from 'react-router-dom'
import { Box } from '@mui/material'
import MenuPrincipal from '../modules/navegacion/MenuPrincipal'
import { TiendaProvider } from '../modules/tienda/TiendaContext'
import { ConsultaProvider } from '../modules/consulta/ConsultaContext'
import PanelConsulta from '../modules/consulta/PanelConsulta'
import { NavegacionProvider } from '../modules/navegacion/NavegacionContext'
import Pie from './Pie'

export default function Layout() {
  return (
    <TiendaProvider>
      <ConsultaProvider>
      <NavegacionProvider>
      <a href="#contenido" className="saltar-contenido">Saltar al contenido</a>
      <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <MenuPrincipal />
        <Box component="main" id="contenido" tabIndex={-1} sx={{ flexGrow: 1, outline: 'none', minWidth: 0 }}><Outlet /></Box>
        <Pie />
      </Box>
      <PanelConsulta />
      <ScrollRestoration />
      </NavegacionProvider>
      </ConsultaProvider>
    </TiendaProvider>
  )
}
