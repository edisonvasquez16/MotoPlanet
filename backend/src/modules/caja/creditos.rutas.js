const { Router } = require('express');
const { listar } = require('../../infra/db/conexion');
const { validacion } = require('../../shared/validacion');

const router = Router();

// GET /api/admin/creditos?contactoId=...
router.get('/', async (req, res, next) => {
  try {
    const contactoId = Number(req.query.contactoId);
    if (!Number.isInteger(contactoId) || contactoId < 1) throw validacion('contactoId es obligatorio');

    const filas = await listar(
      `SELECT id, valor, valor_disponible, venta_id, creado_en FROM creditos_cliente
       WHERE contacto_id = ? AND estado = 'DISPONIBLE' ORDER BY creado_en`, [contactoId]);

    res.json({
      datos: filas.map((f) => ({
        id: f.id, valor: f.valor, valorDisponible: f.valor_disponible, ventaId: f.venta_id, creadoEn: f.creado_en,
      })),
    });
  } catch (e) { next(e); }
});

module.exports = router;
