const anio = new Date().getFullYear();

const categorias = [
  ['Cascos', 'cascos'], ['Chaquetas', 'chaquetas'], ['Guantes', 'guantes'], ['Botas', 'botas'],
  ['Accesorios', 'accesorios'], ['Protecciones', 'protecciones'],
].map(([nombre, slug], i) => ({ nombre, slug, orden: i + 1, admite_subcategorias: ['accesorios', 'protecciones'].includes(slug) ? 1 : 0 }));

const MARCAS = ['Rider Pro', 'AeroTech', 'Cordillera Gear', 'NorthRoad', 'TrailMax', 'Popayán Moto Gear'];
const slugMarca = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const marcas = MARCAS.map((nombre) => ({ nombre, slug: slugMarca(nombre) }));

const LETRAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const BOTAS = ['38', '39', '40', '41', '42', '43', '44', '45'];

// [categoria, nombre, slug, referencia, descripcion, precio, disponible, destacado, marca, tallas, díasAtrás]
const filas = [
  ['cascos', 'Casco Integral X1', 'casco-integral-x1', 'CI-X1-N', 'Casco integral certificado con visor antiempañante.', 450000, 1, 1, 'AeroTech', LETRAS, 5],
  ['cascos', 'Casco Abatible Tour', 'casco-abatible-tour', 'CA-T-02', 'Casco modular con visor solar interno.', 620000, 1, 0, 'AeroTech', ['S', 'M', 'L', 'XL'], 90],
  ['cascos', 'Casco Cross Trail', 'casco-cross-trail', 'CC-TR-03', 'Casco off-road ligero con visera ajustable.', 380000, 1, 0, 'TrailMax', ['M', 'L', 'XL'], 12],
  ['cascos', 'Casco Jet Urbano', 'casco-jet-urbano', 'CJ-UR-04', 'Casco abierto para ciudad.', 210000, 0, 0, 'Popayán Moto Gear', ['S', 'M', 'L'], 120],
  ['chaquetas', 'Chaqueta Cordura Ruta', 'chaqueta-cordura-ruta', 'CH-01', 'Chaqueta con protecciones y forro térmico removible.', 320000, 1, 1, 'Cordillera Gear', ['S', 'M', 'L', 'XL', 'XXL'], 75],
  ['chaquetas', 'Chaqueta Impermeable Lluvia', 'chaqueta-impermeable-lluvia', 'CH-02', 'Chaqueta impermeable con costuras selladas.', 270000, 1, 0, 'NorthRoad', LETRAS, 8],
  ['chaquetas', 'Chaqueta Cuero Clásica', 'chaqueta-cuero-clasica', 'CH-03', 'Chaqueta de cuero con protecciones CE.', 540000, null, 0, 'Rider Pro', ['M', 'L', 'XL'], 200],
  ['guantes', 'Guantes Touring', 'guantes-touring', 'GT-01', 'Guantes de cuero con refuerzo en nudillos.', 85000, 1, 0, 'Rider Pro', ['S', 'M', 'L', 'XL'], 100],
  ['guantes', 'Guantes Verano Malla', 'guantes-verano-malla', 'GT-02', 'Guantes ventilados para clima cálido.', 65000, 1, 0, 'TrailMax', ['XS', 'S', 'M', 'L'], 3],
  ['guantes', 'Guantes Invierno Térmicos', 'guantes-invierno-termicos', 'GT-03', 'Guantes térmicos impermeables.', 110000, 0, 0, 'NorthRoad', ['M', 'L', 'XL', 'XXL'], 70],
  ['botas', 'Botas Urbanas Moto', 'botas-urbanas-moto', 'BT-01', 'Botas impermeables con puntera reforzada.', 280000, 0, 0, 'Popayán Moto Gear', BOTAS.slice(2, 7), 150],
  ['botas', 'Botas Touring Largas', 'botas-touring-largas', 'BT-02', 'Botas altas con protección de tobillo.', 430000, 1, 1, 'Cordillera Gear', BOTAS.slice(1, 8), 20],
  ['botas', 'Botas Cross Pro', 'botas-cross-pro', 'BT-03', 'Botas off-road con hebillas metálicas.', 590000, 1, 0, 'TrailMax', BOTAS.slice(3, 8), 40],
  ['accesorios', 'Soporte de Celular Moto', 'soporte-celular-moto', 'AC-SC1', 'Soporte universal antivibración.', 55000, 1, 0, 'Popayán Moto Gear', [], 80],
  ['accesorios', 'Candado de Disco', 'candado-de-disco', 'AC-CD2', 'Candado antirrobo con alarma.', 72000, 1, 0, 'NorthRoad', [], 10],
  ['accesorios', 'Maleta Trasera 35L', 'maleta-trasera-35l', 'AC-MT3', 'Maleta rígida con cierre de seguridad.', null, null, 0, 'TrailMax', [], 25],
  ['protecciones', 'Rodilleras Articuladas', 'rodilleras-articuladas', 'PR-01', 'Rodilleras con protección nivel CE.', 60000, 1, 1, 'Cordillera Gear', ['S', 'M', 'L'], 95],
  ['protecciones', 'Protector de Espalda', 'protector-de-espalda', 'PR-02', 'Protector dorsal nivel 2.', 160000, 1, 0, 'Rider Pro', ['S', 'M', 'L', 'XL'], 7],
  ['protecciones', 'Coderas Compactas', 'coderas-compactas', 'PR-03', 'Coderas ajustables de uso diario.', 48000, 0, 0, 'Popayán Moto Gear', ['M', 'L'], 60],
];

