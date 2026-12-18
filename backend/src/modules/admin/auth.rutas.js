const { Router } = require('express');
const bcrypt = require('bcrypt');
const { rateLimit } = require('express-rate-limit');
const { obtener, listar } = require('../../infra/db/conexion');
const { ErrorApi } = require('../../shared/errores');
const { textoRequerido } = require('../../shared/validacion');
const { iniciarSesion, cerrarSesion, requerirSesion } = require('./sesion');
const { secretoSesion } = require('../../config/entorno');

const router = Router();

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Demasiados intentos. Intenta más tarde', codigo: 'DEMASIADOS_INTENTOS' }),
});

// Hash ficticio para igualar el tiempo de respuesta cuando el usuario no existe
const HASH_FALSO = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO5zH0y7mQ1p3XJ8m2GzB4m0b7gQ0n6aG';

router.post('/login', limiteLogin, async (req, res, next) => {
  try {
    if (!secretoSesion) throw new ErrorApi(500, 'SESION_NO_CONFIGURADA', 'El servidor no tiene SESSION_SECRET configurado');
    const email = textoRequerido(req.body?.email, 'email', 200).toLowerCase();
    const password = textoRequerido(req.body?.password, 'password', 200);
    const u = await obtener(
      `SELECT u.id, u.nombre, u.email, u.password_hash, r.nombre AS rol FROM usuarios_admin u
       JOIN roles r ON r.id = u.rol_id WHERE u.email = ? AND u.activo = 1`, [email]);
    const ok = await bcrypt.compare(password, u ? u.password_hash : HASH_FALSO);
    if (!u || !ok) throw new ErrorApi(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos');
    iniciarSesion(res, u.id);
    res.json({ datos: { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol } });
  } catch (e) {
    next(e);
  }
});

router.post('/logout', (req, res) => {
  cerrarSesion(res);
  res.status(204).end();
});

router.get('/yo', requerirSesion, async (req, res, next) => {
  try {
    const sedesAsignadas = req.usuario.rol === 'administrador'
      ? await listar('SELECT id, nombre FROM sedes WHERE activa = 1 ORDER BY orden, nombre')
      : await listar(
        `SELECT s.id, s.nombre FROM sedes s
         JOIN usuario_sedes us ON us.sede_id = s.id
         WHERE us.usuario_admin_id = ? AND s.activa = 1 ORDER BY s.orden, s.nombre`, [req.usuario.id]);
    res.json({
      datos: {
        ...req.usuario,
        sedeActivaId: req.usuario.sedeActivaId,
        sedeActivaNombre: req.usuario.sedeActivaNombre,
        sedesAsignadas,
      },
    });
  } catch (e) { next(e); }
});

module.exports = router;
