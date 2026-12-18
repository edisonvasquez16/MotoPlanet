const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { idValido } = require('../admin/crud');
const { noEncontrado, ErrorApi } = require('../../shared/errores');
const { textoOpcional, textoRequerido, aEnteroPositivo, hoyIso } = require('../../shared/validacion');
const { calcularPrecioConDescuento } = require('../../shared/precios');
const { promocionesVigentesDe } = require('../catalogo/catalogo.repositorio');
const { resolverRepartosDeCombo, resolverPromocionesProducto } = require('../catalogo/catalogo.servicio');

// precio_unitario admite 0 (producto sin costo) a diferencia de idValido (min 1 por defecto).
const precioValido = (valor) => aEnteroPositivo(valor, 'precioUnitario', { min: 0 });

const router = Router();

const ESTADOS = ['NUEVA', 'EN_ATENCION', 'COTIZADA', 'VENTA_CONCRETADA', 'NO_CONCRETADA'];

// Estados finales: una vez alcanzados, el contacto no admite más cambios de estado ni edición
// de su cotización (ver transicionValida y accesoCotizacion).
const ESTADOS_FINALES = ['VENTA_CONCRETADA', 'NO_CONCRETADA'];

// Estados que NUNCA se alcanzan por una transición manual vía PATCH /:id/estado: son
// automáticos (COTIZADA al agregar el primer producto cotizado, VENTA_CONCRETADA al confirmar
// una venta asociada en ventas.rutas.js).
const ESTADOS_AUTOMATICOS = ['COTIZADA', 'VENTA_CONCRETADA'];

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

// Acceso para gestionar la COTIZACIÓN (ítems cotizados) de un contacto: más permisivo que
// soloAdminOConVentaEnSuSede (§15.1 del plan). El vendedor puede agregar/editar/eliminar
// productos cotizados de cualquier contacto de su sede activa, sin exigir que ya exista una
// venta asociada (a diferencia del detalle/cambio de estado, que sí la exige). El admin
// conserva acceso total. Si el contacto no tiene sede_id asignada, se rechaza para el vendedor:
// no hay forma segura de confirmar que el contacto "es suyo" sin ese dato, y solo el admin
// puede asignarle sede desde otra operación.
const accesoCotizacion = async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    if (req.usuario.rol === 'administrador') return next();
    const contacto = await obtener('SELECT sede_id FROM contactos WHERE id = ?', [id]);
    if (!contacto) throw noEncontrado();
    if (!contacto.sede_id || contacto.sede_id !== req.usuario.sedeActivaId) {
      throw new ErrorApi(403, 'SIN_PERMISO', 'No tienes permiso para esta acción');
    }
    next();
  } catch (e) { next(e); }
};

