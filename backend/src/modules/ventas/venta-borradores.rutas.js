const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { ErrorApi, noEncontrado } = require('../../shared/errores');
const { validacion, aEnteroPositivo, textoOpcional } = require('../../shared/validacion');
const { idValido } = require('../admin/crud');

const router = Router();

// Borradores del formulario "Nueva venta" (POS interno): snapshot JSON editable, SOLO
// persistencia. Nunca toca inventario/caja/cartera/contabilidad; eso sigue ocurriendo
// exclusivamente al confirmar la venta real vía POST /api/admin/ventas.

// Extrae de datos_json (sin obligar al frontend a re-parsear) algunos campos resumidos
// útiles para pintar la tabla de "ventas pendientes": nombre del cliente, cantidad de
// ítems y total estimado del carrito. El shape real lo define NuevaVenta.jsx (función
// `datosBorrador`): el carrito vive en `datos.carrito` con `cantidad`, `precioUnitario` y
// `descuentoUnitario` por ítem; el cliente se resuelve según `datos.modoCliente`.
const resumirDatos = (datosJson) => {
  let datos = {};
  try { datos = JSON.parse(datosJson) || {}; } catch { datos = {}; }
  const carrito = Array.isArray(datos.carrito) ? datos.carrito : [];
  let cliente = null;
  if (datos.modoCliente === 'contacto') {
    cliente = datos.cliente?.nombre ?? null;
  } else if (datos.modoCliente === 'ocasional') {
    cliente = datos.clienteOcasionalNombre ?? null;
  }
  // cantidad_items cuenta líneas del carrito (no suma de unidades), igual que la tabla
  // del formulario de "Nueva venta" muestra una fila por línea.
  const cantidadItems = carrito.length;
  const total = carrito.reduce(
    (acc, it) => acc + (Number(it.cantidad) || 0) * ((Number(it.precioUnitario) || 0) - (Number(it.descuentoUnitario) || 0)),
    0);
  return {
    cliente: typeof cliente === 'string' ? cliente : null,
    cantidad_items: cantidadItems,
    total,
  };
};

// GET /api/admin/ventas/borradores — lista los borradores (estado = 'BORRADOR') del usuario
// autenticado, opcionalmente filtrados por sede_id.
router.get('/', async (req, res, next) => {
  try {
    const sedeId = aEnteroPositivo(req.query.sedeId, 'sedeId', { defecto: undefined });
    const condiciones = ['vb.usuario_admin_id = ?', "vb.estado = 'BORRADOR'"];
    const parametros = [req.usuario.id];
    if (sedeId !== undefined) {
      condiciones.push('vb.sede_id = ?');
      parametros.push(sedeId);
    }
    const filas = await listar(
      `SELECT vb.id, vb.sede_id, s.nombre AS sede_nombre, vb.contacto_id, vb.canal, vb.datos_json,
              vb.creado_en, vb.actualizado_en
       FROM venta_borradores vb LEFT JOIN sedes s ON s.id = vb.sede_id
       WHERE ${condiciones.join(' AND ')}
       ORDER BY vb.actualizado_en DESC`,
      parametros);
    const datos = filas.map(({ datos_json: datosJson, ...resto }) => ({ ...resto, ...resumirDatos(datosJson) }));
    res.json({ datos });
  } catch (e) { next(e); }
});

// GET /api/admin/ventas/borradores/:id — detalle completo, solo si pertenece al usuario en sesión.
router.get('/:id', async (req, res, next) => {
  try {
    const fila = await obtener('SELECT * FROM venta_borradores WHERE id = ?', [idValido(req.params.id)]);
    if (!fila) throw noEncontrado('El borrador no existe');
    if (fila.usuario_admin_id !== req.usuario.id) throw noEncontrado('El borrador no existe');
    let datos = {};
    try { datos = JSON.parse(fila.datos_json) || {}; } catch { datos = {}; }
    res.json({ datos: { ...fila, datos_json: undefined, datos } });
  } catch (e) { next(e); }
});

// POST /api/admin/ventas/borradores — crea un nuevo borrador para el usuario en sesión.
router.post('/', async (req, res, next) => {
  try {
    const b = req.body || {};
    const sedeId = aEnteroPositivo(b.sedeId, 'sedeId', { defecto: null, min: 1 });
    const contactoId = aEnteroPositivo(b.contactoId, 'contactoId', { defecto: null, min: 1 });
    const canal = textoOpcional(b.canal, 'canal', 50);
    if (b.datos === undefined || b.datos === null || typeof b.datos !== 'object') {
      throw validacion('El campo datos es obligatorio');
    }
    const r = await ejecutar(
      `INSERT INTO venta_borradores (usuario_admin_id, sede_id, contacto_id, canal, datos_json)
       VALUES (?, ?, ?, ?, ?)`,
      [req.usuario.id, sedeId, contactoId, canal, JSON.stringify(b.datos)]);
    const fila = await obtener('SELECT * FROM venta_borradores WHERE id = ?', [r.id]);
    res.status(201).json({ datos: { ...fila, datos_json: undefined, datos: b.datos } });
  } catch (e) { next(e); }
});

// PUT /api/admin/ventas/borradores/:id — actualiza un borrador existente (mismo dueño).
router.put('/:id', async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const actual = await obtener('SELECT * FROM venta_borradores WHERE id = ?', [id]);
    if (!actual) throw noEncontrado('El borrador no existe');
    if (actual.usuario_admin_id !== req.usuario.id) throw noEncontrado('El borrador no existe');
    const b = req.body || {};
    const sedeId = aEnteroPositivo(b.sedeId, 'sedeId', { defecto: actual.sede_id, min: 1 });
    const contactoId = aEnteroPositivo(b.contactoId, 'contactoId', { defecto: actual.contacto_id, min: 1 });
    const canal = b.canal === undefined ? actual.canal : textoOpcional(b.canal, 'canal', 50);
    if (b.datos === undefined || b.datos === null || typeof b.datos !== 'object') {
      throw validacion('El campo datos es obligatorio');
    }
    await ejecutar(
      `UPDATE venta_borradores SET sede_id = ?, contacto_id = ?, canal = ?, datos_json = ?,
       actualizado_en = datetime('now') WHERE id = ?`,
      [sedeId, contactoId, canal, JSON.stringify(b.datos), id]);
    const fila = await obtener('SELECT * FROM venta_borradores WHERE id = ?', [id]);
    res.json({ datos: { ...fila, datos_json: undefined, datos: b.datos } });
  } catch (e) { next(e); }
});

// DELETE /api/admin/ventas/borradores/:id — elimina un borrador (mismo dueño).
router.delete('/:id', async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const actual = await obtener('SELECT id FROM venta_borradores WHERE id = ? AND usuario_admin_id = ?', [id, req.usuario.id]);
    if (!actual) throw noEncontrado('El borrador no existe');
    await ejecutar('DELETE FROM venta_borradores WHERE id = ?', [id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
