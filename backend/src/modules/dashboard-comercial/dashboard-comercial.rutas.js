const { Router } = require('express');
const { listar } = require('../../infra/db/conexion');
const { validacion, esFechaIso } = require('../../shared/validacion');

const router = Router();

// GET /api/admin/dashboard-comercial — agregados de ventas (excluye ANULADA de los totales
// brutos). Vendedor queda forzado a su sede activa; admin puede filtrar por sedeId o ver todo.
router.get('/', async (req, res, next) => {
  try {
    const { desde, hasta } = req.query;
    if (desde && !esFechaIso(desde)) throw validacion('desde debe tener formato AAAA-MM-DD');
    if (hasta && !esFechaIso(hasta)) throw validacion('hasta debe tener formato AAAA-MM-DD');
    if (desde && hasta && hasta < desde) throw validacion('hasta no puede ser anterior a desde');

    const sedeId = req.usuario.rol === 'administrador'
      ? (req.query.sedeId ? Number(req.query.sedeId) : null)
      : req.usuario.sedeActivaId;

    const condiciones = ["v.estado = 'CONFIRMADA'"];
    const params = [];
    if (desde) { condiciones.push('date(v.fecha) >= date(?)'); params.push(desde); }
    if (hasta) { condiciones.push('date(v.fecha) <= date(?)'); params.push(hasta); }
    if (sedeId) { condiciones.push('v.sede_id = ?'); params.push(sedeId); }
    const donde = `WHERE ${condiciones.join(' AND ')}`;

    const ventasPorSede = await listar(
      `SELECT v.sede_id AS sedeId, s.nombre AS sedeNombre, COUNT(DISTINCT v.id) AS totalVentas,
              COALESCE(SUM(v.total), 0) AS totalIngresos
       FROM ventas v JOIN sedes s ON s.id = v.sede_id
       ${donde} GROUP BY v.sede_id, s.nombre ORDER BY totalIngresos DESC`, params);

    const ventasPorVendedor = await listar(
      `SELECT v.usuario_admin_id AS vendedorId, u.nombre AS vendedorNombre, COUNT(DISTINCT v.id) AS totalVentas,
              COALESCE(SUM(v.total), 0) AS totalIngresos
       FROM ventas v LEFT JOIN usuarios_admin u ON u.id = v.usuario_admin_id
       ${donde} GROUP BY v.usuario_admin_id, u.nombre ORDER BY totalIngresos DESC`, params);

    const ventasPorCanal = await listar(
      `SELECT v.canal, COUNT(DISTINCT v.id) AS totalVentas, COALESCE(SUM(v.total), 0) AS totalIngresos
       FROM ventas v ${donde} GROUP BY v.canal ORDER BY totalIngresos DESC`, params);

    const ventasPorMedioPago = await listar(
      `SELECT mp.id AS medioPagoId, mp.nombre AS medioPagoNombre, COALESCE(SUM(vp.valor), 0) AS totalRecaudado
       FROM venta_pagos vp
       JOIN medios_pago mp ON mp.id = vp.medio_pago_id
       JOIN ventas v ON v.id = vp.venta_id
       ${donde} GROUP BY mp.id, mp.nombre ORDER BY totalRecaudado DESC`, params);

    const serieTemporal = await listar(
      `SELECT date(v.fecha) AS fecha, COUNT(DISTINCT v.id) AS totalVentas, COALESCE(SUM(v.total), 0) AS totalIngresos
       FROM ventas v ${donde} GROUP BY date(v.fecha) ORDER BY fecha`, params);

    res.json({ datos: { ventasPorSede, ventasPorVendedor, ventasPorCanal, ventasPorMedioPago, serieTemporal } });
  } catch (e) { next(e); }
});

module.exports = router;
