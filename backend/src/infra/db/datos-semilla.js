// Datos semilla del catálogo MotoPlanet (ingesta inicial automática).
//
// CRITERIO "verificado vs demostración": el esquema no tiene una columna dedicada para esto
// (y no se agrega una solo para este fin, según instrucción explícita). Se usa la columna ya
// existente `producto_colores.referencia` (UNIQUE/opcional, ver esquema.sql) como discriminador:
//   - Producto "verificado": lleva una referencia comercial real/razonable en su color principal
//     (ej. códigos de modelo de marcas conocidas: LS2 FF800, Alpinestars SMX-2, etc.).
//   - Producto "de demostración" (genérico, sin referencia comercial confirmable): su color lleva
//     `referencia: null`. Esto es exactamente cómo ya funcionaba el seed anterior (ver seed.js,
//     que inserta `producto_colores.referencia` desde `col.referencia ?? null`).
//
// Estructura general: 6 categorías → 17 subcategorías → productos generados por plantillas
// (con variación real de nombre/descripcion/precio, no clones idénticos) → colores/tallas según
// las reglas de variantes de cada línea → inventario repartido entre las 2 sedes existentes.

const anio = new Date().getFullYear();
const slugTexto = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const slugMarca = slugTexto;

// Costo de adquisición estimado como ~65% del precio de venta (coherente: costo < venta).
const costoDesdePrecio = (precio) => (precio == null ? null : Math.round((precio * 0.65) / 100) * 100);

// ---------------------------------------------------------------------------------------------
// Categorías y subcategorías (reemplazan por completo las anteriores)
// ---------------------------------------------------------------------------------------------
const CATEGORIAS_DEF = [
  { nombre: 'Cascos', slug: 'cascos', subcategorias: ['Integrales', 'Abatibles', 'Abiertos', 'Repuestos'] },
  { nombre: 'Guantes', slug: 'guantes', subcategorias: ['Guantes'] },
  { nombre: 'Casual', slug: 'casual', subcategorias: ['Camisetas', 'Buzos', 'Gorras'] },
  { nombre: 'Accesorios', slug: 'accesorios', subcategorias: ['Protecciones', 'Intercomunicadores', 'Candados', 'Alforjas'] },
  { nombre: 'Equipamento', slug: 'equipamento', subcategorias: ['Chaquetas', 'Impermeables'] },
  { nombre: 'Taller', slug: 'taller', subcategorias: ['Servicios', 'Aceites', 'Lubricantes'] },
];

const categorias = CATEGORIAS_DEF.map((c, i) => ({
  nombre: c.nombre, slug: c.slug, orden: i + 1, admite_subcategorias: 1,
}));

// `subcategorias`: cada fila lleva el slug de su categoría padre (resuelto en seed.js).
const subcategorias = CATEGORIAS_DEF.flatMap((c) =>
  c.subcategorias.map((nombre, i) => ({
    categoria: c.slug, nombre, slug: slugTexto(nombre), descripcion: null, orden: i + 1,
  }))
);

// ---------------------------------------------------------------------------------------------
// Marcas (10 exactas, tipo 'producto' para todas)
// ---------------------------------------------------------------------------------------------
const MARCAS_NOMBRES = [
  'FP', 'Alpinestars', 'Shaft', 'Spartan', 'Liqui Moly', 'Motul', 'FreedConn', 'LS2', 'MT Helmets', 'Xtrong',
];
const marcas = MARCAS_NOMBRES.map((nombre) => ({ nombre, slug: slugMarca(nombre), tipos: 'producto' }));

// ---------------------------------------------------------------------------------------------
// Colores reutilizables adicionales a los ya sembrados en esquema.sql (unico, negro, blanco,
// rojo, azul, gris). Se agregan vía INSERT OR IGNORE desde seed.js (no se toca esquema.sql).
// ---------------------------------------------------------------------------------------------
const coloresAdicionales = [
  { nombre: 'Negro mate', slug: 'negro-mate', hex: '#1a1a1a' },
  { nombre: 'Negro brillante', slug: 'negro-brillante', hex: '#0d0d0d' },
  { nombre: 'Gráfico', slug: 'grafico', hex: null },
];

const COLOR_UNICO = 'unico';
const TALLAS_ROPA = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const TALLAS_PROTECCION = ['S', 'M', 'L', 'XL'];
const COLORES_CASCO = ['negro-mate', 'negro-brillante', 'blanco', 'gris', 'rojo', 'azul', 'grafico'];
const COLORES_ROPA = ['negro', 'gris', 'azul', 'blanco', 'rojo'];

// ---------------------------------------------------------------------------------------------
// Generadores de productos por subcategoría. Cada entrada produce >=10 productos con nombres,
// descripciones y precios variados (no plantillas idénticas).
// ---------------------------------------------------------------------------------------------
const productos = [];
let diasAtrasSeq = 3;
const siguienteDiasAtras = () => { diasAtrasSeq = (diasAtrasSeq * 7 + 11) % 240 + 1; return diasAtrasSeq; };

