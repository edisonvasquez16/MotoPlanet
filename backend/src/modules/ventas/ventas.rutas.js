const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { validacion, esFechaIso, aEnteroPositivo, textoRequerido, decimalOpcional } = require('../../shared/validacion');
const { ErrorApi, noEncontrado } = require('../../shared/errores');
const { calcularDesgloseIva } = require('../../shared/precios');
const { idValido } = require('../admin/crud');
const { soloAdmin, requerirSedeDelContexto, soloPropiaVentaOSede } = require('../admin/autorizacion');
const { requerirCajaAbierta } = require('../caja/caja.autorizacion');

const router = Router();

// Recalcula `disponible = 0` cuando el inventario consolidado (todas las sedes) de la variante/color/
// producto más específico llega a 0. No se automatiza a 1 (eso sigue siendo decisión manual del admin).
const recalcularDisponibilidad = async ({ productoId, productoColorId, productoVarianteId }) => {
  if (productoVarianteId) {
    const { total } = await obtener('SELECT COALESCE(SUM(cantidad), 0) AS total FROM inventario WHERE producto_variante_id = ?', [productoVarianteId]);
    if (total <= 0) await ejecutar('UPDATE producto_variantes SET disponible = 0 WHERE id = ?', [productoVarianteId]);
  } else if (productoColorId) {
    // producto_colores no tiene campo `disponible` propio (solo `activo`, gestionado por admin);
    // no se automatiza nada a este nivel, la variante específica ya cubre el caso de agotado.
  } else if (productoId) {
    const { total } = await obtener('SELECT COALESCE(SUM(cantidad), 0) AS total FROM inventario WHERE producto_id = ?', [productoId]);
    if (total <= 0) await ejecutar('UPDATE productos SET disponible = 0 WHERE id = ?', [productoId]);
  }
};

// Busca la fila de inventario más específica disponible para una sede (variante > color > producto).
const buscarInventario = async (sedeId, { productoId, productoColorId, productoVarianteId }) => {
  if (productoVarianteId) return obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_variante_id = ?', [sedeId, productoVarianteId]);
  if (productoColorId) return obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_color_id = ?', [sedeId, productoColorId]);
  return obtener('SELECT * FROM inventario WHERE sede_id = ? AND producto_id = ?', [sedeId, productoId]);
};

// Resuelve el precio_costo vigente (variante si tiene propio, si no hereda del producto) para
// guardarlo como costo histórico INMUTABLE en venta_items.costo_unitario.
const resolverCostoVigente = async ({ productoId, productoVarianteId }) => {
  const producto = await obtener('SELECT precio_costo FROM productos WHERE id = ?', [productoId]);
  if (productoVarianteId) {
    const variante = await obtener('SELECT precio_costo FROM producto_variantes WHERE id = ?', [productoVarianteId]);
    if (variante?.precio_costo != null) return variante.precio_costo;
  }
  return producto?.precio_costo ?? null;
};

// Genera el próximo consecutivo de comprobante para una sede, dentro de la transacción activa.
const generarNumeroComprobante = async (sedeId) => {
  await ejecutar('INSERT OR IGNORE INTO contadores_comprobante (sede_id, ultimo_numero) VALUES (?, 0)', [sedeId]);
  await ejecutar('UPDATE contadores_comprobante SET ultimo_numero = ultimo_numero + 1 WHERE sede_id = ?', [sedeId]);
  const { ultimo_numero: numero } = await obtener('SELECT ultimo_numero FROM contadores_comprobante WHERE sede_id = ?', [sedeId]);
  return `V-${sedeId}-${String(numero).padStart(6, '0')}`;
};

const releerVentaCompleta = async (ventaId) => {
  const venta = await obtener(
    `SELECT v.*, ua.nombre AS atendido_por_nombre FROM ventas v
     LEFT JOIN usuarios_admin ua ON ua.id = v.atendido_por_id WHERE v.id = ?`, [ventaId]);
  if (!venta) return null;
  const items = await listar(
    `SELECT vi.*, p.nombre AS producto_nombre,
            -- Color/talla reales del ítem vendido (NULL si el producto no varía, ej. color
            -- implícito "Único" o servicio sin color/color_id). Se filtra el nombre "Único"
            -- para no mostrarlo como característica, igual que el criterio usado al armar el carrito.
            CASE WHEN co.slug = 'unico' THEN NULL ELSE co.nombre END AS color_nombre,
            pv.talla AS talla,
            (SELECT COALESCE(SUM(di.cantidad), 0) FROM devolucion_items di
             JOIN devoluciones d ON d.id = di.devolucion_id WHERE di.venta_item_id = vi.id) AS cantidad_devuelta
     FROM venta_items vi
     JOIN productos p ON p.id = vi.producto_id
     LEFT JOIN producto_colores pc ON pc.id = vi.producto_color_id
     LEFT JOIN colores co ON co.id = pc.color_id
     LEFT JOIN producto_variantes pv ON pv.id = vi.producto_variante_id
     WHERE vi.venta_id = ?`, [ventaId]);
  const pagos = await listar(
    `SELECT vp.*, mp.nombre AS medio_pago_nombre FROM venta_pagos vp
     JOIN medios_pago mp ON mp.id = vp.medio_pago_id WHERE vp.venta_id = ?`, [ventaId]);
  const creditosAplicados = await listar(
    `SELECT vca.*, cc.valor AS credito_valor FROM venta_creditos_aplicados vca
     JOIN creditos_cliente cc ON cc.id = vca.credito_id WHERE vca.venta_id = ?`, [ventaId]);
  return { ...venta, items, pagos, creditosAplicados };
};

