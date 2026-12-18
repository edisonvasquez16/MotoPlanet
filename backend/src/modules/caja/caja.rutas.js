const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { validacion, textoOpcional, aEnteroPositivo } = require('../../shared/validacion');
const { ErrorApi } = require('../../shared/errores');
const { idValido } = require('../admin/crud');
const { soloAdmin, requerirSedeDelContexto } = require('../admin/autorizacion');
const { requerirCajaAbierta, soloPropiaSesionOCaja } = require('./caja.autorizacion');
const { DENOMINACIONES } = require('./denominaciones');

const router = Router();

// Calcula el efectivo esperado y los totales agregados de una sesión de caja. Criterio para el
// desglose por medio de pago: "efectivo" agrupa todos los medios con afecta_efectivo = 1 (lo
// usual es que solo exista "Efectivo"); "transferencia", "addi" y "tarjeta" se identifican por
// nombre (LIKE, insensible a mayúsculas) entre los medios con afecta_efectivo = 0, ya que el
// esquema no tiene una columna de "tipo" de medio de pago no-efectivo más fina que el nombre.
// "tarjeta" es el cajón catch-all: excluye explícitamente transferencia y addi para no
// duplicar ni mezclar esos totales.
const calcularTotalesSesion = async (sesionId) => {
  const fila = await obtener(
    `SELECT
      sc.fondo_inicial AS fondoInicial,
      sc.fondo_inicial
        + COALESCE((
            SELECT SUM(vp.valor) FROM venta_pagos vp JOIN ventas v ON v.id = vp.venta_id
            JOIN medios_pago mp ON mp.id = vp.medio_pago_id
            WHERE v.sesion_caja_id = sc.id AND v.estado = 'CONFIRMADA' AND mp.afecta_efectivo = 1
          ), 0)
        + COALESCE((SELECT SUM(valor) FROM movimientos_caja WHERE sesion_caja_id = sc.id AND tipo = 'INGRESO'), 0)
        - COALESCE((SELECT SUM(valor) FROM movimientos_caja WHERE sesion_caja_id = sc.id AND tipo = 'RETIRO'), 0) AS efectivoEsperado,
      COALESCE((SELECT SUM(v.total) FROM ventas v WHERE v.sesion_caja_id = sc.id AND v.estado = 'CONFIRMADA'), 0) AS totalVentas,
      COALESCE((
        SELECT SUM(vp.valor) FROM venta_pagos vp JOIN ventas v ON v.id = vp.venta_id
        JOIN medios_pago mp ON mp.id = vp.medio_pago_id
        WHERE v.sesion_caja_id = sc.id AND v.estado = 'CONFIRMADA' AND mp.afecta_efectivo = 1
      ), 0) AS totalEfectivo,
      COALESCE((
        SELECT SUM(vp.valor) FROM venta_pagos vp JOIN ventas v ON v.id = vp.venta_id
        JOIN medios_pago mp ON mp.id = vp.medio_pago_id
        WHERE v.sesion_caja_id = sc.id AND v.estado = 'CONFIRMADA' AND mp.afecta_efectivo = 0 AND mp.nombre LIKE '%transfer%'
      ), 0) AS totalTransferencia,
      COALESCE((
        SELECT SUM(vp.valor) FROM venta_pagos vp JOIN ventas v ON v.id = vp.venta_id
        JOIN medios_pago mp ON mp.id = vp.medio_pago_id
        WHERE v.sesion_caja_id = sc.id AND v.estado = 'CONFIRMADA' AND mp.afecta_efectivo = 0 AND mp.nombre LIKE '%addi%'
      ), 0) AS totalAddi,
      COALESCE((
        SELECT SUM(vp.valor) FROM venta_pagos vp JOIN ventas v ON v.id = vp.venta_id
        JOIN medios_pago mp ON mp.id = vp.medio_pago_id
        WHERE v.sesion_caja_id = sc.id AND v.estado = 'CONFIRMADA' AND mp.afecta_efectivo = 0
          AND mp.nombre NOT LIKE '%transfer%' AND mp.nombre NOT LIKE '%addi%'
      ), 0) AS totalTarjeta,
      COALESCE((SELECT SUM(valor) FROM movimientos_caja WHERE sesion_caja_id = sc.id AND tipo = 'INGRESO'), 0) AS totalIngresos,
      COALESCE((SELECT SUM(valor) FROM movimientos_caja WHERE sesion_caja_id = sc.id AND tipo = 'RETIRO'), 0) AS totalRetiros
    FROM sesiones_caja sc WHERE sc.id = ?`, [sesionId]);
  return fila;
};

