const { Router } = require('express');
const { listar, obtener } = require('../../infra/db/conexion');
const { ErrorApi } = require('../../shared/errores');
const { fijarSedeActiva } = require('./sesion');

const router = Router();

router.get('/sedes-disponibles', async (req, res, next) => {
  try {
    const datos = req.usuario.rol === 'administrador'
      ? await listar('SELECT id, nombre FROM sedes WHERE activa = 1 ORDER BY orden, nombre')
      : await listar(
        `SELECT s.id, s.nombre FROM sedes s
         JOIN usuario_sedes us ON us.sede_id = s.id
         WHERE us.usuario_admin_id = ? AND s.activa = 1 ORDER BY s.orden, s.nombre`, [req.usuario.id]);
    res.json({ datos });
  } catch (e) { next(e); }
});

router.post('/sede', async (req, res, next) => {
  try {
    const sedeId = Number(req.body?.sedeId);
    if (!Number.isInteger(sedeId) || sedeId < 1) throw new ErrorApi(400, 'VALIDACION', 'sedeId es obligatorio');
    const sede = await obtener('SELECT id, nombre FROM sedes WHERE id = ?', [sedeId]);
    if (!sede) throw new ErrorApi(404, 'SEDE_NO_EXISTE', 'La sede no existe');
    if (req.usuario.rol !== 'administrador') {
      const asignada = await obtener(
        'SELECT 1 FROM usuario_sedes WHERE usuario_admin_id = ? AND sede_id = ?', [req.usuario.id, sedeId]);
      if (!asignada) throw new ErrorApi(403, 'SEDE_NO_AUTORIZADA', 'No tienes asignada esta sede');
    }
    fijarSedeActiva(res, req.usuario.id, sedeId);
    res.json({ datos: { sedeId: sede.id, sedeNombre: sede.nombre } });
  } catch (e) { next(e); }
});

module.exports = router;