// POST /api/admin/ventas — "Confirmar venta": registro administrativo RETROACTIVO de una venta
// ya acordada por WhatsApp o en tienda física. NO es un checkout en línea: no existe ningún
// camino público que dispare la creación de una fila en `ventas`. Por defecto se bloquea si no
// hay inventario suficiente (evita dejar `inventario.cantidad` negativo, protegido también por CHECK).
router.post('/', requerirSedeDelContexto, requerirCajaAbierta, async (req, res, next) => {
  try {
    const b = req.body || {};
    const sedeId = req.sedeContextoId;

    const canal = b.canal ?? 'TIENDA';
    if (!['TIENDA', 'WEB'].includes(canal)) throw validacion('canal debe ser TIENDA o WEB');

    const clienteId = b.clienteId ? Number(b.clienteId) : null;
    const clienteOcasional = b.clienteOcasional && typeof b.clienteOcasional === 'object' ? b.clienteOcasional : null;
    if (clienteId && clienteOcasional) throw validacion('clienteId y clienteOcasional son mutuamente excluyentes');
    if (clienteId && !(await obtener('SELECT id FROM contactos WHERE id = ?', [clienteId]))) {
      throw new ErrorApi(404, 'CLIENTE_NO_EXISTE', 'El cliente no existe');
    }
    const clienteOcasionalNombre = clienteOcasional ? textoRequerido(clienteOcasional.nombre, 'clienteOcasional.nombre', 150) : null;
    const clienteOcasionalTelefono = clienteOcasional && clienteOcasional.telefono ? String(clienteOcasional.telefono).trim().slice(0, 30) : null;

    // atendidoPorId: quien atendió comercialmente al cliente (puede diferir de req.usuario.id,
    // que es quien confirma la venta). Opcional: si no se envía, queda NULL (no se defaultea
    // al usuario que confirma, porque eso ya queda registrado en usuario_admin_id; el frontend
    // puede preseleccionarlo con el usuario actual, pero es una decisión de UI, no del backend).
    const atendidoPorId = b.atendidoPorId ? Number(b.atendidoPorId) : null;
    if (atendidoPorId !== null) {
      if (!Number.isInteger(atendidoPorId) || atendidoPorId < 1) throw validacion('atendidoPorId inválido');
      const atendio = await obtener('SELECT id FROM usuarios_admin WHERE id = ? AND activo = 1', [atendidoPorId]);
      if (!atendio) throw new ErrorApi(404, 'ATENDIO_NO_EXISTE', 'El usuario que atendió no existe o no está activo');
    }

    // Snapshot de tienda: se consulta UNA sola vez, se usa tanto para la configuración de IVA
    // (abajo) como luego para los datos de la factura (tienda_*_snapshot).
    const tienda = await obtener('SELECT nombre, nit, razon_social, direccion, calcula_iva, iva_porcentaje_general FROM tienda WHERE id = 1');
    const ivaActivo = Boolean(tienda?.calcula_iva);

    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50) throw validacion('items debe ser una lista de 1 a 50 elementos');
    const items = b.items.map((it) => {
      const productoId = Number(it.productoId);
      const productoColorId = it.productoColorId ? Number(it.productoColorId) : null;
      const productoVarianteId = it.productoVarianteId ? Number(it.productoVarianteId) : null;
      const cantidad = Number(it.cantidad);
      const precioUnitario = Number(it.precioUnitario);
      const descuentoUnitario = it.descuentoUnitario !== undefined ? Number(it.descuentoUnitario) : 0;
      if (!Number.isInteger(productoId) || productoId < 1) throw validacion('productoId inválido');
      if (!Number.isInteger(cantidad) || cantidad < 1) throw validacion('cantidad debe ser un entero positivo');
      if (!Number.isInteger(precioUnitario) || precioUnitario < 0) throw validacion('precioUnitario debe ser un entero >= 0');
      if (!Number.isInteger(descuentoUnitario) || descuentoUnitario < 0 || descuentoUnitario > precioUnitario) {
        throw validacion('descuentoUnitario debe ser un entero >= 0 y no mayor al precio unitario');
      }
      // ivaPorcentaje: opcional por item. Si la tienda no calcula IVA, se ignora cualquier valor
      // enviado (el precio NUNCA cambia, solo se guarda el desglose informativo si aplica).
      const ivaPorcentajeEnviado = decimalOpcional(it.ivaPorcentaje, 'ivaPorcentaje', 0, 100);
      const ivaPorcentaje = ivaActivo ? (ivaPorcentajeEnviado ?? tienda?.iva_porcentaje_general ?? null) : null;
      return { productoId, productoColorId, productoVarianteId, cantidad, precioUnitario, descuentoUnitario, ivaPorcentaje };
    });

    for (const it of items) {
      const prod = await obtener('SELECT id, es_servicio, nombre FROM productos WHERE id = ?', [it.productoId]);
      if (!prod) throw new ErrorApi(404, 'PRODUCTO_NO_EXISTE', 'Un producto del item no existe');
      it.esServicio = Boolean(prod.es_servicio);
      it.productoNombre = prod.nombre;
    }

    if (b.pagos !== undefined && !Array.isArray(b.pagos)) throw validacion('pagos debe ser una lista');
    const pagosBody = Array.isArray(b.pagos) ? b.pagos : [];
    const pagos = pagosBody.map((p) => {
      const medioPagoId = Number(p.medioPagoId);
      const valor = Number(p.valor);
      if (!Number.isInteger(medioPagoId) || medioPagoId < 1) throw validacion('medioPagoId inválido');
      if (!Number.isInteger(valor) || valor <= 0) throw validacion('valor del pago debe ser un entero positivo');
      const referencia = p.referencia !== undefined && p.referencia !== null ? String(p.referencia).trim() : '';
      return { medioPagoId, valor, referencia: referencia || null };
    });
    for (const p of pagos) {
      const medioPago = await obtener('SELECT id, nombre, requiere_referencia FROM medios_pago WHERE id = ?', [p.medioPagoId]);
      if (!medioPago) throw validacion('Un medio de pago no existe');
      if (medioPago.requiere_referencia) {
        if (!p.referencia || p.referencia.length > 100) {
          throw validacion(`El medio de pago "${medioPago.nombre}" requiere una referencia (máx. 100 caracteres)`);
        }
      }
    }

    const total = items.reduce((acc, it) => acc + it.cantidad * (it.precioUnitario - it.descuentoUnitario), 0);
    const totalPagos = pagos.reduce((acc, p) => acc + p.valor, 0);

    // Créditos de cliente aplicados como "pago" adicional (canje de devoluciones previas).
    const creditosBody = Array.isArray(b.creditosAplicados) ? b.creditosAplicados : [];
    if (creditosBody.length && !clienteId) {
      throw validacion('El canje de crédito exige un cliente registrado');
    }
    const creditosAplicados = [];
    for (const c of creditosBody) {
      const creditoId = Number(c.creditoId);
      const valorAplicado = Number(c.valorAplicado);
      if (!Number.isInteger(creditoId) || creditoId < 1) throw validacion('creditoId inválido');
      if (!Number.isInteger(valorAplicado) || valorAplicado <= 0) throw validacion('valorAplicado debe ser un entero positivo');
      const credito = await obtener('SELECT * FROM creditos_cliente WHERE id = ?', [creditoId]);
      if (!credito) throw new ErrorApi(404, 'CREDITO_NO_EXISTE', 'El crédito no existe');
      if (credito.contacto_id !== clienteId) throw new ErrorApi(409, 'CREDITO_NO_PERTENECE', 'El crédito no pertenece a este cliente');
      if (credito.estado !== 'DISPONIBLE') throw new ErrorApi(409, 'CREDITO_NO_DISPONIBLE', 'El crédito no está disponible');
      if (valorAplicado > credito.valor_disponible) {
        throw new ErrorApi(422, 'CREDITO_INSUFICIENTE', 'El valor aplicado excede el saldo disponible del crédito');
      }
      creditosAplicados.push({ creditoId, valorAplicado, credito });
    }
    const totalCreditos = creditosAplicados.reduce((acc, c) => acc + c.valorAplicado, 0);

    if (!pagos.length && !creditosAplicados.length) {
      throw validacion('Debes indicar al menos un medio de pago o un crédito aplicado');
    }

    if (totalPagos + totalCreditos !== total) throw new ErrorApi(422, 'PAGOS_NO_CUADRAN', 'La suma de los pagos no coincide con el total de la venta');

    await ejecutar('BEGIN');
    try {
      // Verifica inventario suficiente ANTES de descontar (bloquea toda la venta si falta stock).
      // Los items de productos servicio no manejan inventario: siempre se consideran disponibles.
      for (const it of items) {
        if (it.esServicio) continue;
        const inv = await buscarInventario(sedeId, it);
        if (!inv || inv.cantidad < it.cantidad) {
          throw new ErrorApi(409, 'INVENTARIO_INSUFICIENTE', `No hay suficiente inventario para el producto "${it.productoNombre}" en esta sede`);
        }
      }

      const numeroComprobante = await generarNumeroComprobante(sedeId);

      const { id: ventaId } = await ejecutar(
        `INSERT INTO ventas (
          contacto_id, sede_id, usuario_admin_id, atendido_por_id, canal, estado, numero_comprobante, total,
          cliente_ocasional_nombre, cliente_ocasional_telefono,
          tienda_nombre_snapshot, tienda_nit_snapshot, tienda_razon_social_snapshot, tienda_direccion_snapshot,
          sesion_caja_id
        ) VALUES (?, ?, ?, ?, ?, 'CONFIRMADA', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [clienteId, sedeId, req.usuario.id, atendidoPorId, canal, numeroComprobante, total,
          clienteOcasionalNombre, clienteOcasionalTelefono,
          tienda?.nombre ?? null, tienda?.nit ?? null, tienda?.razon_social ?? null, tienda?.direccion ?? null,
          req.sesionCaja.id]);

      for (const it of items) {
        const costoUnitario = await resolverCostoVigente(it);
        const precioFinalLinea = it.cantidad * (it.precioUnitario - it.descuentoUnitario);
        const { iva: ivaValor, base: baseGravable } = calcularDesgloseIva(precioFinalLinea, it.ivaPorcentaje);
        await ejecutar(
          `INSERT INTO venta_items (venta_id, producto_id, producto_color_id, producto_variante_id, cantidad, precio_unitario, descuento_unitario, costo_unitario, iva_porcentaje, base_gravable, iva_valor)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [ventaId, it.productoId, it.productoColorId, it.productoVarianteId, it.cantidad, it.precioUnitario, it.descuentoUnitario, costoUnitario,
            it.ivaPorcentaje ?? null, it.ivaPorcentaje != null ? baseGravable : null, it.ivaPorcentaje != null ? ivaValor : null]);

        // Los items de productos servicio no tocan inventario (siempre disponibles, sin stock).
        if (it.esServicio) continue;

        const inv = await buscarInventario(sedeId, it);
        await ejecutar('UPDATE inventario SET cantidad = cantidad - ? WHERE id = ?', [it.cantidad, inv.id]);
        await ejecutar(
          `INSERT INTO movimientos_inventario (inventario_id, tipo, cantidad, motivo, usuario_admin_id) VALUES (?, 'salida', ?, 'Venta confirmada', ?)`,
          [inv.id, it.cantidad, req.usuario.id]);

        await recalcularDisponibilidad(it);
      }

      for (const p of pagos) {
        await ejecutar('INSERT INTO venta_pagos (venta_id, medio_pago_id, valor, referencia) VALUES (?, ?, ?, ?)', [ventaId, p.medioPagoId, p.valor, p.referencia]);
      }

      for (const c of creditosAplicados) {
        await ejecutar(
          `UPDATE creditos_cliente SET valor_disponible = valor_disponible - ?,
           estado = CASE WHEN valor_disponible - ? <= 0 THEN 'USADO' ELSE 'DISPONIBLE' END WHERE id = ?`,
          [c.valorAplicado, c.valorAplicado, c.creditoId]);
        await ejecutar(
          'INSERT INTO venta_creditos_aplicados (venta_id, credito_id, valor_aplicado) VALUES (?, ?, ?)',
          [ventaId, c.creditoId, c.valorAplicado]);
      }

      // Transición automática del contacto asociado (si existe) a VENTA_CONCRETADA.
      // Se marca aunque el contacto ya estuviera en un estado final distinto (NO_CONCRETADA):
      // el plan permite retomar y concretar una venta sobre un contacto previamente cerrado.
      // Si ya estaba en VENTA_CONCRETADA (reventa sobre el mismo contacto), no se re-inserta el historial.
      if (clienteId) {
        const contactoActual = await obtener('SELECT estado FROM contactos WHERE id = ?', [clienteId]);
        if (contactoActual && contactoActual.estado !== 'VENTA_CONCRETADA') {
          await ejecutar('UPDATE contactos SET estado = ? WHERE id = ?', ['VENTA_CONCRETADA', clienteId]);
          await ejecutar(
            'INSERT INTO contacto_historial (contacto_id, estado_anterior, estado_nuevo, comentario, usuario_admin_id) VALUES (?, ?, ?, ?, ?)',
            [clienteId, contactoActual.estado, 'VENTA_CONCRETADA', 'Venta confirmada automáticamente al generar la factura', req.usuario.id]);
        }
      }

      await ejecutar('COMMIT');
      res.status(201).json({ datos: await releerVentaCompleta(ventaId) });
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }
  } catch (e) { next(e); }
});

