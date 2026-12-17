const anio = new Date().getFullYear();

const categorias = [
  ['Cascos', 'cascos'], ['Chaquetas', 'chaquetas'], ['Guantes', 'guantes'], ['Botas', 'botas'],
  ['Accesorios', 'accesorios'], ['Protecciones', 'protecciones'],
].map(([nombre, slug], i) => ({ nombre, slug, orden: i + 1, admite_subcategorias: ['accesorios', 'protecciones'].includes(slug) ? 1 : 0 }));

const slugTexto = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const slugMarca = slugTexto;

// Marcas comerciales (tipo 'producto') + marcas de motos y cascos (tipos 'moto'/'casco', ver 011).
// Una marca puede combinar tipos (ej. AeroTech también fabrica cascos de moto, tipo 'producto,casco').
const MARCAS = [
  { nombre: 'Rider Pro', tipos: 'producto' },
  { nombre: 'AeroTech', tipos: 'producto,casco' },
  { nombre: 'Cordillera Gear', tipos: 'producto' },
  { nombre: 'NorthRoad', tipos: 'producto' },
  { nombre: 'TrailMax', tipos: 'producto' },
  { nombre: 'Popayán Moto Gear', tipos: 'producto' },
  { nombre: 'Suzuki', tipos: 'moto' },
  { nombre: 'Yamaha', tipos: 'moto' },
];
const marcas = MARCAS.map(({ nombre, tipos }) => ({ nombre, slug: slugMarca(nombre), tipos }));

const LETRAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const BOTAS = ['38', '39', '40', '41', '42', '43', '44', '45'];

// Colores base (deben existir, sembrados en 008_colores.sql): usamos sus slugs.
const COLOR_UNICO = 'unico';

// [categoria, nombre, slug, referencia, descripcion, precio, destacado, marca, tallas, díasAtrás]
// `referencia`/`tallas` quedan NULL/[] cuando el producto usa colores reales (ver `chaqueta-cordura-ruta`).
// La disponibilidad ya no se siembra aquí: se deriva 100% de `inventarioInicial` (ver más abajo).
const filas = [
  ['cascos', 'Casco Integral X1', 'casco-integral-x1', 'CI-X1-N', 'Casco integral certificado con visor antiempañante.', 450000, 1, 'AeroTech', LETRAS, 5],
  ['cascos', 'Casco Abatible Tour', 'casco-abatible-tour', 'CA-T-02', 'Casco modular con visor solar interno.', 620000, 0, 'AeroTech', ['S', 'M', 'L', 'XL'], 90],
  ['cascos', 'Casco Cross Trail', 'casco-cross-trail', 'CC-TR-03', 'Casco off-road ligero con visera ajustable.', 380000, 0, 'TrailMax', ['M', 'L', 'XL'], 12],
  ['cascos', 'Casco Jet Urbano', 'casco-jet-urbano', 'CJ-UR-04', 'Casco abierto para ciudad.', 210000, 0, 'Popayán Moto Gear', ['S', 'M', 'L'], 120],
  ['chaquetas', 'Chaqueta Impermeable Lluvia', 'chaqueta-impermeable-lluvia', 'CH-02', 'Chaqueta impermeable con costuras selladas.', 270000, 0, 'NorthRoad', LETRAS, 8],
  ['chaquetas', 'Chaqueta Cuero Clásica', 'chaqueta-cuero-clasica', 'CH-03', 'Chaqueta de cuero con protecciones CE.', 540000, 0, 'Rider Pro', ['M', 'L', 'XL'], 200],
  ['guantes', 'Guantes Touring', 'guantes-touring', 'GT-01', 'Guantes de cuero con refuerzo en nudillos.', 85000, 0, 'Rider Pro', ['S', 'M', 'L', 'XL'], 100],
  ['guantes', 'Guantes Verano Malla', 'guantes-verano-malla', 'GT-02', 'Guantes ventilados para clima cálido.', 65000, 0, 'TrailMax', ['XS', 'S', 'M', 'L'], 3],
  ['guantes', 'Guantes Invierno Térmicos', 'guantes-invierno-termicos', 'GT-03', 'Guantes térmicos impermeables.', 110000, 0, 'NorthRoad', ['M', 'L', 'XL', 'XXL'], 70],
  ['botas', 'Botas Urbanas Moto', 'botas-urbanas-moto', 'BT-01', 'Botas impermeables con puntera reforzada.', 280000, 0, 'Popayán Moto Gear', BOTAS.slice(2, 7), 150],
  ['botas', 'Botas Touring Largas', 'botas-touring-largas', 'BT-02', 'Botas altas con protección de tobillo.', 430000, 1, 'Cordillera Gear', BOTAS.slice(1, 8), 20],
  ['botas', 'Botas Cross Pro', 'botas-cross-pro', 'BT-03', 'Botas off-road con hebillas metálicas.', 590000, 0, 'TrailMax', BOTAS.slice(3, 8), 40],
  ['accesorios', 'Soporte de Celular Moto', 'soporte-celular-moto', 'AC-SC1', 'Soporte universal antivibración.', 55000, 0, 'Popayán Moto Gear', [], 80],
  ['accesorios', 'Candado de Disco', 'candado-de-disco', 'AC-CD2', 'Candado antirrobo con alarma.', 72000, 0, 'NorthRoad', [], 10],
  ['accesorios', 'Maleta Trasera 35L', 'maleta-trasera-35l', 'AC-MT3', 'Maleta rígida con cierre de seguridad.', null, 0, 'TrailMax', [], 25],
  ['protecciones', 'Rodilleras Articuladas', 'rodilleras-articuladas', 'PR-01', 'Rodilleras con protección nivel CE.', 60000, 1, 'Cordillera Gear', ['S', 'M', 'L'], 95],
  ['protecciones', 'Protector de Espalda', 'protector-de-espalda', 'PR-02', 'Protector dorsal nivel 2.', 160000, 0, 'Rider Pro', ['S', 'M', 'L', 'XL'], 7],
  ['protecciones', 'Coderas Compactas', 'coderas-compactas', 'PR-03', 'Coderas ajustables de uso diario.', 48000, 0, 'Popayán Moto Gear', ['M', 'L'], 60],
];