// Transiciones MANUALES permitidas vía PATCH /:id/estado (ver §15.2 del plan):
// - NUEVA <-> EN_ATENCION: ida y vuelta libre mientras se atiende al cliente.
// - Desde NUEVA, EN_ATENCION o COTIZADA hacia NO_CONCRETADA: cierre manual sin venta.
// - COTIZADA y VENTA_CONCRETADA nunca son destino manual: son automáticas (la primera al
//   agregar el primer producto cotizado, la segunda al confirmar una venta asociada), por lo
//   que un intento de fijarlas a mano por este endpoint se rechaza como transición inválida.
// - Una vez en un estado final (VENTA_CONCRETADA/NO_CONCRETADA) no se permite ningún
//   cambio más, igual que antes ocurría con CERRADO.
const transicionValida = (actual, nuevo) => {
  if (!ESTADOS.includes(nuevo)) return false;
  if (actual === nuevo) return false;
  if (ESTADOS_FINALES.includes(actual)) return false;
  if (ESTADOS_AUTOMATICOS.includes(nuevo)) return false;
  if (nuevo === 'NUEVA' || nuevo === 'EN_ATENCION') {
    return actual === 'NUEVA' || actual === 'EN_ATENCION';
  }
  if (nuevo === 'NO_CONCRETADA') {
    return actual === 'NUEVA' || actual === 'EN_ATENCION' || actual === 'COTIZADA';
  }
  return false;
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
      `SELECT cp.id, cp.producto_id, p.nombre AS producto_nombre, cp.producto_color_id, cp.producto_variante_id,
              cp.nota, cp.cantidad, cp.precio_unitario,
              CASE WHEN cp.precio_unitario IS NULL THEN NULL ELSE cp.cantidad * cp.precio_unitario END AS subtotal,
              COALESCE(pv.precio_venta, p.precio_venta) AS precio_catalogo,
              -- Color/talla guardados en la cotización original (NULL si el producto no varía,
              -- ej. color implícito "Único"). Se filtra el nombre "Único" para no mostrarlo
              -- como característica, igual que el criterio usado al armar el carrito/ventas.
              CASE WHEN co.slug = 'unico' THEN NULL ELSE co.nombre END AS color_nombre,
              pv.talla AS talla
       FROM contacto_productos cp
       JOIN productos p ON p.id = cp.producto_id
       LEFT JOIN producto_variantes pv ON pv.id = cp.producto_variante_id
       LEFT JOIN producto_colores pc ON pc.id = cp.producto_color_id
       LEFT JOIN colores co ON co.id = pc.color_id
       WHERE cp.contacto_id = ?`, [id]);
    // El precio sugerido al vendedor debe coincidir con el que el cliente ve en la tienda
    // pública en este momento: si el producto tiene una promoción vigente, `precio_catalogo`
    // debe reflejar el precio YA CON DESCUENTO (misma fórmula que catalogo.servicio.js), no el
    // precio base de productos/producto_variantes. Para combos (`precio_fijo`) se considera
    // SIEMPRE el reparto proporcional entre TODOS los productos del combo (no solo los
    // cotizados en este contacto), igual que en el catálogo público, para que ambos precios
    // coincidan exactamente.
    if (productos.length) {
      const idsProductos = [...new Set(productos.map((p) => p.producto_id))];
      const promos = await promocionesVigentesDe(idsProductos, hoyIso());
      const repartosPorCombo = await resolverRepartosDeCombo(promos);
      for (const p of productos) {
        const promocionesCrudas = promos.filter((pr) => pr.producto_id === p.producto_id)
          .map((pr) => ({ id: pr.id, titulo: pr.titulo, tipo: pr.tipo, valor: pr.valor }));
        const promocionesProducto = resolverPromocionesProducto(p.producto_id, promocionesCrudas, repartosPorCombo);
        const precioConDescuento = calcularPrecioConDescuento(p.precio_catalogo, promocionesProducto);
        // La promoción "aplicada" es la más beneficiosa para el cliente (misma regla de
        // Math.min usada dentro de calcularPrecioConDescuento): se vuelve a identificar aquí
        // para poder reportar su detalle completo (útil al convertir la cotización en venta).
        let promocionAplicada = null;
        if (precioConDescuento != null && promocionesProducto.length) {
          const masBeneficiosa = promocionesProducto.reduce((mejor, actual) => {
            const valorActual = actual.tipo === 'porcentaje'
              ? Math.round(p.precio_catalogo * (1 - actual.valor / 100)) : actual.valor;
            const valorMejor = mejor.tipo === 'porcentaje'
              ? Math.round(p.precio_catalogo * (1 - mejor.valor / 100)) : mejor.valor;
            return valorActual < valorMejor ? actual : mejor;
          });
          promocionAplicada = {
            id: masBeneficiosa.id, titulo: masBeneficiosa.titulo, tipo: masBeneficiosa.tipo,
            // Para porcentaje, `valor` es el % tal cual; para precio_fijo, el precio YA
            // repartido proporcionalmente que le corresponde a este producto (precio_catalogo
            // ya lo refleja, pero se repite aquí para dejar el detalle explícito y autocontenido).
            valor: masBeneficiosa.valor,
          };
        }
        p.precio_catalogo = precioConDescuento ?? p.precio_catalogo;
        p.promocion_aplicada = promocionAplicada;
      }
    }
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

