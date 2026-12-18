// Fuente única de iconos, títulos y descripciones de los módulos del panel (menú, encabezados y dashboard)
import InventoryIcon from '@mui/icons-material/Inventory2'
import CategoryIcon from '@mui/icons-material/Category'
import AccountTreeIcon from '@mui/icons-material/AccountTree'
import SportsMotorsportsIcon from '@mui/icons-material/SportsMotorsports'
import LocalOfferIcon from '@mui/icons-material/LocalOffer'
import EventIcon from '@mui/icons-material/Event'
import ViewCarouselIcon from '@mui/icons-material/ViewCarousel'
import StorefrontIcon from '@mui/icons-material/Storefront'
import PlaceIcon from '@mui/icons-material/Place'
import GroupIcon from '@mui/icons-material/Group'
import PaletteIcon from '@mui/icons-material/Palette'
import StraightenIcon from '@mui/icons-material/Straighten'
import WarehouseIcon from '@mui/icons-material/Warehouse'
import ContactPhoneIcon from '@mui/icons-material/ContactPhone'
import TrendingUpIcon from '@mui/icons-material/TrendingUp'
import PointOfSaleIcon from '@mui/icons-material/PointOfSale'
import PendingActionsIcon from '@mui/icons-material/PendingActions'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import InsightsIcon from '@mui/icons-material/Insights'
import SavingsIcon from '@mui/icons-material/Savings'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import ListAltIcon from '@mui/icons-material/ListAlt'
import FactCheckIcon from '@mui/icons-material/FactCheck'
import LockIcon from '@mui/icons-material/Lock'
import HistoryIcon from '@mui/icons-material/History'
import StorageIcon from '@mui/icons-material/Storage'