router.get('/', async (req, res, next) => {
  try {
    const { vendedorId, atendidoPorId, desde, hasta, canal, estado, medioPagoId, clienteId, numeroComprobante } = req.query;
    const limite = aEnteroPositivo(req.query.limite, 'limite', { defecto: 20, min: 1, max: 100 });
    const pagina = aEnteroPositivo(req.query.pagina, 'pagina', { defecto: 1, min: 1 });

    const sedeId = req.usuario.rol === 'administrador'
      ? (req.query.sedeId ? Number(req.query.sedeId) : null)
      : req.usuario.sedeActivaId;
    if (req.usuario.rol !== 'administrador' && !sedeId) throw new ErrorApi(409, 'SEDE_NO_SELECCIONADA', 'Debes seleccionar una sede activa');

    const condiciones = [];
    const params = [];
    if (sedeId) { condiciones.push('v.sede_id = ?'); params.push(sedeId); }
    if (vendedorId) { condiciones.push('v.usuario_admin_id = ?'); params.push(Number(vendedorId)); }
    if (atendidoPorId) { condiciones.push('v.atendido_por_id = ?'); params.push(Number(atendidoPorId)); }
    if (desde) { condiciones.push('date(v.fecha) >= date(?)'); params.push(String(desde)); }
    if (hasta) { condiciones.push('date(v.fecha) <= date(?)'); params.push(String(hasta)); }
    if (canal) { condiciones.push('v.canal = ?'); params.push(String(canal)); }
    if (estado) { condiciones.push('v.estado = ?'); params.push(String(estado)); }
    if (clienteId) { condiciones.push('v.contacto_id = ?'); params.push(Number(clienteId)); }
    if (numeroComprobante) { condiciones.push('v.numero_comprobante LIKE ?'); params.push(`%${String(numeroComprobante)}%`); }
    if (medioPagoId) {
      condiciones.push('EXISTS (SELECT 1 FROM venta_pagos vp WHERE vp.venta_id = v.id AND vp.medio_pago_id = ?)');
      params.push(Number(medioPagoId));
    }
    const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const { total } = await obtener(`SELECT COUNT(*) AS total FROM ventas v ${donde}`, params);
    const datos = await listar(
      `SELECT v.*, s.nombre AS sede_nombre, ua.nombre AS atendido_por_nombre,
              (SELECT COUNT(*) FROM venta_items vi WHERE vi.venta_id = v.id) AS total_items
       FROM ventas v JOIN sedes s ON s.id = v.sede_id LEFT JOIN usuarios_admin ua ON ua.id = v.atendido_por_id ${donde}
       ORDER BY v.creado_en DESC LIMIT ? OFFSET ?`,
      [...params, limite, (pagina - 1) * limite]);
    res.json({ datos, meta: { total, pagina, limite, totalPaginas: Math.ceil(total / limite) } });
  } catch (e) { next(e); }
});