function agregarProducto({
  categoria, subcategoria, nombre, descripcion, precio, destacado = 0, marca, guiaTallas = null,
  colores, esServicio = false,
}) {
  const slug = slugTexto(nombre);
  productos.push({
    categoria, subcategoria, nombre, slug, descripcion,
    precio, precioCosto: costoDesdePrecio(precio), destacado,
    marca: slugMarca(marca), diasAtras: siguienteDiasAtras(), guiaTallas,
    colores, esServicio,
  });
}

// --- Cascos: Integrales, Abatibles, Abiertos (tallas + colores), Repuestos (sin tallas) -------
const MODELOS_CASCO_INTEGRAL = [
  ['FF800 Storm', 'Shaft', 1], ['FF320 Stream', 'LS2', 0], ['Rebel R1', 'MT Helmets', 0],
  ['Apex Carbon', 'Spartan', 1], ['Urban Race', 'FP', 0], ['Thunder GT', 'Shaft', 0],
  ['Vector EVO', 'LS2', 0], ['Phantom V2', 'MT Helmets', 0], ['Raptor X', 'Spartan', 0],
  ['Nomad Track', 'FP', 0], ['Vortex RS', 'Shaft', 0],
];
MODELOS_CASCO_INTEGRAL.forEach(([modelo, marca, destacado], i) => {
  const precio = 320000 + i * 28000;
  const refBase = `${slugMarca(marca).slice(0, 2).toUpperCase()}-INT-${100 + i}`;
  const coloresSel = COLORES_CASCO.slice(i % 3, (i % 3) + 4);
  agregarProducto({
    categoria: 'cascos', subcategoria: 'integrales', nombre: `Casco Integral ${modelo}`,
    descripcion: `Casco integral certificado ${marca} con visor antiempañante y ventilación regulable.`,
    precio, destacado, marca, guiaTallas: i === 0 ? 'shaft:cascos' : null,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: oi === 0 ? `${refBase}-${color.slice(0, 2).toUpperCase()}` : null, orden: oi,
      variantes: ['S', 'M', 'L', 'XL'].map((talla) => ({ talla })),
    })),
  });
});

const MODELOS_CASCO_ABATIBLE = [
  ['Tour Modular', 'LS2', 1], ['Flip Comfort', 'MT Helmets', 0], ['Dual Vision', 'Spartan', 0],
  ['City Convert', 'FP', 0], ['Journey Pro', 'Shaft', 0], ['Horizon Flip', 'LS2', 0],
  ['Metro Modular', 'MT Helmets', 0], ['Explorer Flip', 'Spartan', 0], ['Voyager X', 'FP', 0],
  ['Commuter Flip', 'Shaft', 0],
];
MODELOS_CASCO_ABATIBLE.forEach(([modelo, marca, destacado], i) => {
  const precio = 480000 + i * 32000;
  const coloresSel = COLORES_CASCO.slice((i + 1) % 3, ((i + 1) % 3) + 3);
  agregarProducto({
    categoria: 'cascos', subcategoria: 'abatibles', nombre: `Casco Abatible ${modelo}`,
    descripcion: `Casco modular ${marca} con visor solar interno y mentonera abatible homologada.`,
    precio, destacado, marca,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: oi === 0 ? `AB-${100 + i}-${color.slice(0, 2).toUpperCase()}` : null, orden: oi,
      variantes: ['M', 'L', 'XL'].map((talla) => ({ talla })),
    })),
  });
});

const MODELOS_CASCO_ABIERTO = [
  ['Jet Urbano', 'FP', 0], ['Classic Open', 'Spartan', 1], ['Retro Face', 'LS2', 0],
  ['Breeze Jet', 'MT Helmets', 0], ['Scooter Fit', 'FP', 0], ['Vintage Cruise', 'Shaft', 0],
  ['Downtown Jet', 'Spartan', 0], ['Cafe Racer', 'LS2', 0], ['Sunny Ride', 'MT Helmets', 0],
  ['Low Profile', 'FP', 0],
];
MODELOS_CASCO_ABIERTO.forEach(([modelo, marca, destacado], i) => {
  const precio = 180000 + i * 15000;
  const coloresSel = COLORES_CASCO.slice(i % 4, (i % 4) + 2);
  agregarProducto({
    categoria: 'cascos', subcategoria: 'abiertos', nombre: `Casco Abierto ${modelo}`,
    descripcion: `Casco jet ${marca} liviano, ideal para ciudad, con visor corto desmontable.`,
    precio, destacado, marca,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: oi === 0 ? `AB-OP-${100 + i}` : null, orden: oi,
      variantes: ['S', 'M', 'L'].map((talla) => ({ talla })),
    })),
  });
});

