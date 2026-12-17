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
    resultado.push({ productoId, productoColorId, productoVarianteId, nota });
  }
  return resultado;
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

    await ejecutar('BEGIN');
    try {
      const { id: contactoId } = await ejecutar(
        'INSERT INTO contactos (nombre, telefono, origen, sede_id) VALUES (?, ?, ?, ?)',
        [nombre, telefono, origen, sedeId]);
      for (const p of productos) {
        await ejecutar(
          'INSERT INTO contacto_productos (contacto_id, producto_id, producto_color_id, producto_variante_id, nota) VALUES (?, ?, ?, ?, ?)',
          [contactoId, p.productoId, p.productoColorId, p.productoVarianteId, p.nota]);
      }
      await ejecutar(
        "INSERT INTO contacto_historial (contacto_id, estado_anterior, estado_nuevo, comentario) VALUES (?, NULL, 'ABIERTO', 'Contacto creado desde el sitio público')",
        [contactoId]);
      await ejecutar('COMMIT');
      res.status(201).json({ datos: { id: contactoId, estado: 'ABIERTO' } });
    } catch (e) {
      await ejecutar('ROLLBACK');
      throw e;
    }
  } catch (e) { next(e); }
});

module.exports = router;