// Ejemplo de precio distinto por talla (el resto hereda el precio del producto)
const PRECIOS_VARIANTE = { 'casco-integral-x1': { XXL: 480000 }, 'botas-cross-pro': { 45: 620000 } };

// Productos de color único: cada uno usa el color implícito "Único" con su propia referencia/tallas.
const productosColorUnico = filas.map(([categoria, nombre, slug, referencia, descripcion, precio, destacado, marca, tallas, diasAtras]) => ({
  categoria, nombre, slug, descripcion, precio, destacado,
  marca: slugMarca(marca), diasAtras, guiaTallas: null, compatibilidadMoto: [], compatibilidadCasco: [],
  colores: [{
    color: COLOR_UNICO, referencia, orden: 0,
    variantes: tallas.map((talla) => ({ talla, precio: PRECIOS_VARIANTE[slug]?.[talla] })),
  }],
}));

// Producto multicolor de ejemplo (chaqueta con 3 colores reales, cada uno con sus propias tallas
// y referencia distinta) — requerimiento explícito de la jerarquía Producto → Color → Talla.
const productoMulticolor = {
  categoria: 'chaquetas', nombre: 'Chaqueta Cordura Ruta', slug: 'chaqueta-cordura-ruta',
  descripcion: 'Chaqueta con protecciones y forro térmico removible.', precio: 320000, destacado: 1,
  marca: slugMarca('Cordillera Gear'), diasAtras: 75, guiaTallas: 'cordillera-gear:chaquetas',
  compatibilidadMoto: [], compatibilidadCasco: [],
  colores: [
    { color: 'negro', referencia: 'CH-01-NG', orden: 0, variantes: ['S', 'M', 'L', 'XL', 'XXL'].map((talla) => ({ talla })) },
    { color: 'rojo', referencia: 'CH-01-RJ', orden: 1, variantes: ['M', 'L', 'XL'].map((talla) => ({ talla })) },
    { color: 'gris', referencia: 'CH-01-GR', orden: 2, variantes: ['S', 'M', 'L'].map((talla) => ({ talla })) },
  ],
};

const productos = [productoMulticolor, ...productosColorUnico];
// Asigna guía de tallas y compatibilidad de ejemplo a un par de productos existentes.
const casco = productos.find((p) => p.slug === 'casco-integral-x1');
casco.guiaTallas = 'aerotech:cascos';
const soporte = productos.find((p) => p.slug === 'soporte-celular-moto');
soporte.compatibilidadMoto = ['suzuki:gixxer-150', 'yamaha:fz-250'];
const candado = productos.find((p) => p.slug === 'candado-de-disco');
candado.compatibilidadMoto = ['suzuki:gixxer-150'];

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