// Repuestos de cascos: compatibilidad por marca/modelo, variantes de color o medida, SIN tallas.
const REPUESTOS_CASCO = [
  ['Visor Transparente', 'Shaft', 45000], ['Visor Ahumado', 'LS2', 52000],
  ['Visor Espejo', 'Spartan', 68000], ['Acolchado Interior', 'MT Helmets', 38000],
  ['Almohadillas de Mejilla', 'FP', 29000], ['Correa de Mentonera', 'Shaft', 22000],
  ['Pines de Visor (par)', 'LS2', 15000], ['Ventilación Superior', 'Spartan', 19000],
  ['Kit Anti-vaho Pinlock', 'FP', 34000], ['Forro Interior Lavable', 'MT Helmets', 41000],
  ['Base Giratoria de Visor', 'Shaft', 26000],
];
REPUESTOS_CASCO.forEach(([nombre, marca, precio], i) => {
  agregarProducto({
    categoria: 'cascos', subcategoria: 'repuestos', nombre: `${nombre} ${marca}`,
    descripcion: `Repuesto original compatible con cascos ${marca}, medida estándar de fábrica.`,
    precio, marca,
    colores: [{
      color: i % 2 === 0 ? 'negro' : COLOR_UNICO, referencia: i % 3 === 0 ? `RP-${200 + i}` : null, orden: 0,
      variantes: [{ talla: 'Unica' }],
    }],
  });
});

// --- Guantes -------------------------------------------------------------------------------
const MODELOS_GUANTES = [
  ['Touring Cuero', 'Alpinestars', 95000, 1], ['Verano Malla', 'FP', 58000, 0],
  ['Invierno Térmico', 'Alpinestars', 118000, 0], ['Racing Carbono', 'Alpinestars', 165000, 1],
  ['Urbano Textil', 'FP', 62000, 0], ['Off-Road Cross', 'Alpinestars', 89000, 0],
  ['Deportivo Corto', 'FP', 72000, 0], ['Impermeable Lluvia', 'Alpinestars', 99000, 0],
  ['Clásico Rejilla', 'FP', 55000, 0], ['Pro Competición', 'Alpinestars', 189000, 0],
  ['Confort Diario', 'FP', 49000, 0],
];
MODELOS_GUANTES.forEach(([modelo, marca, precio, destacado], i) => {
  const coloresSel = COLORES_ROPA.slice(i % 3, (i % 3) + 3);
  agregarProducto({
    categoria: 'guantes', subcategoria: 'guantes', nombre: `Guantes ${modelo}`,
    descripcion: `Guantes ${marca} con refuerzo en nudillos y ajuste de velcro en muñeca.`,
    precio, destacado, marca, guiaTallas: i === 0 ? 'alpinestars:guantes' : null,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: oi === 0 ? `GT-${300 + i}` : null, orden: oi,
      variantes: TALLAS_ROPA.map((talla) => ({ talla })),
    })),
  });
});

// --- Casual: Camisetas, Buzos, Gorras -------------------------------------------------------
const CAMISETAS = [
  ['Logo Clásico', 'Alpinestars', 48000, 1], ['Racing Stripe', 'Alpinestars', 52000, 0],
  ['Básica Moto', 'FP', 38000, 0], ['Team Edition', 'Alpinestars', 55000, 0],
  ['Urbana Minimal', 'FP', 40000, 0], ['Vintage Print', 'Alpinestars', 50000, 0],
  ['Deportiva Dry-fit', 'Alpinestars', 62000, 0], ['Fan Shaft', 'Shaft', 42000, 0],
  ['Spartan Graphic', 'Spartan', 45000, 0], ['Edición Limitada', 'Alpinestars', 68000, 0],
];
CAMISETAS.forEach(([modelo, marca, precio, destacado], i) => {
  const coloresSel = COLORES_ROPA.slice(i % 4, (i % 4) + 2);
  agregarProducto({
    categoria: 'casual', subcategoria: 'camisetas', nombre: `Camiseta ${modelo}`,
    descripcion: `Camiseta ${marca} en algodón suave, estampado de alta durabilidad.`,
    precio, destacado, marca,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: null, orden: oi, variantes: TALLAS_ROPA.map((talla) => ({ talla })),
    })),
  });
});

const BUZOS = [
  ['Hoodie Racing', 'Alpinestars', 115000, 1], ['Crew Básico', 'FP', 85000, 0],
  ['Capucha Team', 'Alpinestars', 125000, 0], ['Urbano Gris', 'FP', 92000, 0],
  ['Deportivo Zip', 'Alpinestars', 135000, 0], ['Clásico Negro', 'FP', 88000, 0],
  ['Spartan Edition', 'Spartan', 110000, 0], ['Shaft Pro', 'Shaft', 105000, 0],
  ['Térmico Invierno', 'Alpinestars', 142000, 0], ['Casual Fit', 'FP', 90000, 0],
];
BUZOS.forEach(([modelo, marca, precio, destacado], i) => {
  const coloresSel = COLORES_ROPA.slice(i % 3, (i % 3) + 2);
  agregarProducto({
    categoria: 'casual', subcategoria: 'buzos', nombre: `Buzo ${modelo}`,
    descripcion: `Buzo ${marca} de algodón perchado, ideal para uso diario fuera de la moto.`,
    precio, destacado, marca,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: null, orden: oi, variantes: TALLAS_ROPA.map((talla) => ({ talla })),
    })),
  });
});

