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
import TwoWheelerIcon from '@mui/icons-material/TwoWheeler'
import SportsMotorsportsOutlinedIcon from '@mui/icons-material/SportsMotorsportsOutlined'
import WarehouseIcon from '@mui/icons-material/Warehouse'
import ContactPhoneIcon from '@mui/icons-material/ContactPhone'

export const MODULOS = [
  { a: '/admin/productos', texto: 'Productos', grupo: 'Catálogo', icono: InventoryIcon, descripcion: 'Productos, precios, tallas e imágenes que se muestran en la vitrina.' },
  { a: '/admin/categorias', texto: 'Categorías', grupo: 'Catálogo', icono: CategoryIcon, descripcion: 'Secciones principales del menú público.' },
  { a: '/admin/subcategorias', texto: 'Subcategorías', grupo: 'Catálogo', icono: AccountTreeIcon, descripcion: 'Divisiones dentro de las categorías que las admiten.' },
  { a: '/admin/marcas', texto: 'Marcas', grupo: 'Catálogo', icono: SportsMotorsportsIcon, descripcion: 'Marcas de cascos, chaquetas y accesorios, con logo y descripción.' },
  { a: '/admin/colores', texto: 'Colores', grupo: 'Catálogo', icono: PaletteIcon, descripcion: 'Catálogo reutilizable de colores para las variantes de producto.' },
  { a: '/admin/guias-tallas', texto: 'Guías de tallas', grupo: 'Catálogo', icono: StraightenIcon, descripcion: 'Tablas de equivalencia de tallas por marca y tipo de producto.' },
  { a: '/admin/motos-modelos', texto: 'Modelos de moto', grupo: 'Catálogo', icono: TwoWheelerIcon, descripcion: 'Modelos de motocicleta para compatibilidad de accesorios.' },
  { a: '/admin/cascos-modelos', texto: 'Modelos de casco', grupo: 'Catálogo', icono: SportsMotorsportsOutlinedIcon, descripcion: 'Modelos de casco para compatibilidad de accesorios.' },
  { a: '/admin/promociones', texto: 'Promociones', grupo: 'Contenido', icono: LocalOfferIcon, descripcion: 'Ofertas vigentes y sus productos.' },
  { a: '/admin/eventos', texto: 'Eventos', grupo: 'Contenido', icono: EventIcon, descripcion: 'Rodadas y eventos locales en Popayán.' },
  { a: '/admin/hero-slides', texto: 'Hero Slider', grupo: 'Contenido', icono: ViewCarouselIcon, descripcion: 'Banners de la portada del sitio.' },
  { a: '/admin/inventario', texto: 'Inventario', grupo: 'Comercial', icono: WarehouseIcon, soloAdmin: true, descripcion: 'Existencias por sede y registro de movimientos.' },
  { a: '/admin/contactos', texto: 'Contactos', grupo: 'Comercial', icono: ContactPhoneIcon, soloAdmin: true, descripcion: 'Consultas recibidas por WhatsApp y su seguimiento.' },
  { a: '/admin/tienda', texto: 'Tienda', grupo: 'Tienda', icono: StorefrontIcon, soloAdmin: true, descripcion: 'WhatsApp, horarios y datos de contacto.' },
  { a: '/admin/sedes', texto: 'Sedes', grupo: 'Tienda', icono: PlaceIcon, soloAdmin: true, descripcion: 'Direcciones de las sedes y su enlace de Google Maps.' },
  { a: '/admin/usuarios', texto: 'Usuarios', grupo: 'Tienda', icono: GroupIcon, soloAdmin: true, descripcion: 'Personas con acceso al panel y sus roles.' },
]

export const modulosPorRol = (rol) => MODULOS.filter((m) => !m.soloAdmin || rol === 'administrador')
export const moduloPorRuta = (ruta) => MODULOS.find((m) => ruta === m.a || ruta.startsWith(`${m.a}/`))
export const agruparModulos = (modulos) => modulos.reduce((acc, m) => {
  const g = acc.find((x) => x.grupo === m.grupo)
  if (g) g.items.push(m); else acc.push({ grupo: m.grupo, items: [m] })
  return acc
}, [])
