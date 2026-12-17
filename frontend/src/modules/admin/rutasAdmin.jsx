import { Cargando } from '../../shared/Estados'
import RaizAdmin from './RaizAdmin'
import SoloAdministrador from './SoloAdministrador'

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
          pagina('productos', 'AdminProductos'),
          pagina('categorias', 'AdminCategorias'),
          pagina('subcategorias', 'AdminSubcategorias'),
          pagina('marcas', 'AdminMarcas'),
          pagina('colores', 'AdminColores'),
          pagina('guias-tallas', 'AdminGuiasTallas'),
          pagina('motos-modelos', 'AdminMotosModelos'),
          pagina('cascos-modelos', 'AdminCascosModelos'),
          pagina('promociones', 'AdminPromociones'),
          pagina('eventos', 'AdminEventos'),
          { path: 'hero-slides', lazy: async () => ({ Component: (await import('./AdminHeroSlides')).default }) },
          {
            Component: SoloAdministrador,
            children: [
              pagina('tienda', 'AdminTienda'), pagina('sedes', 'AdminSedes'), pagina('usuarios', 'AdminUsuarios'),
              { path: 'inventario', lazy: async () => ({ Component: (await import('./AdminInventario')).default }) },
              { path: 'contactos', lazy: async () => ({ Component: (await import('./AdminContactos')).default }) },
            ],
          },
        ],
      },
    ],
  },
]
