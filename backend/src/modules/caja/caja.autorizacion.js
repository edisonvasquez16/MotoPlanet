const { obtener } = require('../../infra/db/conexion');
const { ErrorApi } = require('../../shared/errores');

// Middleware que debe ejecutarse DESPUÉS de requerirSedeDelContexto (admin/autorizacion.js):
// resuelve la caja de la sede del contexto y exige que tenga una sesión ABIERTA. Adjunta
// `req.sesionCaja` y `req.cajaId` para las rutas siguientes de la cadena.
const requerirCajaAbierta = async (req, res, next) => {
  try {
    const sedeId = req.sedeContextoId;
    const caja = await obtener('SELECT * FROM cajas WHERE sede_id = ? AND activa = 1 ORDER BY id LIMIT 1', [sedeId]);
    if (!caja) throw new ErrorApi(404, 'CAJA_NO_EXISTE', 'No existe una caja activa en esta sede');

    const sesion = await obtener('SELECT * FROM sesiones_caja WHERE caja_id = ? AND estado = ?', [caja.id, 'ABIERTA']);
    if (!sesion) {
      throw new ErrorApi(409, 'SIN_CAJA_ABIERTA', 'No hay una caja abierta en esta sede. Debes abrir la caja antes de continuar.');
    }

    req.sesionCaja = sesion;
    req.cajaId = caja.id;
    next();
  } catch (e) {
    next(e);
  }
};

// Helper (no middleware): lanza 403 si un vendedor intenta operar sobre una sesión de otra sede.
const soloPropiaSesionOCaja = (sesion, req) => {
  if (req.usuario.rol !== 'administrador' && sesion.sede_id !== req.usuario.sedeActivaId) {
    throw new ErrorApi(403, 'SIN_PERMISO', 'No tienes permiso sobre esta sesión de caja');
  }
};

module.exports = { requerirCajaAbierta, soloPropiaSesionOCaja };
