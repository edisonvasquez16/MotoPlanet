const { Router } = require('express');
const { ejecutar, obtener } = require('../../infra/db/conexion');
const { textoRequerido, validacion } = require('../../shared/validacion');
const { rateLimitContactos } = require('../../shared/rateLimit');

const router = Router();

const validarTelefono = (valor) => {
  const digitos = String(valor || '').replace(/\D/g, '');
  const sinPrefijo = digitos.startsWith('57') && digitos.length > 10 ? digitos.slice(2) : digitos;
  if (sinPrefijo.length < 7 || digitos.length > 13 || digitos.length < 7) throw validacion('El teléfono no es válido');
  return digitos;
};

const validarProductos = async (lista) => {
  if (lista === undefined) return [];
  if (!Array.isArray(lista) || lista.length > 20) throw validacion('productos debe ser una lista de máximo 20 elementos');
  const resultado = [];
  for (const it of lista) {
    const productoId = Number(it?.productoId);
    if (!Number.isInteger(productoId) || productoId < 1) throw validacion('productoId inválido');
    if (!(await obtener('SELECT id FROM productos WHERE id = ?', [productoId]))) throw validacion('Un producto consultado no existe');
    const productoColorId = it.productoColorId === undefined || it.productoColorId === null ? null : Number(it.productoColorId);
    const productoVarianteId = it.productoVarianteId === undefined || it.productoVarianteId === null ? null : Number(it.productoVarianteId);
    const nota = typeof it.nota === 'string' ? it.nota.trim().slice(0, 300) || null : null;
    // cantidad es opcional (default 1); precioUnitario NUNCA se acepta desde el público
    // (si viene en el body se ignora silenciosamente): el precio lo fija el vendedor desde el panel admin.
    let cantidad = 1;
    if (it.cantidad !== undefined && it.cantidad !== null) {
      cantidad = Number(it.cantidad);
      if (!Number.isInteger(cantidad) || cantidad < 1) throw validacion('cantidad inválida');
    }
    resultado.push({ productoId, productoColorId, productoVarianteId, nota, cantidad });
  }
  return resultado;
};

// Estados que consideramos "cotización abierta" para efectos de deduplicación pública (plan §15.3).
const ESTADOS_ABIERTOS = ['NUEVA', 'EN_ATENCION', 'COTIZADA'];

// Busca un contacto del mismo teléfono con cotización abierta que tenga al menos un producto en
// común con la solicitud entrante. Devuelve el más reciente si hay varios, o null si no hay match.
const buscarCotizacionAbiertaCoincidente = async (telefono, productos) => {
  if (!productos.length) return null;
  const idsProductos = [...new Set(productos.map((p) => p.productoId))];
  const placeholdersEstados = ESTADOS_ABIERTOS.map(() => '?').join(', ');
  const placeholdersProductos = idsProductos.map(() => '?').join(', ');
  return obtener(
    `SELECT c.id, c.estado FROM contactos c
     WHERE c.telefono = ? AND c.estado IN (${placeholdersEstados})
       AND EXISTS (
         SELECT 1 FROM contacto_productos cp
         WHERE cp.contacto_id = c.id AND cp.producto_id IN (${placeholdersProductos})
       )
     ORDER BY c.creado_en DESC LIMIT 1`,
    [telefono, ...ESTADOS_ABIERTOS, ...idsProductos]);
};

