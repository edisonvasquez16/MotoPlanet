const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { idValido } = require('../admin/crud');
const { validacion } = require('../../shared/validacion');
const { ErrorApi } = require('../../shared/errores');
const { soloAdmin } = require('../admin/autorizacion');

const router = Router();

// Resuelve la sede efectiva para consultas de lectura: vendedor siempre forzado a su sede
// activa (ignora cualquier sede_id distinto del query); admin puede filtrar libremente.
const sedeEfectiva = (req) => {
  if (req.usuario.rol === 'administrador') return req.query.sede_id ? Number(req.query.sede_id) : null;
  if (!req.usuario.sedeActivaId) throw new ErrorApi(409, 'SEDE_NO_SELECCIONADA', 'Debes seleccionar una sede activa');
  return req.usuario.sedeActivaId;
};

// Vista consolidada (o por sede si se pasa sede_id), resolviendo nombres de producto/color/talla.
router.get('/', async (req, res, next) => {
  try {
    const sedeId = sedeEfectiva(req);
    const params = [];
    let where = '1=1';
    if (sedeId) { where += ' AND i.sede_id = ?'; params.push(sedeId); }
    const datos = await listar(
      `SELECT i.id, i.sede_id, se.nombre AS sede_nombre, i.cantidad,
              i.producto_id, i.producto_color_id, i.producto_variante_id,
              COALESCE(pv_p.nombre, pc_p.nombre, p.nombre) AS producto_nombre,
              co.nombre AS color_nombre, v.talla
       FROM inventario i
       JOIN sedes se ON se.id = i.sede_id
       LEFT JOIN producto_variantes v ON v.id = i.producto_variante_id
       LEFT JOIN producto_colores pc ON pc.id = COALESCE(i.producto_color_id, v.producto_color_id)
       LEFT JOIN colores co ON co.id = pc.color_id
       LEFT JOIN productos pv_p ON pv_p.id = pc.producto_id
       LEFT JOIN productos pc_p ON pc_p.id = pc.producto_id
       LEFT JOIN productos p ON p.id = i.producto_id
       WHERE ${where} ORDER BY producto_nombre, se.nombre`, params);
    res.json({ datos });
  } catch (e) { next(e); }
});

router.get('/movimientos', async (req, res, next) => {
  try {
    const sedeId = sedeEfectiva(req);
    const { producto_id: productoId, desde, hasta } = req.query;
    const condiciones = [];
    const params = [];
    if (sedeId) { condiciones.push('i.sede_id = ?'); params.push(sedeId); }
    if (productoId) {
      condiciones.push('(i.producto_id = ? OR pc.producto_id = ? OR pc2.producto_id = ?)');
      params.push(Number(productoId), Number(productoId), Number(productoId));
    }
    if (desde) { condiciones.push('date(m.creado_en) >= date(?)'); params.push(String(desde)); }
    if (hasta) { condiciones.push('date(m.creado_en) <= date(?)'); params.push(String(hasta)); }
    const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const datos = await listar(
      `SELECT m.id, m.inventario_id, m.tipo, m.cantidad, m.motivo, m.usuario_admin_id, m.creado_en,
              i.sede_id, i.producto_id, i.producto_color_id, i.producto_variante_id
       FROM movimientos_inventario m
       JOIN inventario i ON i.id = m.inventario_id
       LEFT JOIN producto_variantes v ON v.id = i.producto_variante_id
       LEFT JOIN producto_colores pc ON pc.id = v.producto_color_id
       LEFT JOIN producto_colores pc2 ON pc2.id = i.producto_color_id
       ${donde} ORDER BY m.creado_en DESC, m.id DESC`, params);
    res.json({ datos });
  } catch (e) { next(e); }
});