// GET /api/admin/caja/estado
router.get('/estado', requerirSedeDelContexto, async (req, res, next) => {
  try {
    const sedeId = req.sedeContextoId;
    const caja = await obtener('SELECT * FROM cajas WHERE sede_id = ? AND activa = 1 ORDER BY id LIMIT 1', [sedeId]);
    if (!caja) throw new ErrorApi(404, 'CAJA_NO_EXISTE', 'No existe una caja activa en esta sede');

    const sesion = await obtener('SELECT * FROM sesiones_caja WHERE caja_id = ? AND estado = ?', [caja.id, 'ABIERTA']);
    if (!sesion) {
      return res.json({ datos: { estado: 'SIN_CAJA_ABIERTA', cajaId: caja.id, sedeId } });
    }

    const abrioPor = await obtener('SELECT nombre FROM usuarios_admin WHERE id = ?', [sesion.abierto_por_id]);
    const totales = await calcularTotalesSesion(sesion.id);

    res.json({
      datos: {
        estado: 'ABIERTA',
        sesionId: sesion.id,
        cajaId: caja.id,
        sedeId,
        abiertaEn: sesion.abierta_en,
        abiertoPorNombre: abrioPor?.nombre ?? null,
        fondoInicial: sesion.fondo_inicial,
        totales: {
          efectivoEsperado: totales.efectivoEsperado,
          totalVentas: totales.totalVentas,
          totalIngresos: totales.totalIngresos,
          totalRetiros: totales.totalRetiros,
          totalEfectivo: totales.totalEfectivo,
          totalTransferencia: totales.totalTransferencia,
          totalAddi: totales.totalAddi,
          totalTarjeta: totales.totalTarjeta,
        },
      },
    });
  } catch (e) { next(e); }
});

// POST /api/admin/caja/abrir
router.post('/abrir', requerirSedeDelContexto, async (req, res, next) => {
  try {
    const sedeId = req.sedeContextoId;
    const b = req.body || {};

    const fondoInicial = Number(b.fondoInicial);
    if (!Number.isInteger(fondoInicial) || fondoInicial < 0) throw validacion('fondoInicial debe ser un entero >= 0');
    const observaciones = textoOpcional(b.observaciones, 'observaciones', 300);

    let caja;
    if (b.cajaId) {
      const cajaId = Number(b.cajaId);
      if (!Number.isInteger(cajaId) || cajaId < 1) throw validacion('cajaId inválido');
      caja = await obtener('SELECT * FROM cajas WHERE id = ? AND sede_id = ?', [cajaId, sedeId]);
      if (!caja) throw new ErrorApi(404, 'CAJA_NO_EXISTE', 'La caja no existe o no pertenece a esta sede');
    } else {
      caja = await obtener('SELECT * FROM cajas WHERE sede_id = ? AND activa = 1 ORDER BY id LIMIT 1', [sedeId]);
      if (!caja) throw new ErrorApi(404, 'CAJA_NO_EXISTE', 'No existe una caja activa en esta sede');
    }

    const abierta = await obtener('SELECT id FROM sesiones_caja WHERE caja_id = ? AND estado = ?', [caja.id, 'ABIERTA']);
    if (abierta) throw new ErrorApi(409, 'CAJA_YA_ABIERTA', 'Esta caja ya tiene una sesión abierta');

    let sesionId;
    try {
      const resultado = await ejecutar(
        `INSERT INTO sesiones_caja (caja_id, sede_id, abierto_por_id, fondo_inicial, observaciones_apertura)
         VALUES (?, ?, ?, ?, ?)`,
        [caja.id, sedeId, req.usuario.id, fondoInicial, observaciones]);
      sesionId = resultado.id;
    } catch (e) {
      // Defensa en profundidad: el índice único parcial ux_sesiones_caja_abierta evita dos
      // sesiones ABIERTA simultáneas de la misma caja ante una posible condición de carrera.
      if (String(e.message || '').includes('UNIQUE') || String(e.message || '').includes('constraint')) {
        throw new ErrorApi(409, 'CAJA_YA_ABIERTA', 'Esta caja ya tiene una sesión abierta');
      }
      throw e;
    }

    const sesion = await obtener('SELECT * FROM sesiones_caja WHERE id = ?', [sesionId]);
    res.status(201).json({
      datos: { sesionId, cajaId: caja.id, sedeId, fondoInicial, abiertaEn: sesion.abierta_en },
    });
  } catch (e) { next(e); }
});

