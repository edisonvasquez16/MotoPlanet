import { Navigate, Outlet } from 'react-router-dom'
import { useSesion } from './useSesion'

// Ventas y dashboard comercial los ven tanto administrador como vendedor
export default function SoloAdminOVendedor() {
  const { usuario } = useSesion()
  return usuario?.rol === 'administrador' || usuario?.rol === 'vendedor'
    ? <Outlet />
    : <Navigate to="/admin/productos" replace />
}