// Modelos de moto/casco de ejemplo (marca_slug:nombre_modelo -> usado como clave en productos/seed).
const modelosMoto = [
  { marca: 'suzuki', nombre: 'Gixxer 150', slug: 'gixxer-150', anio_inicio: 2018, anio_fin: null },
  { marca: 'suzuki', nombre: 'AX100', slug: 'ax100', anio_inicio: 2000, anio_fin: null },
  { marca: 'yamaha', nombre: 'FZ 250', slug: 'fz-250', anio_inicio: 2019, anio_fin: null },
  { marca: 'yamaha', nombre: 'XTZ 150', slug: 'xtz-150', anio_inicio: 2017, anio_fin: null },
];

const modelosCasco = [
  { marca: 'aerotech', nombre: 'AT-Race', slug: 'at-race' },
  { marca: 'aerotech', nombre: 'AT-Urban', slug: 'at-urban' },
];

// Guías de tallas de ejemplo, identificadas por `clave` = "marca_slug:tipo_producto" (usada en productos).
const guiasTallas = [
  {
    clave: 'aerotech:cascos', marca: 'aerotech', nombre: 'Guía de tallas — Cascos AeroTech', categoria: 'cascos', unidad: 'cm',
    filas: [
      { talla: 'S', medida_1: '54-55', medida_2: null, equivalencia: null, orden: 0 },
      { talla: 'M', medida_1: '56-57', medida_2: null, equivalencia: null, orden: 1 },
      { talla: 'L', medida_1: '58-59', medida_2: null, equivalencia: null, orden: 2 },
      { talla: 'XL', medida_1: '60-61', medida_2: null, equivalencia: null, orden: 3 },
    ],
  },
  {
    clave: 'cordillera-gear:chaquetas', marca: 'cordillera-gear', nombre: 'Guía de tallas — Chaquetas Cordillera Gear', categoria: 'chaquetas', unidad: 'cm',
    filas: [
      { talla: 'S', medida_1: '86-90', medida_2: '70-74', equivalencia: null, orden: 0 },
      { talla: 'M', medida_1: '91-95', medida_2: '75-79', equivalencia: null, orden: 1 },
      { talla: 'L', medida_1: '96-100', medida_2: '80-84', equivalencia: null, orden: 2 },
      { talla: 'XL', medida_1: '101-105', medida_2: '85-89', equivalencia: null, orden: 3 },
      { talla: 'XXL', medida_1: '106-110', medida_2: '90-94', equivalencia: null, orden: 4 },
    ],
  },
];