// GET /api/admin/ventas/rentabilidad — Utilidad y margen agregados, calculados SIEMPRE con el
// costo histórico guardado en venta_items.costo_unitario (NUNCA con el precio_costo actual del
// producto, que pudo cambiar después de la venta).
router.get('/rentabilidad', async (req, res, next) => {
  try {
    const { desde, hasta, sedeId } = req.query;
    const condiciones = [];
    const params = [];
    if (desde) { condiciones.push('date(v.fecha) >= date(?)'); params.push(String(desde)); }
    if (hasta) { condiciones.push('date(v.fecha) <= date(?)'); params.push(String(hasta)); }
    if (sedeId) { condiciones.push('v.sede_id = ?'); params.push(Number(sedeId)); }
    const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const porProducto = await listar(
      `SELECT vi.producto_id, p.nombre AS producto_nombre,
              SUM(vi.cantidad) AS cantidad_vendida,
              SUM(vi.cantidad * vi.precio_unitario) AS ingresos,
              SUM(vi.cantidad * COALESCE(vi.costo_unitario, 0)) AS costos,
              SUM(vi.cantidad * (vi.precio_unitario - COALESCE(vi.costo_unitario, 0))) AS utilidad_total,
              SUM(CASE WHEN vi.costo_unitario IS NULL THEN 1 ELSE 0 END) AS items_sin_costo
       FROM venta_items vi
       JOIN ventas v ON v.id = vi.venta_id
       JOIN productos p ON p.id = vi.producto_id
       ${donde}
       GROUP BY vi.producto_id, p.nombre
       ORDER BY utilidad_total DESC`, params);

    // Margen promedio ponderado por producto = utilidad_total / ingresos * 100 (null si ingresos = 0)
    const datos = porProducto.map((f) => ({
      productoId: f.producto_id,
      productoNombre: f.producto_nombre,
      cantidadVendida: f.cantidad_vendida,
      ingresos: f.ingresos,
      costos: f.costos,
      utilidadTotal: f.utilidad_total,
      margenPromedio: f.ingresos > 0 ? Math.round((f.utilidad_total / f.ingresos) * 1000) / 10 : null,
      itemsSinCosto: f.items_sin_costo,
    }));

    const totales = datos.reduce((acc, d) => ({
      ingresos: acc.ingresos + d.ingresos,
      costos: acc.costos + d.costos,
      utilidadTotal: acc.utilidadTotal + d.utilidadTotal,
      cantidadVendida: acc.cantidadVendida + d.cantidadVendida,
    }), { ingresos: 0, costos: 0, utilidadTotal: 0, cantidadVendida: 0 });
    const margenPromedioGlobal = totales.ingresos > 0 ? Math.round((totales.utilidadTotal / totales.ingresos) * 1000) / 10 : null;

    res.json({ datos: { porProducto: datos, totales: { ...totales, margenPromedio: margenPromedioGlobal } } });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const venta = await releerVentaCompleta(id);
    if (!venta) throw new ErrorApi(404, 'VENTA_NO_EXISTE', 'La venta no existe');
    soloPropiaVentaOSede(venta, req);
    res.json({ datos: venta });
  } catch (e) { next(e); }
});

