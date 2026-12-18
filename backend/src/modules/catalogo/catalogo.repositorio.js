const { listar, obtener } = require('../../infra/db/conexion');

const ORDENES = {
  nombre: 'p.nombre ASC',
  precio_asc: 'precio_efectivo IS NULL, precio_efectivo ASC',
  precio_desc: 'precio_efectivo IS NULL, precio_efectivo DESC',
  recientes: 'p.creado_en DESC',
};

const SUBCONSULTA_VIGENTE = `EXISTS (
  SELECT 1 FROM producto_promocion pp JOIN promociones pr ON pr.id = pp.promocion_id
  WHERE pp.producto_id = p.id AND pr.activa = 1 AND pr.estado = 'ACTIVA' AND ? BETWEEN pr.fecha_inicio AND pr.fecha_fin)`;

// Precio efectivo en SQL (misma fórmula que shared/precios.js); requiere 1 parámetro: hoy
// Solo promociones con estado = 'ACTIVA' afectan el precio público (una promoción pendiente
// de autorización por pérdida NO debe impactar el precio mostrado al público).
const PRECIO_EFECTIVO = `(CASE WHEN p.precio_venta IS NULL THEN NULL ELSE COALESCE((
  SELECT MAX(0, MIN(CASE pr.tipo WHEN 'porcentaje' THEN CAST(ROUND(p.precio_venta * (1 - pr.valor / 100.0)) AS INTEGER) ELSE pr.valor END))
  FROM producto_promocion pp JOIN promociones pr ON pr.id = pp.promocion_id
  WHERE pp.producto_id = p.id AND pr.activa = 1 AND pr.estado = 'ACTIVA' AND ? BETWEEN pr.fecha_inicio AND pr.fecha_fin), p.precio_venta) END)`;

// Existencias totales del producto (suma de inventario en los 3 niveles posibles: producto directo,
// color sin tallas, o variantes color+talla; el CHECK de `inventario` impide que una fila tenga más de
// una referencia a la vez, por lo que no hay doble conteo). `disponible` ahora se deriva 100% de esto:
// sin existencias registradas en ninguna sede, el producto se considera agotado (ya no es una marca manual).
const EXISTENCIAS_PRODUCTO = `(
  COALESCE((SELECT SUM(i.cantidad) FROM inventario i WHERE i.producto_id = p.id), 0) +
  COALESCE((SELECT SUM(i.cantidad) FROM inventario i JOIN producto_colores pc ON pc.id = i.producto_color_id WHERE pc.producto_id = p.id), 0) +
  COALESCE((SELECT SUM(i.cantidad) FROM inventario i JOIN producto_variantes v ON v.id = i.producto_variante_id
            JOIN producto_colores pc ON pc.id = v.producto_color_id WHERE pc.producto_id = p.id), 0)
)`;
const DISPONIBLE_PRODUCTO = `(CASE WHEN p.es_servicio = 1 THEN 1 WHEN ${EXISTENCIAS_PRODUCTO} > 0 THEN 1 ELSE 0 END)`;

// Existencias de una variante puntual (color + talla): solo su propio inventario por sede.
const EXISTENCIAS_VARIANTE = `COALESCE((SELECT SUM(i.cantidad) FROM inventario i WHERE i.producto_variante_id = v.id), 0)`;

const placeholders = (n) => Array(n).fill('?').join(',');

// `contexto`: solo categoría/promoción/búsqueda (para facetas); si no, todos los filtros
const construirFiltros = (f, soloContexto = false) => {
  const { categoriaSlug, subcategoriaSlug, q, destacado, enPromocion, hoy, marcas, tallas, slugs, disponible, precioMin, precioMax } = f;
  const condiciones = ['p.activo = 1', 'c.activa = 1'];
  const params = [];
  if (categoriaSlug) { condiciones.push('c.slug = ?'); params.push(categoriaSlug); }
  if (subcategoriaSlug) {
    condiciones.push('p.subcategoria_id = (SELECT s.id FROM subcategorias s WHERE s.categoria_id = c.id AND s.slug = ? AND s.activa = 1)');
    params.push(subcategoriaSlug);
  }
  if (q) { condiciones.push('(p.nombre LIKE ? OR p.descripcion LIKE ? OR p.referencia LIKE ?)'); const t = `%${q}%`; params.push(t, t, t); }
  if (enPromocion) { condiciones.push(SUBCONSULTA_VIGENTE); params.push(hoy); }
  if (soloContexto) return { donde: condiciones.join(' AND '), params };
  if (destacado !== undefined) { condiciones.push('p.destacado = ?'); params.push(destacado ? 1 : 0); }
  if (marcas?.length) {
    condiciones.push(`p.marca_id IN (SELECT id FROM marcas WHERE slug IN (${placeholders(marcas.length)}))`);
    params.push(...marcas);
  }
  if (tallas?.length) {
    condiciones.push(`EXISTS (SELECT 1 FROM producto_variantes v JOIN producto_colores pc ON pc.id = v.producto_color_id
      WHERE pc.producto_id = p.id AND v.activa = 1 AND v.talla IN (${placeholders(tallas.length)}))`);
    params.push(...tallas);
  }
  if (slugs?.length) { condiciones.push(`p.slug IN (${placeholders(slugs.length)})`); params.push(...slugs); }
  if (disponible !== undefined) { condiciones.push(`${DISPONIBLE_PRODUCTO} = ?`); params.push(disponible ? 1 : 0); }
  if (precioMin !== undefined) { condiciones.push(`${PRECIO_EFECTIVO} >= ?`); params.push(hoy, precioMin); }
  if (precioMax !== undefined) { condiciones.push(`${PRECIO_EFECTIVO} <= ?`); params.push(hoy, precioMax); }
  return { donde: condiciones.join(' AND '), params };
};

