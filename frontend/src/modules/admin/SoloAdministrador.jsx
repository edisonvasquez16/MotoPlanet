import { Navigate, Outlet } from 'react-router-dom'
import { useSesion } from './useSesion'

// Las secciones de tienda y usuarios solo las ve el rol administrador
export default function SoloAdministrador() {
  const { usuario } = useSesion()
  return usuario?.rol === 'administrador' ? <Outlet /> : <Navigate to="/admin/productos" replace />
}
