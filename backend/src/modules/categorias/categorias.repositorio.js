const { listar, obtener } = require('../../infra/db/conexion');

const listarActivas = () =>
  listar('SELECT id, nombre, slug, orden, admite_subcategorias FROM categorias WHERE activa = 1 ORDER BY orden, nombre');

const buscarPorSlug = (slug) =>
  obtener('SELECT id, nombre, slug, admite_subcategorias FROM categorias WHERE slug = ? AND activa = 1', [slug]);

// Solo subcategorías activas de categorías activas, en el orden configurado
const listarSubcategoriasActivas = (categoriaId) =>
  listar(
    `SELECT s.id, s.categoria_id, s.nombre, s.slug, s.descripcion, s.orden FROM subcategorias s
     JOIN categorias c ON c.id = s.categoria_id
     WHERE s.activa = 1 AND c.activa = 1${categoriaId ? ' AND s.categoria_id = ?' : ''}
     ORDER BY s.orden, s.nombre`, categoriaId ? [categoriaId] : []);

const buscarSubcategoria = (categoriaId, slug) =>
  obtener('SELECT id, nombre, slug FROM subcategorias WHERE categoria_id = ? AND slug = ? AND activa = 1', [categoriaId, slug]);

module.exports = { listarActivas, buscarPorSlug, listarSubcategoriasActivas, buscarSubcategoria };
