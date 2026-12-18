const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { noEncontrado } = require('../../shared/errores');
const { validacion } = require('../../shared/validacion');
const { idValido } = require('../admin/crud');

const router = Router();

// GET/PUT /api/admin/usuarios/:id/sedes — asignación de sedes a un usuario del panel (vendedor
// u otro rol restringido). Se monta anidado dentro de /usuarios, con rutas más específicas
// (:id/sedes) antes del CRUD genérico de usuarios para que Express las resuelva primero.
router.get('/:id/sedes', async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const usuario = await obtener('SELECT id FROM usuarios_admin WHERE id = ?', [id]);
    if (!usuario) throw noEncontrado('El usuario no existe', 'USUARIO_NO_EXISTE');
    const datos = await listar(
      `SELECT s.id AS sedeId, s.nombre AS sedeNombre FROM usuario_sedes us
       JOIN sedes s ON s.id = us.sede_id WHERE us.usuario_admin_id = ? ORDER BY s.orden, s.nombre`, [id]);
    res.json({ datos });
  } catch (e) { next(e); }
});

router.put('/:id/sedes', async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const usuario = await obtener('SELECT id FROM usuarios_admin WHERE id = ?', [id]);
    if (!usuario) throw noEncontrado('El usuario no existe', 'USUARIO_NO_EXISTE');
    const sedeIds = req.body?.sedeIds;
    if (!Array.isArray(sedeIds) || sedeIds.some((s) => !Number.isInteger(s) || s < 1)) {
      throw validacion('sedeIds debe ser una lista de enteros positivos');
    }
    for (const sedeId of sedeIds) {
      if (!(await obtener('SELECT id FROM sedes WHERE id = ?', [sedeId]))) throw validacion(`La sede ${sedeId} no existe`);
    }

    await ejecutar('BEGIN');
    try {
      await ejecutar('DELETE FROM usuario_sedes WHERE usuario_admin_id = ?', [id]);
      for (const sedeId of sedeIds) {
        await ejecutar('INSERT INTO usuario_sedes (usuario_admin_id, sede_id) VALUES (?, ?)', [id, sedeId]);
      }
      await ejecutar('COMMIT');
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }

    const datos = await listar(
      `SELECT s.id AS sedeId, s.nombre AS sedeNombre FROM usuario_sedes us
       JOIN sedes s ON s.id = us.sede_id WHERE us.usuario_admin_id = ? ORDER BY s.orden, s.nombre`, [id]);
    res.json({ datos });
  } catch (e) { next(e); }
});

module.exports = router;
