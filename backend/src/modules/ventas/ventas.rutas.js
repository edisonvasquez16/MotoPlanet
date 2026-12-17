const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { validacion } = require('../../shared/validacion');
const { ErrorApi } = require('../../shared/errores');

const router = Router();

// Recalcula `disponible = 0` cuando el inventario consolidado (todas las sedes) de la variante/color/
// producto más específico llega a 0. No se automatiza a 1 (eso sigue siendo decisión manual del admin).
const recalcularDisponibilidad = async ({ productoId, productoColorId, productoVarianteId }) => {
  if (productoVarianteId) {
    const { total } = await obtener('SELECT COALESCE(SUM(cantidad), 0) AS total FROM inventario WHERE producto_variante_id = ?', [productoVarianteId]);
    if (total <= 0) await ejecutar('UPDATE producto_variantes SET disponible = 0 WHERE id = ?', [productoVarianteId]);
  } else if (productoColorId) {
    // producto_colores no tiene campo `disponible` propio (solo `activo`, gestionado por admin);
    // no se automatiza nada a este nivel, la variante específica ya cubre el caso de agotado.
  } else if (productoId) {
    const { total } = await obtener('SELECT COALESCE(SUM(cantidad), 0) AS total FROM inventario WHERE producto_id = ?', [productoId]);
    if (total <= 0) await ejecutar('UPDATE productos SET disponible = 0 WHERE id = ?', [productoId]);
  }
};

// Busca la fila de inventario más específica disponible para una sede (variante > color > producto).
const buscarInventario = async (sedeId, { productoId, productoColorId, productoVarianteId }) => {
  if (productoVarianteId) return obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_variante_id = ?', [sedeId, productoVarianteId]);
  if (productoColorId) return obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_color_id = ?', [sedeId, productoColorId]);
  return obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_id = ?', [sedeId, productoId]);
};

// POST /api/admin/ventas — "Confirmar venta": registro administrativo RETROACTIVO de una venta
// ya acordada por WhatsApp o en tienda física. NO es un checkout en línea: no existe ningún
// camino público que dispare la creación de una fila en `ventas`. Por defecto se bloquea si no
// hay inventario suficiente (evita dejar `inventario.cantidad` negativo, protegido también por CHECK).
router.post('/', async (req, res, next) => {
  try {
    const b = req.body || {};
    const sedeId = Number(b.sedeId);
    const contactoId = b.contactoId ? Number(b.contactoId) : null;
    if (!Number.isInteger(sedeId) || !(await obtener('SELECT id FROM sedes WHERE id = ?', [sedeId]))) throw validacion('La sede no existe');
    if (contactoId && !(await obtener('SELECT id FROM contactos WHERE id = ?', [contactoId]))) throw validacion('El contacto no existe');
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50) throw validacion('items debe ser una lista de 1 a 50 elementos');

    const items = b.items.map((it) => {
      const productoId = Number(it.productoId);
      const productoColorId = it.productoColorId ? Number(it.productoColorId) : null;
      const productoVarianteId = it.productoVarianteId ? Number(it.productoVarianteId) : null;
      const cantidad = Number(it.cantidad);
      const precioUnitario = Number(it.precioUnitario);
      if (!Number.isInteger(productoId) || productoId < 1) throw validacion('productoId inválido');
      if (!Number.isInteger(cantidad) || cantidad < 1) throw validacion('cantidad debe ser un entero positivo');
      if (!Number.isInteger(precioUnitario) || precioUnitario < 0) throw validacion('precioUnitario debe ser un entero >= 0');
      return { productoId, productoColorId, productoVarianteId, cantidad, precioUnitario };
    });

    for (const it of items) {
      if (!(await obtener('SELECT id FROM productos WHERE id = ?', [it.productoId]))) throw validacion('Un producto del item no existe');
    }

    await ejecutar('BEGIN');
    try {
      // Verifica inventario suficiente ANTES de descontar (bloquea toda la venta si falta stock).
      for (const it of items) {
        const inv = await buscarInventario(sedeId, it);
        if (!inv || inv.cantidad < it.cantidad) {
          throw new ErrorApi(409, 'INVENTARIO_INSUFICIENTE', `No hay suficiente inventario para el producto ${it.productoId} en esta sede`);
        }
      }

      const { id: ventaId } = await ejecutar(
        'INSERT INTO ventas (contacto_id, sede_id, usuario_admin_id) VALUES (?, ?, ?)',
        [contactoId, sedeId, req.usuario.id]);

      for (const it of items) {
        await ejecutar(
          `INSERT INTO venta_items (venta_id, producto_id, producto_color_id, producto_variante_id, cantidad, precio_unitario)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [ventaId, it.productoId, it.productoColorId, it.productoVarianteId, it.cantidad, it.precioUnitario]);

        const inv = await buscarInventario(sedeId, it);
        await ejecutar('UPDATE inventario SET cantidad = cantidad - ? WHERE id = ?', [it.cantidad, inv.id]);
        await ejecutar(
          `INSERT INTO movimientos_inventario (inventario_id, tipo, cantidad, motivo, usuario_admin_id) VALUES (?, 'salida', ?, 'Venta confirmada', ?)`,
          [inv.id, it.cantidad, req.usuario.id]);

        await recalcularDisponibilidad(it);
      }

      await ejecutar('COMMIT');
      res.status(201).json({ datos: await obtener('SELECT * FROM ventas WHERE id = ?', [ventaId]) });
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }
  } catch (e) { next(e); }
});

router.get('/', async (req, res, next) => {
  try {
    const datos = await listar(
      `SELECT v.*, s.nombre AS sede_nombre,
              (SELECT COUNT(*) FROM venta_items vi WHERE vi.venta_id = v.id) AS total_items
       FROM ventas v JOIN sedes s ON s.id = v.sede_id ORDER BY v.creado_en DESC`);
    res.json({ datos });
  } catch (e) { next(e); }
});

module.exports = router;
