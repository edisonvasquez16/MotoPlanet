const { listar, obtener } = require('../../infra/db/conexion');

const ORDENES = {
  nombre: 'p.nombre ASC',
  precio_asc: 'precio_efectivo IS NULL, precio_efectivo ASC',
  precio_desc: 'precio_efectivo IS NULL, precio_efectivo DESC',
  recientes: 'p.creado_en DESC',
};

const SUBCONSULTA_VIGENTE = `EXISTS (
  SELECT 1 FROM producto_promocion pp JOIN promociones pr ON pr.id = pp.promocion_id
  WHERE pp.producto_id = p.id AND pr.activa = 1 AND ? BETWEEN pr.fecha_inicio AND pr.fecha_fin)`;

// Precio efectivo en SQL (misma fórmula que shared/precios.js); requiere 1 parámetro: hoy
const PRECIO_EFECTIVO = `(CASE WHEN p.precio IS NULL THEN NULL ELSE COALESCE((
  SELECT MAX(0, MIN(CASE pr.tipo WHEN 'porcentaje' THEN CAST(ROUND(p.precio * (1 - pr.valor / 100.0)) AS INTEGER) ELSE pr.valor END))
  FROM producto_promocion pp JOIN promociones pr ON pr.id = pp.promocion_id
  WHERE pp.producto_id = p.id AND pr.activa = 1 AND ? BETWEEN pr.fecha_inicio AND pr.fecha_fin), p.precio) END)`;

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
    condiciones.push(`EXISTS (SELECT 1 FROM producto_variantes v WHERE v.producto_id = p.id AND v.activa = 1 AND v.talla IN (${placeholders(tallas.length)}))`);
    params.push(...tallas);
  }
  if (slugs?.length) { condiciones.push(`p.slug IN (${placeholders(slugs.length)})`); params.push(...slugs); }
  if (disponible !== undefined) { condiciones.push('p.disponible = ?'); params.push(disponible ? 1 : 0); }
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

const COLUMNAS = `p.id, p.slug, p.nombre, p.referencia, p.descripcion, p.precio, p.disponible, p.destacado, p.creado_en,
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
    `SELECT id, producto_id, talla, precio, disponible, orden FROM producto_variantes
     WHERE activa = 1 AND producto_id IN (${placeholders(ids.length)})`, ids);
};

// Facetas calculadas solo sobre el contexto (categoría/promoción/búsqueda)
const facetas = async (filtros) => {
  const { donde, params } = construirFiltros(filtros, true);
  const base = `FROM productos p JOIN categorias c ON c.id = p.categoria_id WHERE ${donde}`;
  const [marcas, tallas, disp, precio] = await Promise.all([
    listar(`SELECT m.slug, m.nombre, COUNT(*) AS total FROM productos p JOIN categorias c ON c.id = p.categoria_id
            JOIN marcas m ON m.id = p.marca_id WHERE m.activa = 1 AND ${donde} GROUP BY m.id ORDER BY m.nombre`, params),
    listar(`SELECT t.talla, COUNT(*) AS total FROM productos p JOIN categorias c ON c.id = p.categoria_id
            JOIN producto_variantes t ON t.producto_id = p.id AND t.activa = 1 WHERE ${donde} GROUP BY t.talla`, params),
    obtener(`SELECT COALESCE(SUM(p.disponible = 1), 0) AS disponibles, COALESCE(SUM(p.disponible = 0), 0) AS agotados,
             COALESCE(SUM(p.disponible IS NULL), 0) AS consultar ${base}`, params),
    obtener(`SELECT MIN(${PRECIO_EFECTIVO}) AS min, MAX(${PRECIO_EFECTIVO}) AS max ${base}`, [filtros.hoy, filtros.hoy, ...params]),
  ]);
  return { marcas, tallas, disponibilidad: disp, precio };
};

const listarMarcasPublicas = () =>
  listar(`SELECT m.slug, m.nombre FROM marcas m WHERE m.activa = 1 AND EXISTS (
            SELECT 1 FROM productos p JOIN categorias c ON c.id = p.categoria_id
            WHERE p.marca_id = m.id AND p.activo = 1 AND c.activa = 1) ORDER BY m.nombre`);

const imagenesDe = (ids) => {
  if (!ids.length) return Promise.resolve([]);
  return listar(
    `SELECT producto_id, ruta, texto_alt, orden, principal FROM producto_imagenes
     WHERE producto_id IN (${ids.map(() => '?').join(',')}) ORDER BY principal DESC, orden, id`, ids);
};

const promocionesVigentesDe = (ids, hoy) => {
  if (!ids.length) return Promise.resolve([]);
  return listar(
    `SELECT pp.producto_id, pr.id, pr.titulo, pr.tipo, pr.valor, pr.condiciones, pr.fecha_fin
     FROM producto_promocion pp JOIN promociones pr ON pr.id = pp.promocion_id
     WHERE pp.producto_id IN (${ids.map(() => '?').join(',')}) AND pr.activa = 1 AND ? BETWEEN pr.fecha_inicio AND pr.fecha_fin`,
    [...ids, hoy]);
};

module.exports = { listarPorIds, facetas, listarMarcasPublicas, variantesDe, PRECIO_EFECTIVO, contar, listarProductos, buscarPorSlug, imagenesDe, promocionesVigentesDe, ORDENES };