// Ejemplo de precio distinto por talla (el resto hereda el precio del producto)
const PRECIOS_VARIANTE = { 'casco-integral-x1': { XXL: 480000 }, 'botas-cross-pro': { 45: 620000 } };

const productos = filas.map(([categoria, nombre, slug, referencia, descripcion, precio, disponible, destacado, marca, tallas, diasAtras]) => ({
  categoria, nombre, slug, referencia, descripcion, precio, disponible, destacado,
  marca: slugMarca(marca), diasAtras,
  variantes: tallas.map((talla) => ({ talla, precio: PRECIOS_VARIANTE[slug]?.[talla] })),
}));

const promociones = [
  { titulo: '10% en cascos', descripcion: 'Descuento en cascos seleccionados.', tipo: 'porcentaje', valor: 10, condiciones: 'Hasta agotar existencias.', fecha_inicio: `${anio}-01-01`, fecha_fin: `${anio + 1}-12-31`, destacada: 1, productos: ['casco-integral-x1', 'casco-abatible-tour', 'casco-cross-trail', 'chaqueta-impermeable-lluvia', 'botas-touring-largas'] },
  { titulo: 'Combo guantes y rodilleras', descripcion: 'Precio especial al llevar ambos.', tipo: 'precio_fijo', valor: 45000, condiciones: 'Aplica por unidad.', fecha_inicio: `${anio}-01-01`, fecha_fin: `${anio + 1}-12-31`, destacada: 0, productos: ['rodilleras-articuladas', 'guantes-verano-malla', 'coderas-compactas'] },
  { titulo: 'Liquidación de temporada pasada', descripcion: 'Promoción finalizada de ejemplo.', tipo: 'porcentaje', valor: 20, condiciones: null, fecha_inicio: `${anio - 2}-01-01`, fecha_fin: `${anio - 2}-02-01`, destacada: 0, productos: ['guantes-touring'] },
];

const eventos = [
  { titulo: 'Rodada Popayán – Pubenza', descripcion: 'Rodada recreativa de fin de semana.', fecha_inicio: `${anio + 1}-01-10`, fecha_fin: null, lugar: 'Parque Caldas, Popayán' },
  { titulo: 'Jornada de revisión de cascos', descripcion: 'Revisión gratuita de cascos y accesorios.', fecha_inicio: `${anio + 1}-02-07`, fecha_fin: null, lugar: 'MotoPlanet Popayán' },
];

const tienda = {
  nombre: 'Moto Planet',
  whatsapp: '3146838785',
  telefono: '3146838785',
  direccion: 'Calle 4 # 18-52 (Barrio La Esmeralda)\nTransversal 9 # 1N-223 Local 1 (Autopista, al lado del Comando de Policía)',
  ciudad: 'Popayán, Cauca',
  horarios: 'Lunes a sábado 8:00 a. m. – 6:00 p. m.',
  mapa_url: null,
  descripcion: 'Tienda física y virtual\nAccesorios para moteros\nServicio técnico\nFinanciación con ADDI y Esmiopción',
};

// `sqlRef` es SQL fijo (no entrada de usuario) que elige la entidad de ejemplo
const heroSlides = [
  { tipo: 'promocion', duracion_segundos: 5,
    sqlRef: '(SELECT id FROM promociones WHERE destacada = 1 AND activa = 1 ORDER BY fecha_fin DESC, id LIMIT 1)' },
  { tipo: 'producto', duracion_segundos: 7,
    sqlRef: '(SELECT id FROM productos WHERE destacado = 1 AND activo = 1 ORDER BY id LIMIT 1)' },
  { tipo: 'evento', duracion_segundos: 9,
    sqlRef: "(SELECT id FROM eventos WHERE activo = 1 AND COALESCE(fecha_fin, fecha_inicio) >= date('now') ORDER BY fecha_inicio, id LIMIT 1)" },
  { tipo: 'personalizado', duracion_segundos: 6, titulo: 'Equípate en MotoPlanet Popayán',
    descripcion: 'Cascos, chaquetas y accesorios para rodar seguro. Visítanos o escríbenos por WhatsApp.',
    cta_texto: 'Ver cascos', cta_url: '/cascos' },
];

module.exports = { heroSlides, categorias, marcas, productos, promociones, eventos, tienda, roles: ['administrador', 'editor'] };
