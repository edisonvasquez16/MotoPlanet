const { Router } = require('express');
const { listar } = require('../../infra/db/conexion');

const router = Router();

// Público: modelos activos de casco, filtrables por marca (slug).
router.get('/', async (req, res, next) => {
  try {
    const { marca } = req.query;
    const params = [];
    let where = 'mc.activo = 1';
    if (marca) { where += ' AND ma.slug = ?'; params.push(String(marca)); }
    const datos = await listar(
      `SELECT mc.id, mc.nombre, mc.slug, ma.slug AS marcaSlug, ma.nombre AS marcaNombre
       FROM modelos_casco mc JOIN marcas ma ON ma.id = mc.marca_id
       WHERE ${where} ORDER BY ma.nombre, mc.nombre`, params);
    res.json({ datos });
  } catch (e) { next(e); }
});

module.exports = router;