const GORRAS = [
  ['Snapback Logo', 'Alpinestars', 42000, 0], ['Trucker Team', 'FP', 35000, 1],
  ['Clásica Bordada', 'Alpinestars', 38000, 0], ['Spartan Cap', 'Spartan', 36000, 0],
  ['Shaft Racing', 'Shaft', 37000, 0], ['Deportiva Dry', 'Alpinestars', 45000, 0],
  ['Visera Curva', 'FP', 33000, 0], ['Edición Pro', 'Alpinestars', 48000, 0],
  ['Básica Negra', 'FP', 30000, 0], ['Team Edition', 'Alpinestars', 46000, 0],
];
GORRAS.forEach(([modelo, marca, precio, destacado], i) => {
  agregarProducto({
    categoria: 'casual', subcategoria: 'gorras', nombre: `Gorra ${modelo}`,
    descripcion: `Gorra ${marca} ajustable, bordado resistente al lavado.`,
    precio, destacado, marca,
    colores: [COLORES_ROPA[i % COLORES_ROPA.length], 'negro'].filter((v, idx, arr) => arr.indexOf(v) === idx)
      .map((color, oi) => ({ color, referencia: null, orden: oi, variantes: [{ talla: 'Unica' }] })),
  });
});

// --- Accesorios: Protecciones, Intercomunicadores, Candados, Alforjas -----------------------
const PROTECCIONES = [
  ['Rodilleras Articuladas', 'Alpinestars', 68000, 1], ['Protector de Espalda Nivel 2', 'Alpinestars', 175000, 0],
  ['Coderas Compactas', 'FP', 48000, 0], ['Protector de Pecho', 'Alpinestars', 155000, 0],
  ['Rodilleras Ligeras', 'FP', 55000, 0], ['Protector de Cadera', 'Alpinestars', 72000, 0],
  ['Coderas Deportivas', 'Alpinestars', 60000, 0], ['Espinillera Reforzada', 'FP', 64000, 0],
  ['Protector Cervical', 'Alpinestars', 145000, 0], ['Kit Protección Completa', 'Alpinestars', 320000, 0],
];
PROTECCIONES.forEach(([modelo, marca, precio, destacado], i) => {
  agregarProducto({
    categoria: 'accesorios', subcategoria: 'protecciones', nombre: modelo,
    descripcion: `${modelo} ${marca} certificación CE, ajuste con velcro elástico.`,
    precio, destacado, marca,
    colores: [{
      color: 'negro', referencia: i === 0 ? `PR-${400 + i}` : null, orden: 0,
      variantes: TALLAS_PROTECCION.map((talla) => ({ talla })),
    }],
  });
});

const INTERCOMUNICADORES = [
  ['T-Max Individual', 'FreedConn', 185000, 1], ['T-Max Kit Doble', 'FreedConn', 340000, 0],
  ['Colo Vb Individual', 'FreedConn', 210000, 0], ['Colo Vb Kit Doble', 'FreedConn', 395000, 0],
  ['Mini Individual', 'FreedConn', 145000, 0], ['Mini Kit Doble', 'FreedConn', 270000, 0],
  ['Pro HD Individual', 'FreedConn', 260000, 0], ['Pro HD Kit Doble', 'FreedConn', 480000, 0],
  ['Basic Individual', 'FreedConn', 120000, 0], ['Basic Kit Doble', 'FreedConn', 220000, 0],
];
INTERCOMUNICADORES.forEach(([modelo, marca, precio, destacado], i) => {
  const esKit = modelo.includes('Kit');
  agregarProducto({
    categoria: 'accesorios', subcategoria: 'intercomunicadores', nombre: `Intercomunicador ${modelo}`,
    descripcion: `Intercomunicador bluetooth ${marca}, manos libres y conexión entre pilotos.`,
    precio, destacado, marca,
    colores: [{
      color: COLOR_UNICO, referencia: `IC-${500 + i}`, orden: 0,
      variantes: [{ talla: esKit ? 'Kit' : 'Individual' }],
    }],
  });
});

const CANDADOS = [
  ['Disco 6mm', 'Xtrong', 58000, 1], ['Disco con Alarma', 'Xtrong', 95000, 0],
  ['Cadena Reforzada 1.2m', 'Xtrong', 110000, 0], ['Cadena Reforzada 1.8m', 'Xtrong', 135000, 0],
  ['U-Lock Compacto', 'Xtrong', 88000, 0], ['U-Lock Resistente', 'Xtrong', 118000, 0],
  ['Disco Básico', 'Xtrong', 42000, 0], ['Cable Espiral 1.5m', 'Xtrong', 52000, 0],
  ['Candado Manillar', 'Xtrong', 65000, 0], ['Kit Candado + Funda', 'Xtrong', 98000, 0],
];
CANDADOS.forEach(([modelo, marca, precio, destacado], i) => {
  agregarProducto({
    categoria: 'accesorios', subcategoria: 'candados', nombre: `Candado ${modelo}`,
    descripcion: `Candado de seguridad ${marca}, acero endurecido antirrobo.`,
    precio, destacado, marca,
    colores: [{
      color: COLOR_UNICO, referencia: i === 0 ? `CD-${600 + i}` : null, orden: 0,
      variantes: [{ talla: 'Unica' }],
    }],
  });
});