const DESDE = 'FROM productos p JOIN categorias c ON c.id = p.categoria_id';

const contar = async (filtros) => {
  const { donde, params } = construirFiltros(filtros);
  const fila = await obtener(`SELECT COUNT(*) AS total ${DESDE} WHERE ${donde}`, params);
  return fila.total;
};

const COLUMNAS = `p.id, p.slug, p.nombre, p.referencia, p.descripcion, p.precio_venta, ${DISPONIBLE_PRODUCTO} AS disponible,
  ${EXISTENCIAS_PRODUCTO} AS existencias, p.destacado, p.creado_en, p.guia_tallas_id, p.es_servicio,
  c.slug AS categoria_slug, c.nombre AS categoria_nombre,
  (SELECT s.slug FROM subcategorias s WHERE s.id = p.subcategoria_id AND s.activa = 1) AS subcategoria_slug,
  (SELECT s.nombre FROM subcategorias s WHERE s.id = p.subcategoria_id AND s.activa = 1) AS subcategoria_nombre,
  (SELECT m.slug FROM marcas m WHERE m.id = p.marca_id) AS marca_slug,
  (SELECT m.nombre FROM marcas m WHERE m.id = p.marca_id) AS marca_nombre`;

const listarProductos = (filtros, { limite, desplazamiento, orden }) => {
  const { donde, params } = construirFiltros(filtros);
  return listar(
    `SELECT ${COLUMNAS}, ${PRECIO_EFECTIVO} AS precio_efectivo ${DESDE}
     WHERE ${donde} ORDER BY ${ORDENES[orden] || ORDENES.nombre}, p.id LIMIT ? OFFSET ?`,
    [filtros.hoy, ...params, limite, desplazamiento]);
};

const buscarPorSlug = (slug) =>
  obtener(`SELECT ${COLUMNAS} ${DESDE} WHERE p.slug = ? AND p.activo = 1 AND c.activa = 1`, [slug]);

// Productos públicos (activos y con categoría activa) por id, en una sola consulta
const listarPorIds = (ids) => {
  if (!ids.length) return Promise.resolve([]);
  return listar(`SELECT ${COLUMNAS} ${DESDE} WHERE p.activo = 1 AND c.activa = 1 AND p.id IN (${placeholders(ids.length)})`, ids);
};

const variantesDe = (ids) => {
  if (!ids.length) return Promise.resolve([]);
  return listar(
    `SELECT v.id, pc.producto_id, v.producto_color_id, pc.color_id, co.slug AS color_slug, co.nombre AS color_nombre,
            co.hex_referencia AS color_hex, pc.referencia AS color_referencia,
            v.talla, v.precio_venta, v.orden,
            ${EXISTENCIAS_VARIANTE} AS existencias,
            (CASE WHEN ${EXISTENCIAS_VARIANTE} > 0 THEN 1 ELSE 0 END) AS disponible
     FROM producto_variantes v
     JOIN producto_colores pc ON pc.id = v.producto_color_id
     JOIN colores co ON co.id = pc.color_id
     WHERE v.activa = 1 AND pc.producto_id IN (${placeholders(ids.length)})`, ids);
};

const coloresDe = (ids) => {
  if (!ids.length) return Promise.resolve([]);
  return listar(
    `SELECT pc.id, pc.producto_id, pc.color_id, pc.referencia, pc.orden,
            co.nombre AS color_nombre, co.slug AS color_slug, co.hex_referencia AS color_hex
     FROM producto_colores pc
     JOIN colores co ON co.id = pc.color_id
     WHERE pc.activo = 1 AND pc.producto_id IN (${placeholders(ids.length)})
     ORDER BY pc.orden, pc.id`, ids);
};