// Resuelve la sesión de caja objetivo para rutas que aceptan `sesionId` opcional (default: la
// sesión abierta de la sede de contexto). No es middleware porque solo algunas rutas lo usan.
const resolverSesionContexto = async (req, sesionIdQuery) => {
  if (sesionIdQuery) {
    const sesion = await obtener('SELECT * FROM sesiones_caja WHERE id = ?', [Number(sesionIdQuery)]);
    if (!sesion) throw new ErrorApi(404, 'SESION_NO_EXISTE', 'La sesión de caja no existe');
    soloPropiaSesionOCaja(sesion, req);
    return sesion;
  }
  const sedeId = req.usuario.rol === 'administrador'
    ? Number(req.query.sedeId ?? req.body?.sedeId)
    : req.usuario.sedeActivaId;
  if (!sedeId) throw new ErrorApi(409, 'SEDE_NO_SELECCIONADA', 'Debes seleccionar una sede activa o indicar sesionId');
  const caja = await obtener('SELECT * FROM cajas WHERE sede_id = ? AND activa = 1 ORDER BY id LIMIT 1', [sedeId]);
  if (!caja) throw new ErrorApi(404, 'CAJA_NO_EXISTE', 'No existe una caja activa en esta sede');
  const sesion = await obtener('SELECT * FROM sesiones_caja WHERE caja_id = ? AND estado = ?', [caja.id, 'ABIERTA']);
  if (!sesion) throw new ErrorApi(409, 'SIN_CAJA_ABIERTA', 'No hay una caja abierta en esta sede');
  return sesion;
};

// GET /api/admin/caja/movimientos
router.get('/movimientos', async (req, res, next) => {
  try {
    const sesion = await resolverSesionContexto(req, req.query.sesionId);

    const { tipo, categoria, desde, hasta } = req.query;
    const limite = aEnteroPositivo(req.query.limite, 'limite', { defecto: 20, min: 1, max: 100 });
    const pagina = aEnteroPositivo(req.query.pagina, 'pagina', { defecto: 1, min: 1 });

    const condiciones = ['sesion_caja_id = ?'];
    const params = [sesion.id];
    if (tipo) { condiciones.push('tipo = ?'); params.push(String(tipo)); }
    if (categoria) { condiciones.push('categoria = ?'); params.push(String(categoria)); }
    if (desde) { condiciones.push('date(creado_en) >= date(?)'); params.push(String(desde)); }
    if (hasta) { condiciones.push('date(creado_en) <= date(?)'); params.push(String(hasta)); }
    const donde = `WHERE ${condiciones.join(' AND ')}`;

    const { total } = await obtener(`SELECT COUNT(*) AS total FROM movimientos_caja ${donde}`, params);
    const datos = await listar(
      `SELECT * FROM movimientos_caja ${donde} ORDER BY creado_en DESC LIMIT ? OFFSET ?`,
      [...params, limite, (pagina - 1) * limite]);
    res.json({ datos, meta: { total, pagina, limite } });
  } catch (e) { next(e); }
});