// ÚNICO endpoint público de escritura del sistema (decisión del plan §4/§11, punto 5):
// captura datos mínimos (nombre/teléfono) antes de abrir WhatsApp. Validación estricta + rate-limit.
// Cero ventas en línea: esto NO crea una venta ni reserva inventario, solo registra el contacto.
router.post('/', rateLimitContactos, async (req, res, next) => {
  try {
    const b = req.body || {};
    const nombre = textoRequerido(b.nombre, 'nombre', 100);
    if (nombre.length < 2) throw validacion('El nombre debe tener al menos 2 caracteres');
    const telefono = validarTelefono(b.telefono);
    const origen = typeof b.origen === 'string' ? b.origen.trim().slice(0, 50) || null : null;
    const sedeId = b.sedeId === undefined || b.sedeId === null ? null : Number(b.sedeId);
    if (sedeId !== null && (!Number.isInteger(sedeId) || !(await obtener('SELECT id FROM sedes WHERE id = ?', [sedeId])))) {
      throw validacion('La sede no existe');
    }
    const productos = await validarProductos(b.productos);

    // Regla universal por CONTENIDO (no por "origen"): si no hay productos asociados, esto es
    // una consulta general sin producto relacionado (evento, contáctanos, etc.): no se persiste
    // como cotización, manteniendo el flujo transparente para el visitante que sigue a WhatsApp
    // con normalidad. No se busca/reutiliza cotización existente porque no hay nada que anexar.
    if (productos.length === 0) {
      res.status(201).json({ datos: { id: null, estado: null, omitido: true } });
      return;
    }

    await ejecutar('BEGIN');
    try {
      // Deduplicación de cotización en curso (plan §15.3): si ya existe una cotización abierta
      // del mismo teléfono con algún producto en común, se reutiliza en vez de crear un contacto
      // nuevo, de forma transparente para el cliente (la respuesta pública es idéntica).
      const existente = await buscarCotizacionAbiertaCoincidente(telefono, productos);
      let contactoId;
      let estado;
      if (existente) {
        contactoId = existente.id;
        estado = existente.estado;
        for (const p of productos) {
          const yaExiste = await obtener(
            `SELECT id, cantidad FROM contacto_productos
             WHERE contacto_id = ? AND producto_id = ?
               AND producto_color_id IS ? AND producto_variante_id IS ?`,
            [contactoId, p.productoId, p.productoColorId, p.productoVarianteId]);
          if (yaExiste) {
            // Misma combinación exacta de producto/color/variante ya cotizada en el contacto
            // reutilizado: sumamos la cantidad en vez de duplicar la fila (más simple que
            // mantener dos filas idénticas y coherente con "el cliente quiere más unidades").
            await ejecutar(
              'UPDATE contacto_productos SET cantidad = cantidad + ? WHERE id = ?',
              [p.cantidad, yaExiste.id]);
          } else {
            await ejecutar(
              'INSERT INTO contacto_productos (contacto_id, producto_id, producto_color_id, producto_variante_id, nota, cantidad) VALUES (?, ?, ?, ?, ?, ?)',
              [contactoId, p.productoId, p.productoColorId, p.productoVarianteId, p.nota, p.cantidad]);
          }
        }
        // Sin fila nueva en contacto_historial: la reutilización es silenciosa/transparente,
        // no representa un cambio de estado.
      } else {
        const insertado = await ejecutar(
          'INSERT INTO contactos (nombre, telefono, origen, sede_id) VALUES (?, ?, ?, ?)',
          [nombre, telefono, origen, sedeId]);
        contactoId = insertado.id;
        estado = 'NUEVA';
        for (const p of productos) {
          await ejecutar(
            'INSERT INTO contacto_productos (contacto_id, producto_id, producto_color_id, producto_variante_id, nota, cantidad) VALUES (?, ?, ?, ?, ?, ?)',
            [contactoId, p.productoId, p.productoColorId, p.productoVarianteId, p.nota, p.cantidad]);
        }
        await ejecutar(
          "INSERT INTO contacto_historial (contacto_id, estado_anterior, estado_nuevo, comentario) VALUES (?, NULL, 'NUEVA', 'Contacto creado desde el sitio público')",
          [contactoId]);
      }
      await ejecutar('COMMIT');
      res.status(201).json({ datos: { id: contactoId, estado } });
    } catch (e) {
      await ejecutar('ROLLBACK');
      throw e;
    }
  } catch (e) { next(e); }
});

module.exports = router;