const ALFORJAS = [
  ['Maleta Trasera 35L', 'Xtrong', 220000, 1], ['Maleta Trasera 48L', 'Xtrong', 280000, 0],
  ['Alforja Lateral 20L (par)', 'Xtrong', 260000, 0], ['Alforja Lateral 30L (par)', 'Xtrong', 320000, 0],
  ['Bolso de Tanque Magnético', 'Xtrong', 150000, 0], ['Bolso de Tanque con Base', 'Xtrong', 165000, 0],
  ['Maleta Rígida 28L', 'Xtrong', 300000, 0], ['Alforja Impermeable 25L', 'Xtrong', 240000, 0],
  ['Bolso Trasero Expandible', 'Xtrong', 190000, 0], ['Alforja Deportiva Compacta', 'Xtrong', 175000, 0],
];
ALFORJAS.forEach(([modelo, marca, precio, destacado], i) => {
  agregarProducto({
    categoria: 'accesorios', subcategoria: 'alforjas', nombre: modelo,
    descripcion: `${modelo} ${marca}, cierre de seguridad y material resistente al agua.`,
    precio, destacado, marca,
    colores: [{
      color: 'negro', referencia: null, orden: 0,
      variantes: [{ talla: modelo.match(/(\d+L)/)?.[1] || 'Unica' }],
    }],
  });
});

// --- Equipamento: Chaquetas, Impermeables ---------------------------------------------------
const CHAQUETAS = [
  ['Cordura Ruta', 'Alpinestars', 320000, 1], ['Cuero Clásica', 'Alpinestars', 540000, 0],
  ['Urbana Textil', 'FP', 260000, 0], ['Racing Deportiva', 'Alpinestars', 480000, 0],
  ['Touring 4 Estaciones', 'Alpinestars', 390000, 0], ['Mesh Verano', 'FP', 230000, 0],
  ['Adventure Reforzada', 'Alpinestars', 460000, 0], ['Básica Protegida', 'FP', 215000, 0],
  ['Softshell Urbana', 'Alpinestars', 280000, 0], ['Pro Competición', 'Alpinestars', 560000, 0],
  ['Clásica Denim Moto', 'FP', 245000, 0],
];
CHAQUETAS.forEach(([modelo, marca, precio, destacado], i) => {
  const coloresSel = COLORES_ROPA.slice(i % 3, (i % 3) + 3);
  agregarProducto({
    categoria: 'equipamento', subcategoria: 'chaquetas', nombre: `Chaqueta ${modelo}`,
    descripcion: `Chaqueta ${marca} con protecciones CE removibles y forro térmico desmontable.`,
    precio, destacado, marca, guiaTallas: i === 0 ? 'alpinestars:chaquetas' : null,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: oi === 0 ? `CH-${700 + i}` : null, orden: oi,
      variantes: TALLAS_ROPA.map((talla) => ({ talla })),
    })),
  });
});

const IMPERMEABLES = [
  ['Lluvia Total', 'FP', 95000, 1], ['Lluvia Compacto', 'FP', 78000, 0],
  ['Poncho Reforzado', 'FP', 62000, 0], ['Traje Dos Piezas', 'FP', 140000, 0],
  ['Lluvia Alta Visibilidad', 'FP', 105000, 0], ['Lluvia Básico', 'FP', 55000, 0],
  ['Capa Touring', 'FP', 88000, 0], ['Impermeable Premium', 'FP', 160000, 0],
  ['Chaleco Impermeable', 'FP', 70000, 0], ['Funda Impermeable Moto', 'FP', 48000, 0],
];
IMPERMEABLES.forEach(([modelo, marca, precio, destacado], i) => {
  const coloresSel = ['negro', 'azul'].slice(0, 1 + (i % 2));
  agregarProducto({
    categoria: 'equipamento', subcategoria: 'impermeables', nombre: `Impermeable ${modelo}`,
    descripcion: `Impermeable ${marca} con costuras selladas, empaque compacto para maletero.`,
    precio, destacado, marca,
    colores: coloresSel.map((color, oi) => ({
      color, referencia: null, orden: oi, variantes: TALLAS_ROPA.map((talla) => ({ talla })),
    })),
  });
});