// POST /api/admin/caja/movimientos
router.post('/movimientos', requerirSedeDelContexto, requerirCajaAbierta, async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!['INGRESO', 'RETIRO'].includes(b.tipo)) throw validacion('tipo debe ser INGRESO o RETIRO');
    if (!['REINTEGRO', 'GASTO_OPERATIVO', 'RETIRO_ADMINISTRATIVO', 'OTRO'].includes(b.categoria)) {
      throw validacion('categoria inválida');
    }
    const valor = Number(b.valor);
    if (!Number.isInteger(valor) || valor <= 0) throw validacion('valor debe ser un entero positivo');
    const descripcion = b.descripcion && typeof b.descripcion === 'string' ? b.descripcion.trim() : '';
    if (!descripcion || descripcion.length > 300) throw validacion('descripcion es obligatoria (máx. 300 caracteres)');

    const { id } = await ejecutar(
      `INSERT INTO movimientos_caja (sesion_caja_id, tipo, categoria, valor, descripcion, usuario_admin_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.sesionCaja.id, b.tipo, b.categoria, valor, descripcion, req.usuario.id]);

    const movimiento = await obtener('SELECT * FROM movimientos_caja WHERE id = ?', [id]);
    res.status(201).json({ datos: movimiento });
  } catch (e) { next(e); }
});

// GET /api/admin/caja/ventas
router.get('/ventas', async (req, res, next) => {
  try {
    const sesion = await resolverSesionContexto(req, req.query.sesionId);

    const ventas = await listar(
      `SELECT id, numero_comprobante, total, estado, creado_en FROM ventas WHERE sesion_caja_id = ? ORDER BY creado_en DESC`,
      [sesion.id]);
    const datos = [];
    for (const v of ventas) {
      const pagos = await listar(
        `SELECT mp.nombre AS medio_pago_nombre, vp.valor FROM venta_pagos vp
         JOIN medios_pago mp ON mp.id = vp.medio_pago_id WHERE vp.venta_id = ?`, [v.id]);
      datos.push({
        ventaId: v.id,
        numeroComprobante: v.numero_comprobante,
        total: v.total,
        estado: v.estado,
        pagos: pagos.map((p) => ({ medioPagoNombre: p.medio_pago_nombre, valor: p.valor })),
        creadoEn: v.creado_en,
      });
    }
    res.json({ datos });
  } catch (e) { next(e); }
});

// Lee el detalle completo (con denominaciones) de un arqueo ya existente.
const leerArqueoCompleto = async (arqueoId) => {
  const arqueo = await obtener('SELECT * FROM arqueos_caja WHERE id = ?', [arqueoId]);
  if (!arqueo) return null;
  const denominaciones = await listar('SELECT * FROM arqueo_denominaciones WHERE arqueo_id = ? ORDER BY denominacion DESC', [arqueoId]);
  return { ...arqueo, denominaciones };
};

// POST /api/admin/caja/arqueo
router.post('/arqueo', async (req, res, next) => {
  try {
    const b = req.body || {};
    const sesionId = b.sesionId ? Number(b.sesionId) : (await resolverSesionContexto(req, null)).id;
    const sesion = await obtener('SELECT * FROM sesiones_caja WHERE id = ?', [sesionId]);
    if (!sesion) throw new ErrorApi(404, 'SESION_NO_EXISTE', 'La sesión de caja no existe');
    soloPropiaSesionOCaja(sesion, req);
    if (sesion.estado !== 'ABIERTA') throw new ErrorApi(409, 'SESION_NO_ABIERTA', 'La sesión de caja no está abierta');

    let denominacionesBody = null;
    let efectivoContado;
    if (Array.isArray(b.denominaciones) && b.denominaciones.length) {
      denominacionesBody = b.denominaciones.map((d) => {
        const denominacion = Number(d.denominacion);
        const cantidad = Number(d.cantidad);
        if (!DENOMINACIONES.includes(denominacion)) throw validacion(`La denominación ${d.denominacion} no es válida`);
        if (!Number.isInteger(cantidad) || cantidad < 0) throw validacion('cantidad debe ser un entero >= 0');
        return { denominacion, cantidad, subtotal: denominacion * cantidad };
      });
      efectivoContado = denominacionesBody.reduce((acc, d) => acc + d.subtotal, 0);
    } else if (b.efectivoContado !== undefined) {
      efectivoContado = Number(b.efectivoContado);
      if (!Number.isInteger(efectivoContado) || efectivoContado < 0) throw validacion('efectivoContado debe ser un entero >= 0');
    } else {
      throw validacion('Debes enviar denominaciones o efectivoContado');
    }

    const totales = await calcularTotalesSesion(sesionId);
    const efectivoEsperado = totales.efectivoEsperado;
    const diferencia = efectivoContado - efectivoEsperado;
    const estado = diferencia === 0 ? 'CUADRADO' : diferencia > 0 ? 'SOBRANTE' : 'FALTANTE';
    const observaciones = textoOpcional(b.observaciones, 'observaciones', 500);

    const existente = await obtener('SELECT * FROM arqueos_caja WHERE sesion_caja_id = ?', [sesionId]);

    await ejecutar('BEGIN');
    try {
      let arqueoId;
      if (existente) {
        await ejecutar(
          `UPDATE arqueos_caja SET efectivo_esperado = ?, efectivo_contado = ?, diferencia = ?, estado = ?, observaciones = ? WHERE id = ?`,
          [efectivoEsperado, efectivoContado, diferencia, estado, observaciones, existente.id]);
        arqueoId = existente.id;
        await ejecutar('DELETE FROM arqueo_denominaciones WHERE arqueo_id = ?', [arqueoId]);
      } else {
        const resultado = await ejecutar(
          `INSERT INTO arqueos_caja (sesion_caja_id, efectivo_esperado, efectivo_contado, diferencia, estado, observaciones)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [sesionId, efectivoEsperado, efectivoContado, diferencia, estado, observaciones]);
        arqueoId = resultado.id;
      }
      if (denominacionesBody) {
        for (const d of denominacionesBody) {
          await ejecutar(
            'INSERT INTO arqueo_denominaciones (arqueo_id, denominacion, cantidad, subtotal) VALUES (?, ?, ?, ?)',
            [arqueoId, d.denominacion, d.cantidad, d.subtotal]);
        }
      }
      await ejecutar('COMMIT');
      res.status(existente ? 200 : 201).json({ datos: await leerArqueoCompleto(arqueoId) });
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }
  } catch (e) { next(e); }
});

