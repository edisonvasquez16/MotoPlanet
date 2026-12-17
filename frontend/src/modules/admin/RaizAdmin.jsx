import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { ThemeProvider } from '@mui/material'
import { SesionProvider } from './SesionAdmin'
import { Cargando } from '../../shared/Estados'
import temaAdmin from '../../theme/temaAdmin'

// ThemeProvider anidado: sobreescribe el tema global solo dentro de /admin
// (login + layout + páginas). No se agrega CssBaseline adicional, ya está en App.jsx.
export default function RaizAdmin() {
  return (
    <ThemeProvider theme={temaAdmin}>
      <SesionProvider>
        <Suspense fallback={<Cargando />}><Outlet /></Suspense>
      </SesionProvider>
    </ThemeProvider>
  )
}