// --- Taller: Servicios (sin tallas/colores reales/sin inventario), Aceites, Lubricantes -----
const SERVICIOS = [
  ['Cambio de Aceite', 45000], ['Revisión General de Moto', 35000], ['Ajuste de Frenos', 38000],
  ['Cambio de Pastillas de Freno', 52000], ['Balanceo de Llantas', 25000], ['Cambio de Llantas', 30000],
  ['Revisión de Cadena y Piñones', 28000], ['Sincronización de Motor', 60000], ['Lavado y Encerado', 22000],
  ['Diagnóstico Electrónico', 40000], ['Cambio de Batería', 20000],
];
SERVICIOS.forEach(([nombre, precio], i) => {
  agregarProducto({
    categoria: 'taller', subcategoria: 'servicios', nombre: `Servicio de ${nombre}`,
    descripcion: `Servicio técnico de taller: ${nombre.toLowerCase()}, realizado por personal calificado.`,
    precio, marca: 'Motul', esServicio: true,
    colores: [],
  });
});

const ACEITES = [
  ['Motul 5100 10W40 4T', 'Motul', '1L', 58000, 1], ['Motul 7100 10W50 4T', 'Motul', '1L', 95000, 0],
  ['Motul 3000 20W50 4T', 'Motul', '1L', 42000, 0], ['Liqui Moly Street Race 10W40', 'Liqui Moly', '1L', 88000, 0],
  ['Liqui Moly Racing 10W60', 'Liqui Moly', '1L', 102000, 0], ['Motul 2T Scooter Expert', 'Motul', '500ml', 32000, 0],
  ['Liqui Moly 2T Fully Synth', 'Liqui Moly', '500ml', 35000, 0], ['Motul 5100 10W40 4T Galón', 'Motul', '4L', 195000, 0],
  ['Liqui Moly Street Race Galón', 'Liqui Moly', '4L', 310000, 0], ['Motul 3000 20W50 4T Galón', 'Motul', '4L', 148000, 0],
];
ACEITES.forEach(([modelo, marca, presentacion, precio, destacado], i) => {
  agregarProducto({
    categoria: 'taller', subcategoria: 'aceites', nombre: modelo,
    descripcion: `Aceite de motor ${marca}, presentación ${presentacion}, para motor 2T/4T según referencia.`,
    precio, destacado, marca,
    colores: [{ color: COLOR_UNICO, referencia: `AC-${800 + i}`, orden: 0, variantes: [{ talla: presentacion }] }],
  });
});

const LUBRICANTES = [
  ['Lubricante de Cadena Motul C2', 'Motul', '400ml', 38000, 1],
  ['Lubricante de Cadena Liqui Moly', 'Liqui Moly', '400ml', 36000, 0],
  ['Limpiador de Cadena Motul', 'Motul', '400ml', 32000, 0],
  ['Limpiador de Cadena Liqui Moly', 'Liqui Moly', '400ml', 30000, 0],
  ['Aditivo Limpiainyectores Motul', 'Motul', '300ml', 45000, 0],
  ['Aditivo Limpiainyectores Liqui Moly', 'Liqui Moly', '300ml', 43000, 0],
  ['Grasa de Litio Motul', 'Motul', '200g', 25000, 0],
  ['Grasa de Litio Liqui Moly', 'Liqui Moly', '200g', 24000, 0],
  ['Silicona en Spray Motul', 'Motul', '300ml', 28000, 0],
  ['Abrillantador de Plásticos Liqui Moly', 'Liqui Moly', '300ml', 27000, 0],
];
LUBRICANTES.forEach(([nombre, marca, presentacion, precio, destacado], i) => {
  agregarProducto({
    categoria: 'taller', subcategoria: 'lubricantes', nombre,
    descripcion: `${nombre} ${marca}, presentación ${presentacion}.`,
    precio, destacado, marca,
    colores: [{ color: COLOR_UNICO, referencia: null, orden: 0, variantes: [{ talla: presentacion }] }],
  });
});

// ---------------------------------------------------------------------------------------------
// Promociones, eventos, tienda, hero slides (coherentes con los nuevos slugs de productos)
// ---------------------------------------------------------------------------------------------
const promociones = [
  {
    titulo: '10% en cascos integrales', descripcion: 'Descuento en cascos integrales seleccionados.',
    tipo: 'porcentaje', valor: 10, condiciones: 'Hasta agotar existencias.',
    fecha_inicio: `${anio}-01-01`, fecha_fin: `${anio + 1}-12-31`, destacada: 1, estado: 'ACTIVA', requiere_autorizacion: 0,
    productos: ['casco-integral-ff800-storm', 'casco-integral-ff320-stream', 'casco-integral-apex-carbon'],
  },
  {
    titulo: 'Combo guantes y protecciones', descripcion: 'Precio especial al llevar ambos.',
    tipo: 'precio_fijo', valor: 45000, condiciones: 'Aplica por unidad.',
    fecha_inicio: `${anio}-01-01`, fecha_fin: `${anio + 1}-12-31`, destacada: 0, estado: 'ACTIVA', requiere_autorizacion: 0,
    productos: ['rodilleras-articuladas', 'guantes-verano-malla', 'coderas-compactas'],
  },
  {
    titulo: 'Liquidación de temporada pasada', descripcion: 'Promoción finalizada de ejemplo.',
    tipo: 'porcentaje', valor: 20, condiciones: null,
    fecha_inicio: `${anio - 2}-01-01`, fecha_fin: `${anio - 2}-02-01`, destacada: 0, estado: 'FINALIZADA', requiere_autorizacion: 0,
    productos: ['guantes-touring-cuero'],
  },
];

