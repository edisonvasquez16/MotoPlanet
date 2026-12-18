const { Router } = require('express');
const bcrypt = require('bcrypt');
const { obtener } = require('../../infra/db/conexion');
const { ErrorApi } = require('../../shared/errores');
const { generarBackup, listarBackups, restaurarBackup, purgarTodo } = require('./bd.servicio');

const router = Router();

router.get('/backups', async (req, res, next) => {
  try {
    res.json({ datos: listarBackups() });
  } catch (e) { next(e); }
});

router.post('/backups', async (req, res, next) => {
  try {
    const resultado = await generarBackup();
    res.status(201).json({ datos: resultado });
  } catch (e) { next(e); }
});

router.post('/backups/:archivo/restaurar', async (req, res, next) => {
  try {
    await restaurarBackup(req.params.archivo);
    res.json({ mensaje: 'Restaurando copia de seguridad. El panel estará disponible en unos segundos.' });
    // El reinicio se agenda DESPUÉS de enviar la respuesta para que el cliente alcance a
    // recibirla antes de que el proceso termine (pm2 lo reinicia automáticamente).
    setTimeout(() => process.exit(0), 200);
  } catch (e) { next(e); }
});

router.delete('/purgar', async (req, res, next) => {
  try {
    const { confirmacion, password } = req.body || {};
    if (confirmacion !== 'ELIMINAR TOTAL') {
      throw new ErrorApi(400, 'CONFIRMACION_INVALIDA', 'Debes escribir exactamente "ELIMINAR TOTAL" para confirmar');
    }
    const fila = await obtener('SELECT password_hash FROM usuarios_admin WHERE id = ?', [req.usuario.id]);
    const coincide = fila && (await bcrypt.compare(password || '', fila.password_hash));
    if (!coincide) throw new ErrorApi(401, 'CONTRASENA_INVALIDA', 'Contraseña incorrecta');

    await purgarTodo(req.usuario.id);
    res.json({
      mensaje:
        'Se eliminaron los datos operativos. Se conservaron las categorías, los usuarios y los datos de la empresa (incluidas las sedes).',
    });
  } catch (e) { next(e); }
});

module.exports = router;
