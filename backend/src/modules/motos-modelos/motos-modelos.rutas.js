const { Router } = require('express');
const { listar, obtener } = require('../../infra/db/conexion');

const router = Router();

// Público: modelos activos de moto, filtrables por marca (slug).
router.get('/', async (req, res, next) => {
  try {
    const { marca } = req.query;
    const params = [];
    let where = 'mm.activo = 1';
    if (marca) { where += ' AND ma.slug = ?'; params.push(String(marca)); }
    const datos = await listar(
      `SELECT mm.id, mm.nombre, mm.slug, mm.anio_inicio AS anioInicio, mm.anio_fin AS anioFin,
              ma.slug AS marcaSlug, ma.nombre AS marcaNombre
       FROM modelos_moto mm JOIN marcas ma ON ma.id = mm.marca_id
       WHERE ${where} ORDER BY ma.nombre, mm.nombre`, params);
    res.json({ datos });
  } catch (e) { next(e); }
});

module.exports = router;