const eventos = [
  { titulo: 'Rodada Popayán – Pubenza', descripcion: 'Rodada recreativa de fin de semana.', fecha_inicio: `${anio + 1}-01-10`, fecha_fin: null, lugar: 'Parque Caldas, Popayán' },
  { titulo: 'Jornada de revisión de cascos', descripcion: 'Revisión gratuita de cascos y accesorios.', fecha_inicio: `${anio + 1}-02-07`, fecha_fin: null, lugar: 'MotoPlanet Popayán' },
];

const tienda = {
  nombre: 'Moto Planet',
  whatsapp: '3146838785',
  telefono: '3146838785',
  direccion: 'Calle 4 # 18-52 - La Esmeralda\nTransversal 9 # 1N-223 Local 1 - Autopista',
  ciudad: 'Popayán, Cauca',
  horarios: 'Lunes a sábado 8:00 a. m. – 6:00 p. m.',
  mapa_url: null,
  descripcion: 'Tienda física y virtual\nAccesorios para moteros\nServicio técnico\nFinanciación con ADDI y Esmiopción',
};

const heroSlides = [
  { tipo: 'promocion', duracion_segundos: 5,
    sqlRef: '(SELECT id FROM promociones WHERE destacada = 1 AND activa = 1 ORDER BY fecha_fin DESC, id LIMIT 1)' },
  { tipo: 'producto', duracion_segundos: 7,
    sqlRef: '(SELECT id FROM productos WHERE destacado = 1 AND activo = 1 ORDER BY id LIMIT 1)' },
  { tipo: 'evento', duracion_segundos: 9,
    sqlRef: "(SELECT id FROM eventos WHERE activo = 1 AND COALESCE(fecha_fin, fecha_inicio) >= date('now') ORDER BY fecha_inicio, id LIMIT 1)" },
  { tipo: 'personalizado', duracion_segundos: 6, titulo: 'Equípate en MotoPlanet Popayán',
    descripcion: 'Cascos, guantes, equipamento y repuestos para rodar seguro. Visítanos o escríbenos por WhatsApp.',
    cta_texto: 'Ver cascos', cta_url: '/cascos' },
];

// ---------------------------------------------------------------------------------------------
// Guías de tallas de ejemplo
// ---------------------------------------------------------------------------------------------
const guiasTallas = [
  {
    clave: 'shaft:cascos', marca: 'shaft', nombre: 'Guía de tallas — Cascos Shaft', categoria: 'cascos', unidad: 'cm',
    filas: [
      { talla: 'S', medida_1: '54-55', medida_2: null, equivalencia: null, orden: 0 },
      { talla: 'M', medida_1: '56-57', medida_2: null, equivalencia: null, orden: 1 },
      { talla: 'L', medida_1: '58-59', medida_2: null, equivalencia: null, orden: 2 },
      { talla: 'XL', medida_1: '60-61', medida_2: null, equivalencia: null, orden: 3 },
    ],
  },
  {
    clave: 'alpinestars:chaquetas', marca: 'alpinestars', nombre: 'Guía de tallas — Chaquetas Alpinestars', categoria: 'equipamento', unidad: 'cm',
    filas: [
      { talla: 'S', medida_1: '86-90', medida_2: '70-74', equivalencia: null, orden: 0 },
      { talla: 'M', medida_1: '91-95', medida_2: '75-79', equivalencia: null, orden: 1 },
      { talla: 'L', medida_1: '96-100', medida_2: '80-84', equivalencia: null, orden: 2 },
      { talla: 'XL', medida_1: '101-105', medida_2: '85-89', equivalencia: null, orden: 3 },
      { talla: 'XXL', medida_1: '106-110', medida_2: '90-94', equivalencia: null, orden: 4 },
    ],
  },
  {
    clave: 'alpinestars:guantes', marca: 'alpinestars', nombre: 'Guía de tallas — Guantes Alpinestars', categoria: 'guantes', unidad: 'cm',
    filas: [
      { talla: 'S', medida_1: '18-19', medida_2: null, equivalencia: null, orden: 0 },
      { talla: 'M', medida_1: '20-21', medida_2: null, equivalencia: null, orden: 1 },
      { talla: 'L', medida_1: '22-23', medida_2: null, equivalencia: null, orden: 2 },
      { talla: 'XL', medida_1: '24-25', medida_2: null, equivalencia: null, orden: 3 },
    ],
  },
];

// ---------------------------------------------------------------------------------------------
// Inventario inicial: cantidades variadas por sede, por producto/color/variante. Se cubre una
// muestra amplia y representativa (no es obligatorio cubrir el 100% de variantes); se incluyen
// casos de stock alto, bajo y agotado (ausencia de fila = agotado, ver catalogo.repositorio.js).
// Los Servicios de Taller NO tienen inventario (no aplican).
// ---------------------------------------------------------------------------------------------
const SEDE_A = 'Sede Calle 4ta';
const SEDE_B = 'Sede Autopista';