// POST /api/admin/ventas/:id/anular — solo administradores (restricción local, el montaje
// general del módulo permite admin y vendedor para las demás rutas).
router.post('/:id/anular', soloAdmin, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const venta = await obtener('SELECT * FROM ventas WHERE id = ?', [id]);
    if (!venta) throw new ErrorApi(404, 'VENTA_NO_EXISTE', 'La venta no existe');
    if (venta.estado === 'ANULADA') throw new ErrorApi(409, 'VENTA_YA_ANULADA', 'La venta ya está anulada');

    const motivo = req.body?.motivo;
    if (typeof motivo !== 'string' || motivo.trim().length < 10 || motivo.trim().length > 300) {
      throw validacion('motivo es obligatorio (entre 10 y 300 caracteres)');
    }

    const items = await listar(
      `SELECT vi.*, p.es_servicio FROM venta_items vi JOIN productos p ON p.id = vi.producto_id WHERE vi.venta_id = ?`, [id]);
    const creditosAplicados = await listar('SELECT * FROM venta_creditos_aplicados WHERE venta_id = ?', [id]);

    await ejecutar('BEGIN');
    try {
      for (const it of items) {
        if (it.es_servicio) continue;
        const inv = await buscarInventario(venta.sede_id, {
          productoId: it.producto_id, productoColorId: it.producto_color_id, productoVarianteId: it.producto_variante_id,
        });
        if (inv) {
          await ejecutar('UPDATE inventario SET cantidad = cantidad + ? WHERE id = ?', [it.cantidad, inv.id]);
          await ejecutar(
            `INSERT INTO movimientos_inventario (inventario_id, tipo, cantidad, motivo, usuario_admin_id) VALUES (?, 'entrada', ?, ?, ?)`,
            [inv.id, it.cantidad, `Anulación venta #${id}`, req.usuario.id]);
        }
      }
      for (const ca of creditosAplicados) {
        const credito = await obtener('SELECT * FROM creditos_cliente WHERE id = ?', [ca.credito_id]);
        if (credito) {
          const nuevoDisponible = credito.valor_disponible + ca.valor_aplicado;
          const nuevoEstado = credito.estado === 'USADO' ? 'DISPONIBLE' : credito.estado;
          await ejecutar(
            'UPDATE creditos_cliente SET valor_disponible = ?, estado = ? WHERE id = ?',
            [nuevoDisponible, nuevoEstado, ca.credito_id]);
        }
      }
      await ejecutar(
        `UPDATE ventas SET estado = 'ANULADA', motivo_anulacion = ?, anulado_por = ?, anulado_en = datetime('now') WHERE id = ?`,
        [motivo.trim(), req.usuario.id, id]);
      await ejecutar('COMMIT');
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }

    res.json({ datos: { id, estado: 'ANULADA' } });
  } catch (e) { next(e); }
});