// POST /api/admin/caja/cerrar
router.post('/cerrar', async (req, res, next) => {
  try {
    const b = req.body || {};
    const sesionId = b.sesionId ? Number(b.sesionId) : (await resolverSesionContexto(req, null)).id;
    const sesion = await obtener('SELECT * FROM sesiones_caja WHERE id = ?', [sesionId]);
    if (!sesion) throw new ErrorApi(404, 'SESION_NO_EXISTE', 'La sesión de caja no existe');
    soloPropiaSesionOCaja(sesion, req);
    if (sesion.estado !== 'ABIERTA') throw new ErrorApi(409, 'SESION_YA_CERRADA', 'La sesión de caja ya está cerrada');

    const arqueo = await obtener('SELECT * FROM arqueos_caja WHERE sesion_caja_id = ?', [sesionId]);
    if (!arqueo) throw new ErrorApi(409, 'ARQUEO_REQUERIDO', 'Debes realizar el arqueo de caja antes de cerrar la sesión');

    const totales = await calcularTotalesSesion(sesionId);

    await ejecutar('BEGIN');
    try {
      await ejecutar(
        `UPDATE sesiones_caja SET
          estado = 'CERRADA', cerrado_por_id = ?, cerrada_en = datetime('now'),
          total_ventas_snapshot = ?, total_efectivo_snapshot = ?, total_transferencia_snapshot = ?,
          total_tarjeta_snapshot = ?, total_addi_snapshot = ?, total_ingresos_snapshot = ?, total_retiros_snapshot = ?,
          efectivo_esperado_snapshot = ?
         WHERE id = ?`,
        [req.usuario.id, totales.totalVentas, totales.totalEfectivo, totales.totalTransferencia,
          totales.totalTarjeta, totales.totalAddi, totales.totalIngresos, totales.totalRetiros, totales.efectivoEsperado, sesionId]);
      await ejecutar('COMMIT');
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }

    const sesionCerrada = await obtener('SELECT * FROM sesiones_caja WHERE id = ?', [sesionId]);
    res.json({ datos: { ...sesionCerrada, arqueo: await leerArqueoCompleto(arqueo.id) } });
  } catch (e) { next(e); }
});

