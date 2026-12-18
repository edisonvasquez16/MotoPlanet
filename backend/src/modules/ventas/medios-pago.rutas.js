const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { noEncontrado } = require('../../shared/errores');
const { textoRequerido, bandera } = require('../../shared/validacion');
const { idValido } = require('../admin/crud');
const { soloAdmin } = require('../admin/autorizacion');

const router = Router();

// Mapea una fila snake_case de medios_pago al contrato JSON camelCase expuesto por la API.
const mapearMedioPago = (fila) => ({
  id: fila.id,
  nombre: fila.nombre,
  activo: fila.activo,
  requiereReferencia: fila.requiere_referencia,
});

router.get('/', async (req, res, next) => {
  try {
    const filas = await listar('SELECT id, nombre, activo, requiere_referencia FROM medios_pago ORDER BY nombre');
    res.json({ datos: filas.map(mapearMedioPago) });
  } catch (e) { next(e); }
});

router.post('/', soloAdmin, async (req, res, next) => {
  try {
    const b = req.body || {};
    const nombre = textoRequerido(b.nombre, 'nombre', 100);
    const r = await ejecutar(
      'INSERT INTO medios_pago (nombre, activo, requiere_referencia) VALUES (?, ?, ?)',
      [nombre, bandera(b.activo, 1), bandera(b.requiereReferencia, 0)]);
    const fila = await obtener('SELECT id, nombre, activo, requiere_referencia FROM medios_pago WHERE id = ?', [r.id]);
    res.status(201).json({ datos: mapearMedioPago(fila) });
  } catch (e) { next(e); }
});

router.put('/:id', soloAdmin, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const actual = await obtener('SELECT * FROM medios_pago WHERE id = ?', [id]);
    if (!actual) throw noEncontrado();
    const b = req.body || {};
    const nombre = textoRequerido(b.nombre ?? actual.nombre, 'nombre', 100);
    await ejecutar(
      'UPDATE medios_pago SET nombre = ?, activo = ?, requiere_referencia = ? WHERE id = ?',
      [nombre, bandera(b.activo, actual.activo), bandera(b.requiereReferencia, actual.requiere_referencia), id]);
    const fila = await obtener('SELECT id, nombre, activo, requiere_referencia FROM medios_pago WHERE id = ?', [id]);
    res.json({ datos: mapearMedioPago(fila) });
  } catch (e) { next(e); }
});

router.delete('/:id', soloAdmin, async (req, res, next) => {
  try {
    const r = await ejecutar('DELETE FROM medios_pago WHERE id = ?', [idValido(req.params.id)]);
    if (!r.cambios) throw noEncontrado();
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