// Inventario inicial repartido entre las 2 sedes existentes (006_sedes.sql), por producto/color/variante.
// `claveVariante`/`claveColor`/`claveProducto` se resuelven en seed.js contra lo ya insertado.
// Nota: `disponible` ya no es un campo editable manualmente (ver catalogo.repositorio.js/admin/recursos.js);
// se deriva 100% de estas filas. Se cubre inventario para la mayoría de los productos que antes se marcaban
// "disponible" a mano, para que el catálogo de ejemplo no quede mayormente "Agotado" sin esta siembra.
const inventarioInicial = [
  { sede: 'Sede Calle 4ta', producto: 'casco-integral-x1', color: 'unico', talla: 'M', cantidad: 6 },
  { sede: 'Sede Autopista', producto: 'casco-integral-x1', color: 'unico', talla: 'M', cantidad: 3 },
  { sede: 'Sede Calle 4ta', producto: 'casco-integral-x1', color: 'unico', talla: 'L', cantidad: 4 },
  { sede: 'Sede Calle 4ta', producto: 'casco-abatible-tour', color: 'unico', talla: 'M', cantidad: 5 },
  { sede: 'Sede Autopista', producto: 'casco-abatible-tour', color: 'unico', talla: 'L', cantidad: 2 },
  { sede: 'Sede Calle 4ta', producto: 'casco-cross-trail', color: 'unico', talla: 'L', cantidad: 4 },
  { sede: 'Sede Calle 4ta', producto: 'chaqueta-impermeable-lluvia', color: 'unico', talla: 'M', cantidad: 6 },
  { sede: 'Sede Autopista', producto: 'chaqueta-impermeable-lluvia', color: 'unico', talla: 'L', cantidad: 3 },
  { sede: 'Sede Calle 4ta', producto: 'chaqueta-cordura-ruta', color: 'negro', talla: 'M', cantidad: 5 },
  { sede: 'Sede Autopista', producto: 'chaqueta-cordura-ruta', color: 'negro', talla: 'M', cantidad: 2 },
  { sede: 'Sede Calle 4ta', producto: 'chaqueta-cordura-ruta', color: 'rojo', talla: 'L', cantidad: 3 },
  { sede: 'Sede Autopista', producto: 'chaqueta-cordura-ruta', color: 'gris', talla: 'S', cantidad: 4 },
  { sede: 'Sede Calle 4ta', producto: 'guantes-touring', color: 'unico', talla: 'M', cantidad: 10 },
  { sede: 'Sede Calle 4ta', producto: 'guantes-verano-malla', color: 'unico', talla: 'S', cantidad: 8 },
  { sede: 'Sede Autopista', producto: 'guantes-verano-malla', color: 'unico', talla: 'M', cantidad: 4 },
  { sede: 'Sede Calle 4ta', producto: 'botas-touring-largas', color: 'unico', talla: '41', cantidad: 3 },
  { sede: 'Sede Autopista', producto: 'botas-touring-largas', color: 'unico', talla: '42', cantidad: 2 },
  { sede: 'Sede Calle 4ta', producto: 'botas-cross-pro', color: 'unico', talla: '42', cantidad: 3 },
  { sede: 'Sede Calle 4ta', producto: 'soporte-celular-moto', color: null, talla: null, cantidad: 15 },
  { sede: 'Sede Autopista', producto: 'soporte-celular-moto', color: null, talla: null, cantidad: 8 },
  { sede: 'Sede Calle 4ta', producto: 'candado-de-disco', color: null, talla: null, cantidad: 12 },
  { sede: 'Sede Calle 4ta', producto: 'rodilleras-articuladas', color: 'unico', talla: 'M', cantidad: 6 },
  { sede: 'Sede Autopista', producto: 'rodilleras-articuladas', color: 'unico', talla: 'L', cantidad: 3 },
  { sede: 'Sede Calle 4ta', producto: 'protector-de-espalda', color: 'unico', talla: 'M', cantidad: 5 },
];

// Contactos de ejemplo en distintos estados, con productos cotizados e historial.
const contactos = [
  {
    nombre: 'Carlos Muñoz', telefono: '3001234567', estado: 'ABIERTO', origen: 'whatsapp', sede: 'Sede Calle 4ta',
    observaciones: 'Preguntó por disponibilidad de talla L.',
    productos: [{ producto: 'casco-integral-x1', color: 'unico', talla: 'L', nota: 'Quiere color negro en talla L' }],
    historial: [{ estado_anterior: null, estado_nuevo: 'ABIERTO', comentario: 'Contacto creado desde WhatsApp.' }],
  },
  {
    nombre: 'Laura Jiménez', telefono: '3017654321', estado: 'INCONCLUSO', origen: 'whatsapp', sede: 'Sede Autopista',
    observaciones: 'No respondió tras cotización.',
    productos: [{ producto: 'chaqueta-cordura-ruta', color: 'rojo', talla: 'L', nota: null }],
    historial: [
      { estado_anterior: null, estado_nuevo: 'ABIERTO', comentario: 'Contacto creado desde WhatsApp.' },
      { estado_anterior: 'ABIERTO', estado_nuevo: 'INCONCLUSO', comentario: 'Cliente dejó de responder.' },
    ],
  },
  {
    nombre: 'Andrés Rojas', telefono: '3029876543', estado: 'CERRADO', origen: 'whatsapp', sede: 'Sede Calle 4ta',
    observaciones: 'Venta confirmada en tienda.',
    productos: [{ producto: 'guantes-touring', color: 'unico', talla: 'M', nota: 'Compró 1 par.' }],
    historial: [
      { estado_anterior: null, estado_nuevo: 'ABIERTO', comentario: 'Contacto creado desde WhatsApp.' },
      { estado_anterior: 'ABIERTO', estado_nuevo: 'CERRADO', comentario: 'Venta confirmada en tienda física.' },
    ],
    // Venta confirmada coherente con el inventario sembrado arriba (10 unidades disponibles).
    venta: { sede: 'Sede Calle 4ta', items: [{ producto: 'guantes-touring', color: 'unico', talla: 'M', cantidad: 1, precio_unitario: 85000 }] },
  },
];

module.exports = {
  heroSlides, categorias, marcas, productos, promociones, eventos, tienda, roles: ['administrador', 'editor'],
  modelosMoto, modelosCasco, guiasTallas, inventarioInicial, contactos,
};