// POST /api/admin/ventas/:id/devoluciones — solo administradores (restricción local).
router.post('/:id/devoluciones', soloAdmin, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const venta = await obtener('SELECT * FROM ventas WHERE id = ?', [id]);
    if (!venta) throw new ErrorApi(404, 'VENTA_NO_EXISTE', 'La venta no existe');
    if (venta.estado !== 'CONFIRMADA') throw validacion('Solo se pueden devolver ítems de ventas confirmadas');

    const motivo = textoRequerido(req.body?.motivo, 'motivo', 300);
    const itemsBody = req.body?.items;
    if (!Array.isArray(itemsBody) || !itemsBody.length) throw validacion('items debe ser una lista con al menos un elemento');

    // La devolución siempre genera un crédito de canje: exige un cliente registrado, ya sea
    // el que ya tenía la venta o uno indicado ahora (venta de cliente ocasional).
    const contactoIdBody = req.body?.contactoId ? Number(req.body.contactoId) : null;
    const contactoIdFinal = venta.contacto_id ?? contactoIdBody;
    if (!contactoIdFinal) {
      throw new ErrorApi(409, 'CLIENTE_REQUERIDO_PARA_CREDITO', 'Debes registrar al cliente antes de procesar esta devolución, ya que genera un crédito para canje');
    }
    if (contactoIdBody && !venta.contacto_id) {
      const contacto = await obtener('SELECT id FROM contactos WHERE id = ?', [contactoIdBody]);
      if (!contacto) throw new ErrorApi(404, 'CLIENTE_NO_EXISTE', 'El cliente no existe');
    }

    const items = [];
    for (const it of itemsBody) {
      const ventaItemId = Number(it.ventaItemId);
      const cantidad = Number(it.cantidad);
      if (!Number.isInteger(ventaItemId) || ventaItemId < 1) throw validacion('ventaItemId inválido');
      if (!Number.isInteger(cantidad) || cantidad < 1) throw validacion('cantidad debe ser un entero positivo');
      const ventaItem = await obtener(
        'SELECT vi.*, p.es_servicio FROM venta_items vi JOIN productos p ON p.id = vi.producto_id WHERE vi.id = ? AND vi.venta_id = ?', [ventaItemId, id]);
      if (!ventaItem) throw new ErrorApi(404, 'VENTA_ITEM_NO_EXISTE', 'El ítem de venta no existe');
      const { devuelta } = await obtener(
        `SELECT COALESCE(SUM(di.cantidad), 0) AS devuelta FROM devolucion_items di
         JOIN devoluciones d ON d.id = di.devolucion_id WHERE di.venta_item_id = ?`, [ventaItemId]);
      if (devuelta + cantidad > ventaItem.cantidad) {
        throw new ErrorApi(409, 'CANTIDAD_EXCEDE_VENDIDA', 'La cantidad a devolver excede la cantidad vendida disponible');
      }
      items.push({ ventaItem, cantidad });
    }

    await ejecutar('BEGIN');
    try {
      if (contactoIdBody && !venta.contacto_id) {
        await ejecutar('UPDATE ventas SET contacto_id = ? WHERE id = ?', [contactoIdBody, id]);
      }

      const { id: devolucionId } = await ejecutar(
        'INSERT INTO devoluciones (venta_id, usuario_admin_id, motivo) VALUES (?, ?, ?)', [id, req.usuario.id, motivo]);
      let valorCredito = 0;
      for (const { ventaItem, cantidad } of items) {
        await ejecutar('INSERT INTO devolucion_items (devolucion_id, venta_item_id, cantidad) VALUES (?, ?, ?)',
          [devolucionId, ventaItem.id, cantidad]);
        valorCredito += cantidad * (ventaItem.precio_unitario - (ventaItem.descuento_unitario ?? 0));
        if (ventaItem.es_servicio) continue;
        const inv = await buscarInventario(venta.sede_id, {
          productoId: ventaItem.producto_id, productoColorId: ventaItem.producto_color_id, productoVarianteId: ventaItem.producto_variante_id,
        });
        if (inv) {
          await ejecutar('UPDATE inventario SET cantidad = cantidad + ? WHERE id = ?', [cantidad, inv.id]);
          await ejecutar(
            `INSERT INTO movimientos_inventario (inventario_id, tipo, cantidad, motivo, usuario_admin_id) VALUES (?, 'entrada', ?, ?, ?)`,
            [inv.id, cantidad, `Devolución venta #${id}`, req.usuario.id]);
        }
      }

      const { id: creditoId } = await ejecutar(
        `INSERT INTO creditos_cliente (devolucion_id, venta_id, contacto_id, valor, valor_disponible, estado)
         VALUES (?, ?, ?, ?, ?, 'DISPONIBLE')`,
        [devolucionId, id, contactoIdFinal, valorCredito, valorCredito]);

      await ejecutar('COMMIT');
      res.status(201).json({
        datos: {
          id: devolucionId, ventaId: id, motivo,
          items: await listar('SELECT * FROM devolucion_items WHERE devolucion_id = ?', [devolucionId]),
          creditoGenerado: { id: creditoId, valor: valorCredito },
        },
      });
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }
  } catch (e) { next(e); }
});

