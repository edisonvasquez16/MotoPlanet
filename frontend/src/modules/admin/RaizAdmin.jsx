import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { SesionProvider } from './SesionAdmin'
import { Cargando } from '../../shared/Estados'

export default function RaizAdmin() {
  return (
    <SesionProvider>
      <Suspense fallback={<Cargando />}><Outlet /></Suspense>
    </SesionProvider>
  )
}
