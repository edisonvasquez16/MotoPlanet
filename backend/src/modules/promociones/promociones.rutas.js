const { Router } = require('express');
const { listar } = require('../../infra/db/conexion');
const { aEnteroPositivo, aBooleano, hoyIso } = require('../../shared/validacion');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const limite = aEnteroPositivo(req.query.limite, 'limite', { defecto: 20, max: 50 });
    const destacada = aBooleano(req.query.destacada, 'destacada');
    const condicion = destacada === undefined ? '' : 'AND pr.destacada = ?';
    const params = [hoyIso(), ...(destacada === undefined ? [] : [destacada ? 1 : 0]), limite];
    const promos = await listar(
      `SELECT pr.id, pr.titulo, pr.descripcion, pr.tipo, pr.valor, pr.condiciones, pr.fecha_inicio, pr.fecha_fin, pr.destacada
       FROM promociones pr WHERE pr.activa = 1 AND pr.estado = 'ACTIVA' AND ? BETWEEN pr.fecha_inicio AND pr.fecha_fin ${condicion}
       ORDER BY pr.destacada DESC, pr.fecha_fin LIMIT ?`, params);
    const ids = promos.map((p) => p.id);
    const productos = ids.length
      ? await listar(
        `SELECT pp.promocion_id, p.id, p.slug, p.nombre FROM producto_promocion pp JOIN productos p ON p.id = pp.producto_id
         WHERE p.activo = 1 AND pp.promocion_id IN (${ids.map(() => '?').join(',')}) ORDER BY p.nombre`, ids)
      : [];
    res.json({
      datos: promos.map((p) => ({
        id: p.id, titulo: p.titulo, descripcion: p.descripcion, tipo: p.tipo, valor: p.valor, condiciones: p.condiciones,
        fechaInicio: p.fecha_inicio, fechaFin: p.fecha_fin, destacada: Boolean(p.destacada),
        productos: productos.filter((x) => x.promocion_id === p.id).map(({ id, slug, nombre }) => ({ id, slug, nombre })),
      })),
    });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