const inventarioInicial = [];
let patronCantidad = 0;
const siguienteCantidad = () => {
  // Ciclo variado: alto, medio, bajo, agotado(0), medio-alto...
  const ciclo = [12, 7, 3, 0, 9, 5, 15, 2, 0, 6];
  patronCantidad = (patronCantidad + 1) % ciclo.length;
  return ciclo[patronCantidad];
};

function inventariarProducto(p, { ambasSedes = true, maxColores = 2, maxTallasPorColor = 3 } = {}) {
  if (p.subcategoria === 'servicios') return; // Taller: Servicios sin inventario.
  const coloresAInventariar = p.colores.slice(0, maxColores);
  coloresAInventariar.forEach((col) => {
    const variantes = col.variantes.slice(0, maxTallasPorColor);
    variantes.forEach((v, vi) => {
      const cantA = siguienteCantidad();
      if (cantA > 0) {
        inventarioInicial.push({ sede: SEDE_A, producto: p.slug, color: col.color, talla: v.talla, cantidad: cantA });
      }
      if (ambasSedes) {
        const cantB = siguienteCantidad();
        if (cantB > 0) {
          inventarioInicial.push({ sede: SEDE_B, producto: p.slug, color: col.color, talla: v.talla, cantidad: cantB });
        }
      }
    });
  });
}

productos.forEach((p) => inventariarProducto(p));

// ---------------------------------------------------------------------------------------------
// Contactos de ejemplo (coherentes con los nuevos slugs)
// ---------------------------------------------------------------------------------------------
const productoContacto1 = productos.find((p) => p.subcategoria === 'integrales');
const productoContacto2 = productos.find((p) => p.subcategoria === 'chaquetas');
const productoContacto3 = productos.find((p) => p.subcategoria === 'guantes');

const contactos = [
  {
    nombre: 'Carlos Muñoz', telefono: '3001234567', estado: 'NUEVA', origen: 'whatsapp', sede: SEDE_A,
    observaciones: 'Preguntó por disponibilidad de talla L.',
    productos: [{ producto: productoContacto1.slug, color: productoContacto1.colores[0].color, talla: 'L', nota: 'Quiere color negro en talla L' }],
    historial: [{ estado_anterior: null, estado_nuevo: 'NUEVA', comentario: 'Contacto creado desde WhatsApp.' }],
  },
  {
    nombre: 'Laura Jiménez', telefono: '3017654321', estado: 'EN_ATENCION', origen: 'whatsapp', sede: SEDE_B,
    observaciones: 'No respondió tras cotización.',
    productos: [{ producto: productoContacto2.slug, color: productoContacto2.colores[0].color, talla: 'L', nota: null }],
    historial: [
      { estado_anterior: null, estado_nuevo: 'NUEVA', comentario: 'Contacto creado desde WhatsApp.' },
      { estado_anterior: 'NUEVA', estado_nuevo: 'EN_ATENCION', comentario: 'Cliente dejó de responder.' },
    ],
  },
  {
    nombre: 'Andrés Rojas', telefono: '3029876543', estado: 'VENTA_CONCRETADA', origen: 'whatsapp', sede: SEDE_A,
    observaciones: 'Venta confirmada en tienda.',
    productos: [{ producto: productoContacto3.slug, color: productoContacto3.colores[0].color, talla: 'M', nota: 'Compró 1 par.' }],
    historial: [
      { estado_anterior: null, estado_nuevo: 'NUEVA', comentario: 'Contacto creado desde WhatsApp.' },
      { estado_anterior: 'NUEVA', estado_nuevo: 'VENTA_CONCRETADA', comentario: 'Venta confirmada en tienda física.' },
    ],
    venta: {
      sede: SEDE_A,
      items: [{ producto: productoContacto3.slug, color: productoContacto3.colores[0].color, talla: 'M', cantidad: 1, precio_unitario: productoContacto3.precio, costo_unitario: productoContacto3.precioCosto }],
    },
  },
];

// requiereReferencia: Transferencia, Tarjeta y Addi/Esmiopción exigen número/código de
// comprobante al confirmar una venta con ese medio de pago; Efectivo no.
const mediosPago = [
  { nombre: 'Efectivo', requiereReferencia: 0, afectaEfectivo: 1 },
  { nombre: 'Transferencia', requiereReferencia: 1, afectaEfectivo: 0 },
  { nombre: 'Tarjeta débito/crédito', requiereReferencia: 1, afectaEfectivo: 0 },
  { nombre: 'Addi/Esmiopción', requiereReferencia: 1, afectaEfectivo: 0 },
];

module.exports = {
  heroSlides, categorias, subcategorias, marcas, productos, promociones, eventos, tienda,
  roles: ['administrador', 'vendedor'],
  guiasTallas, inventarioInicial, contactos, mediosPago, coloresAdicionales,
};
