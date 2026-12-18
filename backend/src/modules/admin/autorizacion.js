const { obtener } = require('../../infra/db/conexion');
const { ErrorApi } = require('../../shared/errores');
const { requerirRol } = require('./sesion');

const soloAdmin = requerirRol('administrador');
const adminOVendedor = requerirRol('administrador', 'vendedor');

// Resuelve `req.sedeContextoId`: para administrador, la sede indicada por el cliente (body o
// query); para vendedor, siempre su sede activa (ignora cualquier sedeId recibido del cliente).
const requerirSedeDelContexto = async (req, res, next) => {
  try {
    if (req.usuario.rol === 'administrador') {
      const sedeId = Number(req.body?.sedeId ?? req.query?.sedeId);
      if (!Number.isInteger(sedeId) || sedeId < 1) throw new ErrorApi(400, 'VALIDACION', 'sedeId es obligatorio');
      const sede = await obtener('SELECT id FROM sedes WHERE id = ?', [sedeId]);
      if (!sede) throw new ErrorApi(404, 'SEDE_NO_EXISTE', 'La sede no existe');
      req.sedeContextoId = sedeId;
    } else {
      if (!req.usuario.sedeActivaId) throw new ErrorApi(409, 'SEDE_NO_SELECCIONADA', 'Debes seleccionar una sede activa');
      req.sedeContextoId = req.usuario.sedeActivaId;
    }
    next();
  } catch (e) {
    next(e);
  }
};

// Helper (no middleware): lanza 403 si el vendedor intenta operar sobre una venta de otra sede.
const soloPropiaVentaOSede = (venta, req) => {
  if (req.usuario.rol !== 'administrador' && venta.sede_id !== req.usuario.sedeActivaId) {
    throw new ErrorApi(403, 'SIN_PERMISO', 'No tienes permiso sobre esta venta');
  }
};

module.exports = { soloAdmin, adminOVendedor, requerirSedeDelContexto, soloPropiaVentaOSede };