// GET /api/admin/ventas/:id/comprobante — TODO desde el snapshot histórico (nunca consulta la
// tabla `tienda` actual): representa el documento tal como se entregó al cliente.
router.get('/:id/comprobante', async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const venta = await obtener(
      `SELECT v.*, s.nombre AS sede_nombre, s.direccion AS sede_direccion, u.nombre AS vendedor_nombre,
              ua.nombre AS atendido_por_nombre,
              c.nombre AS cliente_nombre, c.telefono AS cliente_telefono
       FROM ventas v
       JOIN sedes s ON s.id = v.sede_id
       LEFT JOIN usuarios_admin u ON u.id = v.usuario_admin_id
       LEFT JOIN usuarios_admin ua ON ua.id = v.atendido_por_id
       LEFT JOIN contactos c ON c.id = v.contacto_id
       WHERE v.id = ?`, [id]);
    if (!venta) throw new ErrorApi(404, 'VENTA_NO_EXISTE', 'La venta no existe');
    soloPropiaVentaOSede(venta, req);

    const items = await listar(
      `SELECT vi.*, p.nombre AS producto_nombre,
              CASE WHEN co.slug = 'unico' THEN NULL ELSE co.nombre END AS color_nombre,
              pv.talla AS talla
       FROM venta_items vi
       JOIN productos p ON p.id = vi.producto_id
       LEFT JOIN producto_colores pc ON pc.id = vi.producto_color_id
       LEFT JOIN colores co ON co.id = pc.color_id
       LEFT JOIN producto_variantes pv ON pv.id = vi.producto_variante_id
       WHERE vi.venta_id = ?`, [id]);
    const pagos = await listar(
      `SELECT vp.*, mp.nombre AS medio_pago_nombre FROM venta_pagos vp
       JOIN medios_pago mp ON mp.id = vp.medio_pago_id WHERE vp.venta_id = ?`, [id]);
    const creditosAplicados = await listar(
      `SELECT vca.* FROM venta_creditos_aplicados vca WHERE vca.venta_id = ?`, [id]);

    const cliente = venta.contacto_id
      ? { nombre: venta.cliente_nombre, telefono: venta.cliente_telefono }
      : (venta.cliente_ocasional_nombre ? { nombre: venta.cliente_ocasional_nombre, telefono: venta.cliente_ocasional_telefono } : null);

    res.json({
      datos: {
        numeroComprobante: venta.numero_comprobante,
        fecha: venta.fecha,
        tienda: {
          nombre: venta.tienda_nombre_snapshot,
          nit: venta.tienda_nit_snapshot,
          razonSocial: venta.tienda_razon_social_snapshot,
          direccion: venta.tienda_direccion_snapshot,
        },
        sede: { nombre: venta.sede_nombre, direccion: venta.sede_direccion },
        vendedor: { nombre: venta.vendedor_nombre ?? null },
        atendidoPor: { nombre: venta.atendido_por_nombre ?? null },
        cliente,
        items: items.map((it) => ({
          productoId: it.producto_id,
          productoNombre: it.producto_nombre,
          colorNombre: it.color_nombre ?? null,
          talla: it.talla ?? null,
          cantidad: it.cantidad,
          precioUnitario: it.precio_unitario,
          descuentoUnitario: it.descuento_unitario,
          ivaPorcentaje: it.iva_porcentaje,
          baseGravable: it.base_gravable,
          ivaValor: it.iva_valor,
        })),
        pagos: pagos.map((p) => ({ medioPago: p.medio_pago_nombre, valor: p.valor, referencia: p.referencia })),
        creditosAplicados: creditosAplicados.map((c) => ({ creditoId: c.credito_id, valorAplicado: c.valor_aplicado })),
        total: venta.total,
        subtotalBase: items.some((it) => it.base_gravable != null)
          ? items.reduce((acc, it) => acc + (it.base_gravable ?? 0), 0)
          : null,
        totalIva: items.reduce((acc, it) => acc + (it.iva_valor ?? 0), 0),
        estado: venta.estado,
      },
    });
  } catch (e) { next(e); }
});

module.exports = router;
