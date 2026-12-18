const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { idValido } = require('../admin/crud');
const { noEncontrado, ErrorApi } = require('../../shared/errores');
const { textoOpcional, textoRequerido, validacion } = require('../../shared/validacion');

const router = Router();

const ESTADOS = ['ABIERTO', 'INCONCLUSO', 'CERRADO'];

// Decisión: el vendedor puede ver/gestionar un contacto si existe al menos una venta de ese
// contacto registrada en SU SEDE ACTIVA (no basta con "registrada por él mismo": en una tienda
// física varios vendedores atienden la misma sede y el cliente puede volver con otro vendedor).
// El administrador conserva acceso total sin esta restricción.
const tieneVentaEnAlcanceDelVendedor = async (contactoId, req) => {
  if (req.usuario.rol === 'administrador') return true;
  if (!req.usuario.sedeActivaId) return false;
  const fila = await obtener(
    'SELECT 1 AS hay FROM ventas WHERE contacto_id = ? AND sede_id = ? LIMIT 1',
    [contactoId, req.usuario.sedeActivaId]);
  return Boolean(fila);
};

// Igual que soloAdmin pero permite al vendedor si el contacto tiene venta asociada en su sede.
const soloAdminOConVentaEnSuSede = async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    if (!(await tieneVentaEnAlcanceDelVendedor(id, req))) {
      throw new ErrorApi(403, 'SIN_PERMISO', 'No tienes permiso para esta acción');
    }
    next();
  } catch (e) { next(e); }
};

// Transiciones permitidas: avance lineal ABIERTO->INCONCLUSO->CERRADO, o salto directo a CERRADO.
// Nunca se permite retroceder desde CERRADO.
const transicionValida = (actual, nuevo) => {
  if (!ESTADOS.includes(nuevo)) return false;
  if (actual === 'CERRADO') return false;
  if (actual === nuevo) return false;
  return true;
};

router.get('/', async (req, res, next) => {
  try {
    const { estado, telefono, nombre, q, desde, hasta } = req.query;
    const condiciones = [];
    const params = [];
    if (estado) { condiciones.push('c.estado = ?'); params.push(String(estado)); }
    if (telefono) { condiciones.push('c.telefono LIKE ?'); params.push(`%${String(telefono).replace(/\D/g, '')}%`); }
    if (nombre) { condiciones.push('c.nombre LIKE ?'); params.push(`%${String(nombre)}%`); }
    if (q) { condiciones.push('(c.nombre LIKE ? OR c.telefono LIKE ?)'); params.push(`%${String(q)}%`, `%${String(q)}%`); }
    if (desde) { condiciones.push('date(c.creado_en) >= date(?)'); params.push(String(desde)); }
    if (hasta) { condiciones.push('date(c.creado_en) <= date(?)'); params.push(String(hasta)); }
    const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    // El vendedor solo necesita un selector rápido de cliente (id, nombre, teléfono): sin
    // historial/observaciones ni datos administrativos del contacto.
    if (req.usuario.rol === 'vendedor') {
      const datos = await listar(`SELECT c.id, c.nombre, c.telefono FROM contactos c ${donde} ORDER BY c.nombre`, params);
      return res.json({ datos });
    }
    const datos = await listar(
      `SELECT c.*, s.nombre AS sede_nombre FROM contactos c LEFT JOIN sedes s ON s.id = c.sede_id
       ${donde} ORDER BY c.creado_en DESC`, params);
    res.json({ datos });
  } catch (e) { next(e); }
});

// Alta rápida de contacto/cliente ocasional registrado. Disponible para admin y vendedor
// (montaje general adminOVendedor); el resto de operaciones (estado, detalle completo) quedan
// restringidas a admin de forma local para no abrir accidentalmente operación administrativa.
router.post('/', async (req, res, next) => {
  try {
    const b = req.body || {};
    const nombre = textoRequerido(b.nombre, 'nombre', 150);
    const telefono = textoRequerido(b.telefono, 'telefono', 30);
    const r = await ejecutar(
      'INSERT INTO contactos (nombre, telefono, origen, sede_id) VALUES (?, ?, ?, ?)',
      [nombre, telefono, textoOpcional(b.origen, 'origen', 100), b.sedeId ? Number(b.sedeId) : null]);
    res.status(201).json({ datos: await obtener('SELECT * FROM contactos WHERE id = ?', [r.id]) });
  } catch (e) { next(e); }
});

router.get('/:id', soloAdminOConVentaEnSuSede, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const contacto = await obtener(
      `SELECT c.*, s.nombre AS sede_nombre FROM contactos c LEFT JOIN sedes s ON s.id = c.sede_id WHERE c.id = ?`, [id]);
    if (!contacto) throw noEncontrado();
    const productos = await listar(
      `SELECT cp.id, cp.producto_id, p.nombre AS producto_nombre, cp.producto_color_id, cp.producto_variante_id, cp.nota
       FROM contacto_productos cp JOIN productos p ON p.id = cp.producto_id WHERE cp.contacto_id = ?`, [id]);
    const historial = await listar(
      `SELECT id, estado_anterior, estado_nuevo, comentario, usuario_admin_id, creado_en
       FROM contacto_historial WHERE contacto_id = ? ORDER BY creado_en, id`, [id]);
    res.json({ datos: { ...contacto, productos, historial } });
  } catch (e) { next(e); }
});

router.patch('/:id/estado', soloAdminOConVentaEnSuSede, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const actual = await obtener('SELECT * FROM contactos WHERE id = ?', [id]);
    if (!actual) throw noEncontrado();
    const { estado } = req.body || {};
    if (!transicionValida(actual.estado, estado)) {
      throw new ErrorApi(409, 'TRANSICION_INVALIDA', `No se puede pasar de ${actual.estado} a ${estado}`);
    }
    const comentario = textoOpcional(req.body?.comentario, 'comentario', 300);
    await ejecutar('BEGIN');
    try {
      await ejecutar("UPDATE contactos SET estado = ?, actualizado_en = datetime('now') WHERE id = ?", [estado, id]);
      await ejecutar(
        'INSERT INTO contacto_historial (contacto_id, estado_anterior, estado_nuevo, comentario, usuario_admin_id) VALUES (?, ?, ?, ?, ?)',
        [id, actual.estado, estado, comentario, req.usuario.id]);
      await ejecutar('COMMIT');
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }
    res.json({ datos: await obtener('SELECT * FROM contactos WHERE id = ?', [id]) });
  } catch (e) { next(e); }
});

module.exports = router;