// Agrega un producto cotizado al contacto. Si el contacto pasa de 0 a 1 producto cotizado y
// está en NUEVA/EN_ATENCION, se auto-transiciona a COTIZADA con su fila de historial (§15.2,
// §15.4 del plan: las transiciones automáticas también deben quedar trazadas por fecha/hora).
router.post('/:id/productos', accesoCotizacion, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const contacto = await obtener('SELECT * FROM contactos WHERE id = ?', [id]);
    if (!contacto) throw noEncontrado();
    if (ESTADOS_FINALES.includes(contacto.estado)) {
      throw new ErrorApi(409, 'ESTADO_FINAL', 'El contacto está en un estado final; no admite más cambios en su cotización');
    }
    const b = req.body || {};
    const productoId = idValido(b.productoId);
    const producto = await obtener('SELECT id FROM productos WHERE id = ?', [productoId]);
    if (!producto) throw noEncontrado('Producto no encontrado');
    const cantidad = b.cantidad === undefined || b.cantidad === null || b.cantidad === ''
      ? 1 : idValido(b.cantidad);
    const precioUnitario = b.precioUnitario === undefined || b.precioUnitario === null || b.precioUnitario === ''
      ? null : precioValido(b.precioUnitario);
    const nota = textoOpcional(b.nota, 'nota', 300);
    const productoColorId = b.productoColorId ? idValido(b.productoColorId) : null;
    const productoVarianteId = b.productoVarianteId ? idValido(b.productoVarianteId) : null;

    const { total: totalPrevio } = await obtener(
      'SELECT COUNT(*) AS total FROM contacto_productos WHERE contacto_id = ?', [id]);

    await ejecutar('BEGIN');
    try {
      const r = await ejecutar(
        `INSERT INTO contacto_productos (contacto_id, producto_id, producto_color_id, producto_variante_id, cantidad, precio_unitario, nota)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, productoId, productoColorId, productoVarianteId, cantidad, precioUnitario, nota]);
      if (totalPrevio === 0 && (contacto.estado === 'NUEVA' || contacto.estado === 'EN_ATENCION')) {
        await ejecutar("UPDATE contactos SET estado = 'COTIZADA', actualizado_en = datetime('now') WHERE id = ?", [id]);
        await ejecutar(
          'INSERT INTO contacto_historial (contacto_id, estado_anterior, estado_nuevo, comentario, usuario_admin_id) VALUES (?, ?, ?, ?, ?)',
          [id, contacto.estado, 'COTIZADA', 'Cotización iniciada automáticamente al agregar el primer producto', req.usuario.id]);
      }
      await ejecutar('COMMIT');
      res.status(201).json({ datos: await obtener('SELECT * FROM contacto_productos WHERE id = ?', [r.id]) });
    } catch (e) { await ejecutar('ROLLBACK'); throw e; }
  } catch (e) { next(e); }
});

// Actualiza cantidad/precio/nota/color/variante de un ítem cotizado existente. Se permite
// completar color/talla aquí porque los productos que llegan desde promociones sin
// color/talla específicos pueden completarse en el panel al atender la cotización.
router.patch('/:id/productos/:itemId', accesoCotizacion, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const itemId = idValido(req.params.itemId);
    const contacto = await obtener('SELECT estado FROM contactos WHERE id = ?', [id]);
    if (!contacto) throw noEncontrado();
    if (ESTADOS_FINALES.includes(contacto.estado)) {
      throw new ErrorApi(409, 'ESTADO_FINAL', 'El contacto está en un estado final; no admite más cambios en su cotización');
    }
    const item = await obtener('SELECT * FROM contacto_productos WHERE id = ? AND contacto_id = ?', [itemId, id]);
    if (!item) throw noEncontrado();
    const b = req.body || {};
    const cantidad = b.cantidad === undefined ? item.cantidad : idValido(b.cantidad);
    const precioUnitario = b.precioUnitario === undefined
      ? item.precio_unitario
      : (b.precioUnitario === null || b.precioUnitario === '' ? null : precioValido(b.precioUnitario));
    const nota = b.nota === undefined ? item.nota : textoOpcional(b.nota, 'nota', 300);
    const productoColorId = b.productoColorId === undefined
      ? item.producto_color_id
      : (b.productoColorId === null ? null : idValido(b.productoColorId));
    const productoVarianteId = b.productoVarianteId === undefined
      ? item.producto_variante_id
      : (b.productoVarianteId === null ? null : idValido(b.productoVarianteId));
    if (productoColorId !== null) {
      const color = await obtener(
        'SELECT 1 AS hay FROM producto_colores WHERE id = ? AND producto_id = ?',
        [productoColorId, item.producto_id]);
      if (!color) throw new ErrorApi(422, 'VALIDACION', 'El color indicado no pertenece al producto cotizado');
    }
    if (productoVarianteId !== null) {
      const variante = await obtener(
        `SELECT 1 AS hay FROM producto_variantes pv
         JOIN producto_colores pc ON pc.id = pv.producto_color_id
         WHERE pv.id = ? AND pc.producto_id = ?`,
        [productoVarianteId, item.producto_id]);
      if (!variante) throw new ErrorApi(422, 'VALIDACION', 'La variante indicada no pertenece al producto cotizado');
    }
    await ejecutar(
      'UPDATE contacto_productos SET cantidad = ?, precio_unitario = ?, nota = ?, producto_color_id = ?, producto_variante_id = ? WHERE id = ?',
      [cantidad, precioUnitario, nota, productoColorId, productoVarianteId, itemId]);
    res.json({ datos: await obtener('SELECT * FROM contacto_productos WHERE id = ?', [itemId]) });
  } catch (e) { next(e); }
});

// Elimina un ítem cotizado. Decisión: no se revierte automáticamente el estado COTIZADA si el
// contacto queda en 0 productos cotizados (se mantiene simple; el vendedor puede cambiarlo
// manualmente a NO_CONCRETADA si corresponde).
router.delete('/:id/productos/:itemId', accesoCotizacion, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const itemId = idValido(req.params.itemId);
    const contacto = await obtener('SELECT estado FROM contactos WHERE id = ?', [id]);
    if (!contacto) throw noEncontrado();
    if (ESTADOS_FINALES.includes(contacto.estado)) {
      throw new ErrorApi(409, 'ESTADO_FINAL', 'El contacto está en un estado final; no admite más cambios en su cotización');
    }
    const r = await ejecutar('DELETE FROM contacto_productos WHERE id = ? AND contacto_id = ?', [itemId, id]);
    if (!r.cambios) throw noEncontrado();
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
