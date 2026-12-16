const { Router } = require('express');
const repo = require('./categorias.repositorio');
const { aBooleano } = require('../../shared/validacion');
const { noEncontrado } = require('../../shared/errores');

const router = Router();

const forma = (c) => ({ id: c.id, nombre: c.nombre, slug: c.slug, orden: c.orden, admiteSubcategorias: Boolean(c.admite_subcategorias) });
const formaSub = (s) => ({ id: s.id, nombre: s.nombre, slug: s.slug, descripcion: s.descripcion, orden: s.orden });

router.get('/', async (req, res, next) => {
  try {
    const incluir = aBooleano(req.query.incluirSubcategorias, 'incluirSubcategorias');
    const categorias = await repo.listarActivas();
    if (!incluir) return res.json({ datos: categorias.map(forma) });
    const subs = await repo.listarSubcategoriasActivas();
    res.json({
      datos: categorias.map((c) => ({ ...forma(c), subcategorias: subs.filter((s) => s.categoria_id === c.id).map(formaSub) })),
    });
  } catch (e) {
    next(e);
  }
});

router.get('/:slug/subcategorias', async (req, res, next) => {
  try {
    const categoria = await repo.buscarPorSlug(req.params.slug);
    if (!categoria) throw noEncontrado('La categoría no existe', 'CATEGORIA_NO_ENCONTRADA');
    res.json({ datos: (await repo.listarSubcategoriasActivas(categoria.id)).map(formaSub) });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
