const { Router } = require('express');
const { listar } = require('../../infra/db/conexion');
const { aEnteroPositivo, aBooleano, hoyIso } = require('../../shared/validacion');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const limite = aEnteroPositivo(req.query.limite, 'limite', { defecto: 20, max: 50 });
    const proximos = aBooleano(req.query.proximos, 'proximos') !== false;
    const hoy = hoyIso();
    const filas = await listar(
      `SELECT id, titulo, descripcion, fecha_inicio, fecha_fin, lugar, imagen_url FROM eventos
       WHERE activo = 1 ${proximos ? 'AND COALESCE(fecha_fin, fecha_inicio) >= ?' : ''}
       ORDER BY fecha_inicio LIMIT ?`,
      proximos ? [hoy, limite] : [limite]);
    res.json({
      datos: filas.map((e) => ({
        id: e.id, titulo: e.titulo, descripcion: e.descripcion, fechaInicio: e.fecha_inicio,
        fechaFin: e.fecha_fin, lugar: e.lugar, imagen: e.imagen_url,
      })),
    });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