// GET /api/admin/caja/historial
router.get('/historial', async (req, res, next) => {
  try {
    const limite = aEnteroPositivo(req.query.limite, 'limite', { defecto: 20, min: 1, max: 100 });
    const pagina = aEnteroPositivo(req.query.pagina, 'pagina', { defecto: 1, min: 1 });

    const condiciones = [`sc.estado = 'CERRADA'`];
    const params = [];

    const sedeId = req.usuario.rol === 'administrador' ? (req.query.sedeId ? Number(req.query.sedeId) : null) : req.usuario.sedeActivaId;
    if (sedeId) { condiciones.push('sc.sede_id = ?'); params.push(sedeId); }
    if (req.query.usuarioId) { condiciones.push('sc.cerrado_por_id = ?'); params.push(Number(req.query.usuarioId)); }
    if (req.query.desde) { condiciones.push('date(sc.cerrada_en) >= date(?)'); params.push(String(req.query.desde)); }
    if (req.query.hasta) { condiciones.push('date(sc.cerrada_en) <= date(?)'); params.push(String(req.query.hasta)); }
    if (req.query.estado) { condiciones.push('ac.estado = ?'); params.push(String(req.query.estado)); }

    const donde = `WHERE ${condiciones.join(' AND ')}`;
    const { total } = await obtener(
      `SELECT COUNT(*) AS total FROM sesiones_caja sc LEFT JOIN arqueos_caja ac ON ac.sesion_caja_id = sc.id ${donde}`, params);
    const datos = await listar(
      `SELECT sc.*, ac.estado AS arqueo_estado, ac.diferencia AS arqueo_diferencia
       FROM sesiones_caja sc LEFT JOIN arqueos_caja ac ON ac.sesion_caja_id = sc.id ${donde}
       ORDER BY sc.cerrada_en DESC LIMIT ? OFFSET ?`,
      [...params, limite, (pagina - 1) * limite]);
    res.json({ datos, meta: { total, pagina, limite } });
  } catch (e) { next(e); }
});

// GET /api/admin/caja/historial/:id
router.get('/historial/:id', async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const sesion = await obtener('SELECT * FROM sesiones_caja WHERE id = ?', [id]);
    if (!sesion) throw new ErrorApi(404, 'SESION_NO_EXISTE', 'La sesión de caja no existe');
    soloPropiaSesionOCaja(sesion, req);

    const movimientos = await listar('SELECT * FROM movimientos_caja WHERE sesion_caja_id = ? ORDER BY creado_en', [id]);
    const ventas = await listar(
      `SELECT id, numero_comprobante, total, estado, creado_en FROM ventas WHERE sesion_caja_id = ? ORDER BY creado_en`, [id]);
    const arqueo = await obtener('SELECT * FROM arqueos_caja WHERE sesion_caja_id = ?', [id]);
    const denominaciones = arqueo ? await listar('SELECT * FROM arqueo_denominaciones WHERE arqueo_id = ? ORDER BY denominacion DESC', [arqueo.id]) : [];

    res.json({ datos: { ...sesion, movimientos, ventas, arqueo: arqueo ? { ...arqueo, denominaciones } : null } });
  } catch (e) { next(e); }
});

module.exports = router;