export const MODULOS = [
  { a: '/admin/productos', texto: 'Productos', grupo: 'Catálogo', icono: InventoryIcon, rolesPermitidos: ['administrador', 'vendedor'], descripcion: 'Productos, precios, tallas e imágenes que se muestran en la vitrina.' },
  { a: '/admin/categorias', texto: 'Categorías', grupo: 'Catálogo', icono: CategoryIcon, soloAdmin: true, descripcion: 'Secciones principales del menú público.' },
  { a: '/admin/subcategorias', texto: 'Subcategorías', grupo: 'Catálogo', icono: AccountTreeIcon, soloAdmin: true, descripcion: 'Divisiones dentro de las categorías que las admiten.' },
  { a: '/admin/marcas', texto: 'Marcas', grupo: 'Catálogo', icono: SportsMotorsportsIcon, soloAdmin: true, descripcion: 'Marcas de cascos, chaquetas y accesorios, con logo y descripción.' },
  { a: '/admin/colores', texto: 'Colores', grupo: 'Catálogo', icono: PaletteIcon, soloAdmin: true, descripcion: 'Catálogo reutilizable de colores para las variantes de producto.' },
  { a: '/admin/guias-tallas', texto: 'Guías de tallas', grupo: 'Catálogo', icono: StraightenIcon, soloAdmin: true, descripcion: 'Tablas de equivalencia de tallas por marca y tipo de producto.' },
  { a: '/admin/promociones', texto: 'Promociones', grupo: 'Contenido', icono: LocalOfferIcon, soloAdmin: true, descripcion: 'Ofertas vigentes y sus productos.' },
  { a: '/admin/eventos', texto: 'Eventos', grupo: 'Contenido', icono: EventIcon, soloAdmin: true, descripcion: 'Rodadas y eventos locales en Popayán.' },
  { a: '/admin/hero-slides', texto: 'Hero Slider', grupo: 'Contenido', icono: ViewCarouselIcon, soloAdmin: true, descripcion: 'Banners de la portada del sitio.' },
  { a: '/admin/ventas/nueva', texto: 'Registrar venta', grupo: 'Comercial', icono: PointOfSaleIcon, rolesPermitidos: ['administrador', 'vendedor'], descripcion: 'Registro de una venta en vivo (POS interno).' },
  { a: '/admin/ventas/pendientes', texto: 'Ventas pendientes', grupo: 'Comercial', icono: PendingActionsIcon, rolesPermitidos: ['administrador', 'vendedor'], descripcion: 'Borradores de venta guardados en curso, para continuar o descartar.' },
  { a: '/admin/caja', texto: 'Caja', grupo: 'Comercial', icono: SavingsIcon, rolesPermitidos: ['administrador', 'vendedor'], exacto: true, descripcion: 'Apertura, movimientos, arqueo y cierre de la caja de la sede.' },
  { a: '/admin/caja/abrir', texto: 'Abrir caja', grupo: 'Comercial', icono: LockOpenIcon, rolesPermitidos: ['administrador', 'vendedor'], ocultarEnMenu: true, descripcion: 'Registra el fondo inicial para empezar a operar.' },
  { a: '/admin/caja/movimientos', texto: 'Movimientos de caja', grupo: 'Comercial', icono: ListAltIcon, rolesPermitidos: ['administrador', 'vendedor'], ocultarEnMenu: true, descripcion: 'Ingresos y retiros manuales de la sesión de caja actual.' },
  { a: '/admin/caja/ventas', texto: 'Ventas de la caja', grupo: 'Comercial', icono: ReceiptLongIcon, rolesPermitidos: ['administrador', 'vendedor'], ocultarEnMenu: true, descripcion: 'Ventas asociadas a la sesión de caja actual.' },
  { a: '/admin/caja/arqueo', texto: 'Arqueo de caja', grupo: 'Comercial', icono: FactCheckIcon, rolesPermitidos: ['administrador', 'vendedor'], ocultarEnMenu: true, descripcion: 'Conteo del efectivo físico y comparación contra el efectivo esperado.' },
  { a: '/admin/caja/cerrar', texto: 'Cerrar caja', grupo: 'Comercial', icono: LockIcon, rolesPermitidos: ['administrador', 'vendedor'], ocultarEnMenu: true, descripcion: 'Resumen final de la sesión antes de cerrarla.' },
  { a: '/admin/caja/historial', texto: 'Historial de cierres', grupo: 'Comercial', icono: HistoryIcon, rolesPermitidos: ['administrador', 'vendedor'], ocultarEnMenu: true, descripcion: 'Cierres de caja anteriores, con su arqueo, movimientos y ventas.' },
  { a: '/admin/ventas', texto: 'Histórico', grupo: 'Comercial', icono: ReceiptLongIcon, rolesPermitidos: ['administrador', 'vendedor'], exacto: true, descripcion: 'Listado de ventas registradas, con filtros y comprobante.' },
  { a: '/admin/dashboard-comercial', texto: 'Dashboard comercial', grupo: 'Comercial', icono: InsightsIcon, rolesPermitidos: ['administrador', 'vendedor'], descripcion: 'Resumen de ventas por sede, vendedor, canal y medio de pago.' },
  { a: '/admin/inventario', texto: 'Inventario', grupo: 'Comercial', icono: WarehouseIcon, rolesPermitidos: ['administrador', 'vendedor'], descripcion: 'Existencias por sede y registro de movimientos.' },
  { a: '/admin/contactos', texto: 'Cotizaciones ', grupo: 'Comercial', icono: ContactPhoneIcon, rolesPermitidos: ['administrador', 'vendedor'], descripcion: 'Consultas recibidas por WhatsApp y su seguimiento.' },
  { a: '/admin/ventas/rentabilidad', texto: 'Rentabilidad de ventas', grupo: 'Comercial', icono: TrendingUpIcon, soloAdmin: true, descripcion: 'Utilidad y margen de las ventas registradas, con costo histórico.' },
  { a: '/admin/tienda', texto: 'Tienda', grupo: 'Tienda', icono: StorefrontIcon, soloAdmin: true, descripcion: 'WhatsApp, horarios y datos de contacto.' },
  { a: '/admin/sedes', texto: 'Sedes', grupo: 'Tienda', icono: PlaceIcon, soloAdmin: true, descripcion: 'Direcciones de las sedes y su enlace de Google Maps.' },
  { a: '/admin/usuarios', texto: 'Usuarios', grupo: 'Tienda', icono: GroupIcon, soloAdmin: true, descripcion: 'Personas con acceso al panel y sus roles.' },
  { a: '/admin/bd', texto: 'Base de datos', grupo: 'BD', icono: StorageIcon, soloAdmin: true, descripcion: 'Copias de seguridad y eliminación total de datos.' },
]

export const modulosPorRol = (rol) => MODULOS.filter((m) => (m.rolesPermitidos ? m.rolesPermitidos.includes(rol) : (!m.soloAdmin || rol === 'administrador')))
export const moduloPorRuta = (ruta) => {
  const exacto = MODULOS.find((m) => ruta === m.a)
  if (exacto) return exacto
  // Entre los que matchean por prefijo, se queda con el de ruta más específica (más larga),
  // para que una subruta como /admin/caja/abrir no sea capturada por el módulo padre /admin/caja.
  const candidatos = MODULOS.filter((m) => ruta.startsWith(`${m.a}/`))
  return candidatos.sort((a, b) => b.a.length - a.a.length)[0]
}
export const agruparModulos = (modulos) => modulos.reduce((acc, m) => {
  const g = acc.find((x) => x.grupo === m.grupo)
  if (g) g.items.push(m); else acc.push({ grupo: m.grupo, items: [m] })
  return acc
}, [])
