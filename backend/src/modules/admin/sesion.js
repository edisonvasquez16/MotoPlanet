const crypto = require('crypto');
const { secretoSesion, duracionSesionHoras, esProduccion } = require('../../config/entorno');
const { obtener } = require('../../infra/db/conexion');
const { ErrorApi } = require('../../shared/errores');

const NOMBRE_COOKIE = 'mp_sesion';

const firmar = (datos) => crypto.createHmac('sha256', secretoSesion).update(datos).digest('base64url');

const crearToken = (usuarioId, sedeId = null) => {
  const carga = Buffer.from(JSON.stringify({ uid: usuarioId, sedeId, exp: Date.now() + duracionSesionHoras * 3600 * 1000 })).toString('base64url');
  return `${carga}.${firmar(carga)}`;
};

const leerToken = (token) => {
  if (!secretoSesion || typeof token !== 'string') return null;
  const [carga, firma] = token.split('.');
  if (!carga || !firma) return null;
  const esperada = Buffer.from(firmar(carga));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !crypto.timingSafeEqual(esperada, recibida)) return null;
  try {
    const datos = JSON.parse(Buffer.from(carga, 'base64url').toString());
    return datos.exp > Date.now() ? datos : null;
  } catch {
    return null;
  }
};

const opcionesCookie = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: esProduccion,
  maxAge: duracionSesionHoras * 3600 * 1000,
  path: '/',
});

const iniciarSesion = (res, usuarioId) => res.cookie(NOMBRE_COOKIE, crearToken(usuarioId), opcionesCookie());
const cerrarSesion = (res) => res.clearCookie(NOMBRE_COOKIE, { ...opcionesCookie(), maxAge: undefined });

// Reemite la cookie de sesión incluyendo la sede activa elegida por el usuario.
const fijarSedeActiva = (res, usuarioId, sedeId) => res.cookie(NOMBRE_COOKIE, crearToken(usuarioId, sedeId), opcionesCookie());

// Valida el usuario contra la BD en cada petición para respetar desactivaciones y cambios de rol
const requerirSesion = async (req, res, next) => {
  try {
    const datos = leerToken(req.cookies?.[NOMBRE_COOKIE]);
    if (!datos) throw new ErrorApi(401, 'NO_AUTENTICADO', 'Debes iniciar sesión');
    const usuario = await obtener(
      `SELECT u.id, u.nombre, u.email, r.nombre AS rol FROM usuarios_admin u JOIN roles r ON r.id = u.rol_id
       WHERE u.id = ? AND u.activo = 1`, [datos.uid]);
    if (!usuario) throw new ErrorApi(401, 'NO_AUTENTICADO', 'Sesión no válida');
    req.usuario = usuario;
    req.usuario.sedeActivaId = datos.sedeId ?? null;
    if (req.usuario.sedeActivaId) {
      const sede = await obtener('SELECT nombre FROM sedes WHERE id = ?', [req.usuario.sedeActivaId]);
      req.usuario.sedeActivaNombre = sede ? sede.nombre : null;
    } else {
      req.usuario.sedeActivaNombre = null;
    }
    next();
  } catch (e) {
    next(e);
  }
};

const requerirRol = (...roles) => (req, res, next) =>
  roles.includes(req.usuario.rol) ? next() : next(new ErrorApi(403, 'SIN_PERMISO', 'No tienes permiso para esta acción'));

module.exports = { iniciarSesion, cerrarSesion, requerirSesion, requerirRol, fijarSedeActiva };
