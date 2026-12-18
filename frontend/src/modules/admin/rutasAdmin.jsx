import { Cargando } from '../../shared/Estados'
import RaizAdmin from './RaizAdmin'
import SoloAdministrador from './SoloAdministrador'
import SoloAdminOVendedor from './SoloAdminOVendedor'

const pagina = (ruta, nombre) => ({
  path: ruta,
  lazy: async () => ({ Component: (await import('./PaginasAdmin'))[nombre] }),
})

export const rutasAdmin = [
  {
    path: '/admin',
    Component: RaizAdmin,
    HydrateFallback: Cargando,
    children: [
      { path: 'login', lazy: async () => ({ Component: (await import('./PaginaLogin')).default }) },
      {
        lazy: async () => ({ Component: (await import('./LayoutAdmin')).default }),
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./PaginaInicioAdmin')).default }) },
          {
            Component: SoloAdminOVendedor,
            children: [
              pagina('productos', 'AdminProductos'),
              { path: 'inventario', lazy: async () => ({ Component: (await import('./AdminInventario')).default }) },
              { path: 'contactos', lazy: async () => ({ Component: (await import('./AdminContactos')).default }) },
              { path: 'ventas/nueva', lazy: async () => ({ Component: (await import('./ventas/NuevaVenta')).default }) },
              { path: 'ventas/pendientes', lazy: async () => ({ Component: (await import('./ventas/VentasPendientes')).default }) },
              { path: 'ventas', lazy: async () => ({ Component: (await import('./ventas/AdminVentas')).default }) },
              { path: 'ventas/:id/comprobante', lazy: async () => ({ Component: (await import('./ventas/ComprobanteVenta')).default }) },
              { path: 'dashboard-comercial', lazy: async () => ({ Component: (await import('./DashboardComercial')).default }) },
              { path: 'caja', lazy: async () => ({ Component: (await import('./caja/EstadoCaja')).default }) },
              { path: 'caja/abrir', lazy: async () => ({ Component: (await import('./caja/AbrirCaja')).default }) },
              { path: 'caja/movimientos', lazy: async () => ({ Component: (await import('./caja/MovimientosCaja')).default }) },
              { path: 'caja/ventas', lazy: async () => ({ Component: (await import('./caja/VentasCaja')).default }) },
              { path: 'caja/arqueo', lazy: async () => ({ Component: (await import('./caja/ArqueoCaja')).default }) },
              { path: 'caja/cerrar', lazy: async () => ({ Component: (await import('./caja/CerrarCaja')).default }) },
              { path: 'caja/historial', lazy: async () => ({ Component: (await import('./caja/HistorialCaja')).default }) },
              { path: 'caja/historial/:id', lazy: async () => ({ Component: (await import('./caja/DetalleCierreCaja')).default }) },
            ],
          },
          {
            Component: SoloAdministrador,
            children: [
              pagina('categorias', 'AdminCategorias'),
              pagina('subcategorias', 'AdminSubcategorias'),
              pagina('marcas', 'AdminMarcas'),
              pagina('colores', 'AdminColores'),
              pagina('guias-tallas', 'AdminGuiasTallas'),
              pagina('promociones', 'AdminPromociones'),
              pagina('eventos', 'AdminEventos'),
              { path: 'hero-slides', lazy: async () => ({ Component: (await import('./AdminHeroSlides')).default }) },
              pagina('tienda', 'AdminTienda'), pagina('sedes', 'AdminSedes'), pagina('usuarios', 'AdminUsuarios'),
              { path: 'ventas/rentabilidad', lazy: async () => ({ Component: (await import('./AdminRentabilidadVentas')).default }) },
              { path: 'bd', lazy: async () => ({ Component: (await import('./AdminBaseDatos')).default }) },
            ],
          },
        ],
      },
    ],
  },
]