// Facetas calculadas solo sobre el contexto (categoría/promoción/búsqueda)
const facetas = async (filtros) => {
  const { donde, params } = construirFiltros(filtros, true);
  const base = `FROM productos p JOIN categorias c ON c.id = p.categoria_id WHERE ${donde}`;
  const [marcas, tallas, disp, precio] = await Promise.all([
    listar(`SELECT m.slug, m.nombre, COUNT(*) AS total FROM productos p JOIN categorias c ON c.id = p.categoria_id
            JOIN marcas m ON m.id = p.marca_id WHERE m.activa = 1 AND ${donde} GROUP BY m.id ORDER BY m.nombre`, params),
    listar(`SELECT t.talla, COUNT(*) AS total FROM productos p JOIN categorias c ON c.id = p.categoria_id
            JOIN producto_colores pc ON pc.producto_id = p.id
            JOIN producto_variantes t ON t.producto_color_id = pc.id AND t.activa = 1 WHERE ${donde} GROUP BY t.talla`, params),
    obtener(`SELECT COALESCE(SUM(${DISPONIBLE_PRODUCTO} = 1), 0) AS disponibles, COALESCE(SUM(${DISPONIBLE_PRODUCTO} = 0), 0) AS agotados,
             0 AS consultar ${base}`, params),
    obtener(`SELECT MIN(${PRECIO_EFECTIVO}) AS min, MAX(${PRECIO_EFECTIVO}) AS max ${base}`, [filtros.hoy, filtros.hoy, ...params]),
  ]);
  return { marcas, tallas, disponibilidad: disp, precio };
};

const listarMarcasPublicas = () =>
  listar(`SELECT m.slug, m.nombre, m.logo_ruta AS logoRuta, m.descripcion, m.tipos FROM marcas m WHERE m.activa = 1 AND EXISTS (
            SELECT 1 FROM productos p JOIN categorias c ON c.id = p.categoria_id
            WHERE p.marca_id = m.id AND p.activo = 1 AND c.activa = 1) ORDER BY m.nombre`);

const buscarMarcaPorSlug = (slug) =>
  obtener('SELECT slug, nombre, logo_ruta AS logoRuta, descripcion, tipos FROM marcas WHERE slug = ? AND activa = 1', [slug]);

const imagenesDe = (ids) => {
  if (!ids.length) return Promise.resolve([]);
  return listar(
    `SELECT producto_id, producto_color_id, ruta, texto_alt, orden, principal FROM producto_imagenes
     WHERE producto_id IN (${ids.map(() => '?').join(',')}) ORDER BY principal DESC, orden, id`, ids);
};

const promocionesVigentesDe = (ids, hoy) => {
  if (!ids.length) return Promise.resolve([]);
  return listar(
    `SELECT pp.producto_id, pr.id, pr.titulo, pr.tipo, pr.valor, pr.condiciones, pr.fecha_fin
     FROM producto_promocion pp JOIN promociones pr ON pr.id = pp.promocion_id
     WHERE pp.producto_id IN (${ids.map(() => '?').join(',')}) AND pr.activa = 1 AND pr.estado = 'ACTIVA' AND ? BETWEEN pr.fecha_inicio AND pr.fecha_fin`,
    [...ids, hoy]);
};

// Todos los productos asociados a una promoción de combo (`precio_fijo`), sin importar si
// están en la página/listado actual: se necesitan TODOS para calcular el reparto proporcional
// completo del precio fijo (ver repartirPrecioFijoCombo en shared/precios.js).
const productosDePromocion = (promocionId) =>
  listar(
    `SELECT pp.producto_id AS id, p.precio_venta AS precioBase
     FROM producto_promocion pp JOIN productos p ON p.id = pp.producto_id
     WHERE pp.promocion_id = ? ORDER BY pp.producto_id`, [promocionId]);

const guiaTallasDe = async (guiaTallasId) => {
  if (!guiaTallasId) return null;
  const guia = await obtener(
    `SELECT g.id, g.nombre, g.unidad, c.slug AS categoria_slug, c.nombre AS categoria_nombre
     FROM guias_tallas g LEFT JOIN categorias c ON c.id = g.categoria_id
     WHERE g.id = ? AND g.activa = 1`,
    [guiaTallasId]);
  if (!guia) return null;
  const filas = await listar('SELECT talla, medida_1, medida_2, equivalencia, orden FROM guia_tallas_filas WHERE guia_id = ? ORDER BY orden, id', [guia.id]);
  return {
    nombre: guia.nombre, unidad: guia.unidad,
    categoria: guia.categoria_slug ? { slug: guia.categoria_slug, nombre: guia.categoria_nombre } : null,
    filas: filas.map((f) => ({ talla: f.talla, medida1: f.medida_1, medida2: f.medida_2, equivalencia: f.equivalencia, orden: f.orden })),
  };
};

module.exports = {
  listarPorIds, facetas, listarMarcasPublicas, buscarMarcaPorSlug, variantesDe, coloresDe, guiaTallasDe, PRECIO_EFECTIVO,
  contar, listarProductos, buscarPorSlug, imagenesDe, promocionesVigentesDe, productosDePromocion, ORDENES,
};
