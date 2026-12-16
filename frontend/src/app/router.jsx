import { createBrowserRouter, Navigate } from 'react-router-dom'
import Layout from './Layout'
import PaginaHome from '../modules/home/PaginaHome'
import PaginaCatalogo from '../modules/catalogo/PaginaCatalogo'
import PaginaProducto from '../modules/catalogo/PaginaProducto'
import PaginaConsulta from '../modules/consulta/PaginaConsulta'
import { Cargando } from '../shared/Estados'
import { rutasAdmin } from '../modules/admin/rutasAdmin'

// `admin`, `producto`, `buscar` y `consulta` son rutas fijas: se declaran antes de la dinámica `/:seccion`
const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    HydrateFallback: Cargando,
    children: [
      { index: true, element: <PaginaHome /> },
      { path: 'producto/:slug', element: <PaginaProducto /> },
      { path: 'buscar', element: <PaginaCatalogo /> },
      { path: 'consulta', element: <PaginaConsulta /> },
      { path: ':seccion', element: <PaginaCatalogo /> },
      { path: ':seccion/:subcategoria', element: <PaginaCatalogo /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  ...rutasAdmin,
])

export default router