// Busca (o crea con cantidad 0) la fila de inventario para el nivel más específico indicado.
const obtenerOCrearInventario = async (sedeId, { productoId, productoColorId, productoVarianteId }) => {
  let fila;
  if (productoVarianteId) {
    fila = await obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_variante_id = ?', [sedeId, productoVarianteId]);
    if (!fila) { const r = await ejecutar('INSERT INTO inventario (sede_id, producto_variante_id, cantidad) VALUES (?, ?, 0)', [sedeId, productoVarianteId]); fila = { id: r.id, cantidad: 0 }; }
  } else if (productoColorId) {
    fila = await obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_color_id = ?', [sedeId, productoColorId]);
    if (!fila) { const r = await ejecutar('INSERT INTO inventario (sede_id, producto_color_id, cantidad) VALUES (?, ?, 0)', [sedeId, productoColorId]); fila = { id: r.id, cantidad: 0 }; }
  } else {
    fila = await obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_id = ?', [sedeId, productoId]);
    if (!fila) { const r = await ejecutar('INSERT INTO inventario (sede_id, producto_id, cantidad) VALUES (?, ?, 0)', [sedeId, productoId]); fila = { id: r.id, cantidad: 0 }; }
  }
  return fila;
};

router.post('/ajuste', soloAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const sedeId = Number(b.sedeId);
    const productoId = Number(b.productoId);
    const productoColorId = b.productoColorId ? Number(b.productoColorId) : null;
    const productoVarianteId = b.productoVarianteId ? Number(b.productoVarianteId) : null;
    const cantidad = Number(b.cantidad);
    const tipo = b.tipo;
    if (!Number.isInteger(sedeId) || !(await obtener('SELECT id FROM sedes WHERE id = ?', [sedeId]))) throw validacion('La sede no existe');
    const productoFila = Number.isInteger(productoId) ? await obtener('SELECT id, es_servicio FROM productos WHERE id = ?', [productoId]) : null;
    if (!productoFila) throw validacion('El producto no existe');
    if (productoFila.es_servicio) throw new ErrorApi(422, 'PRODUCTO_ES_SERVICIO', 'Un producto tipo servicio no maneja inventario');
    if (!['entrada', 'salida', 'ajuste'].includes(tipo)) throw validacion('tipo debe ser entrada, salida o ajuste');
    if (!Number.isInteger(cantidad) || cantidad < 0) throw validacion('cantidad debe ser un entero >= 0');
    if (productoVarianteId && !(await obtener('SELECT id FROM producto_variantes WHERE id = ?', [productoVarianteId]))) throw validacion('La variante no existe');
    if (productoColorId && !(await obtener('SELECT id FROM producto_colores WHERE id = ?', [productoColorId]))) throw validacion('El color no existe');

    const motivo = typeof b.motivo === 'string' ? b.motivo.trim().slice(0, 300) || null : null;

    await ejecutar('BEGIN');
    try {
      const fila = await obtenerOCrearInventario(sedeId, { productoId, productoColorId, productoVarianteId });
      let nuevaCantidad;
      let cantidadMovimiento;
      if (tipo === 'ajuste') {
        nuevaCantidad = cantidad;
        cantidadMovimiento = cantidad - fila.cantidad;
      } else if (tipo === 'entrada') {
        nuevaCantidad = fila.cantidad + cantidad;
        cantidadMovimiento = cantidad;
      } else {
        nuevaCantidad = fila.cantidad - cantidad;
        cantidadMovimiento = cantidad;
      }
      if (nuevaCantidad < 0) throw new ErrorApi(409, 'INVENTARIO_INSUFICIENTE', 'La operación dejaría el inventario en negativo');
      await ejecutar('UPDATE inventario SET cantidad = ? WHERE id = ?', [nuevaCantidad, fila.id]);
      await ejecutar(
        'INSERT INTO movimientos_inventario (inventario_id, tipo, cantidad, motivo, usuario_admin_id) VALUES (?, ?, ?, ?, ?)',
        [fila.id, tipo, cantidadMovimiento, motivo, req.usuario.id]);
      await ejecutar('COMMIT');
      res.status(201).json({ datos: await obtener('SELECT * FROM inventario WHERE id = ?', [fila.id]) });
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }
  } catch (e) { next(e); }
});

module.exports = router;
