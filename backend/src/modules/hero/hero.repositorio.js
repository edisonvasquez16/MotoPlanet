const { ejecutar, obtener, listar } = require('../../infra/db/conexion');

const COLUMNAS = ['tipo', 'promocion_id', 'producto_id', 'evento_id', 'titulo', 'descripcion', 'imagen_ruta',
  'cta_texto', 'cta_url', 'posicion', 'duracion_segundos', 'activo'];

const placeholders = (n) => Array(n).fill('?').join(',');

const listarSlides = ({ soloActivos = false } = {}) =>
  listar(`SELECT * FROM hero_slides ${soloActivos ? 'WHERE activo = 1' : ''} ORDER BY posicion, id`);

const obtenerSlide = (id) => obtener('SELECT * FROM hero_slides WHERE id = ?', [id]);

const porIds = (sql, ids) => (ids.length ? listar(`${sql} IN (${placeholders(ids.length)})`, ids) : Promise.resolve([]));

// Consultas por lote (sin N+1). Devuelven las filas vigentes o no; el servicio decide.
const promocionesPorIds = (ids) =>
  porIds('SELECT id, titulo, descripcion, tipo, valor, condiciones, fecha_inicio, fecha_fin, activa FROM promociones WHERE id', ids);

const eventosPorIds = (ids) =>
  porIds('SELECT id, titulo, descripcion, fecha_inicio, fecha_fin, lugar, imagen_url, activo FROM eventos WHERE id', ids);

const productosEstadoPorIds = (ids) =>
  porIds(`SELECT p.id, p.nombre, p.activo, c.activa AS categoria_activa
          FROM productos p JOIN categorias c ON c.id = p.categoria_id WHERE p.id`, ids);

// Nombre de tabla tomado de un mapa fijo (nunca de la entrada del usuario)
const TABLAS_REFERENCIA = { promocion: 'promociones', producto: 'productos', evento: 'eventos' };
const existeReferencia = async (tipo, id) =>
  Boolean(await obtener(`SELECT id FROM ${TABLAS_REFERENCIA[tipo]} WHERE id = ?`, [id]));

const siguientePosicion = async () =>
  (await obtener('SELECT COALESCE(MAX(posicion) + 1, 0) AS siguiente FROM hero_slides')).siguiente;

const insertar = async (datos) => {
  const r = await ejecutar(
    `INSERT INTO hero_slides (${COLUMNAS.join(', ')}) VALUES (${placeholders(COLUMNAS.length)})`,
    COLUMNAS.map((c) => datos[c]));
  return r.id;
};

const actualizar = (id, datos) =>
  ejecutar(`UPDATE hero_slides SET ${COLUMNAS.map((c) => `${c} = ?`).join(', ')}, actualizado_en = datetime('now') WHERE id = ?`,
    [...COLUMNAS.map((c) => datos[c]), id]);

const cambiarEstado = (id, activo) =>
  ejecutar("UPDATE hero_slides SET activo = ?, actualizado_en = datetime('now') WHERE id = ?", [activo, id]);

const idsExistentes = async () => (await listar('SELECT id FROM hero_slides')).map((f) => f.id);

const reordenar = async (ids) => {
  await ejecutar('BEGIN IMMEDIATE');
  try {
    for (const [posicion, id] of ids.entries()) {
      await ejecutar("UPDATE hero_slides SET posicion = ?, actualizado_en = datetime('now') WHERE id = ?", [posicion, id]);
    }
    await ejecutar('COMMIT');
  } catch (e) {
    await ejecutar('ROLLBACK');
    throw e;
  }
};

const eliminar = async (id) => (await ejecutar('DELETE FROM hero_slides WHERE id = ?', [id])).cambios;

// Cuántas filas (slides o imágenes de producto) usan una ruta de archivo
const usosDeImagen = async (ruta) =>
  (await obtener(`SELECT (SELECT COUNT(*) FROM hero_slides WHERE imagen_ruta = ?)
                       + (SELECT COUNT(*) FROM producto_imagenes WHERE ruta = ?) AS total`, [ruta, ruta])).total;

module.exports = {
  listarSlides, obtenerSlide, promocionesPorIds, eventosPorIds, productosEstadoPorIds,
  existeReferencia, siguientePosicion, insertar, actualizar, cambiarEstado, idsExistentes, reordenar, eliminar, usosDeImagen,
};
