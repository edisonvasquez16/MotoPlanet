const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { idValido } = require('../admin/crud');
const { textoRequerido, textoOpcional, bandera, validacion } = require('../../shared/validacion');
const { noEncontrado } = require('../../shared/errores');
const { requerirRol } = require('../admin/sesion');

const router = Router();
// Montado en admin.rutas.js con lectura abierta a vendedor; la escritura sigue restringida
// localmente a administrador (el vendedor solo necesita consultar tallas para el POS).
const soloAdminCatalogo = requerirRol('administrador');

const validarFilas = (filas) => {
  if (!Array.isArray(filas) || filas.length > 30) throw validacion('filas debe ser una lista de máximo 30 elementos');
  return filas.map((f, i) => {
    const talla = typeof f?.talla === 'string' ? f.talla.trim() : '';
    if (!talla || talla.length > 10) throw validacion('Cada talla debe tener entre 1 y 10 caracteres');
    return {
      talla,
      medida_1: f.medida1 === undefined || f.medida1 === null ? null : String(f.medida1).slice(0, 50),
      medida_2: f.medida2 === undefined || f.medida2 === null ? null : String(f.medida2).slice(0, 50),
      equivalencia: f.equivalencia === undefined || f.equivalencia === null ? null : String(f.equivalencia).slice(0, 50),
      orden: f.orden ?? i,
    };
  });
};

const guardarGuia = async (guiaId, cuerpo) => {
  if (cuerpo.filas === undefined) return;
  const filas = validarFilas(cuerpo.filas);
  await ejecutar('BEGIN');
  try {
    await ejecutar('DELETE FROM guia_tallas_filas WHERE guia_id = ?', [guiaId]);
    for (const f of filas) {
      await ejecutar(
        'INSERT INTO guia_tallas_filas (guia_id, talla, medida_1, medida_2, equivalencia, orden) VALUES (?, ?, ?, ?, ?, ?)',
        [guiaId, f.talla, f.medida_1, f.medida_2, f.equivalencia, f.orden]);
    }
    await ejecutar('COMMIT');
  } catch (e) { await ejecutar('ROLLBACK'); throw e; }
};

const enriquecer = async (guia) => {
  const filas = await listar('SELECT id, talla, medida_1 AS medida1, medida_2 AS medida2, equivalencia, orden FROM guia_tallas_filas WHERE guia_id = ? ORDER BY orden, id', [guia.id]);
  let categoria = null;
  if (guia.categoria_id) {
    categoria = await obtener('SELECT nombre, slug FROM categorias WHERE id = ?', [guia.categoria_id]);
  }
  return { ...guia, categoria_nombre: categoria?.nombre ?? null, categoria_slug: categoria?.slug ?? null, filas };
};

router.get('/', async (req, res, next) => {
  try {
    const guias = await listar('SELECT * FROM guias_tallas ORDER BY marca_id, nombre');
    res.json({ datos: await Promise.all(guias.map(enriquecer)) });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const guia = await obtener('SELECT * FROM guias_tallas WHERE id = ?', [idValido(req.params.id)]);
    if (!guia) throw noEncontrado();
    res.json({ datos: await enriquecer(guia) });
  } catch (e) { next(e); }
});

const normalizar = async (b, actual) => {
  const marcaId = b.marca_id ?? actual?.marca_id;
  if (!(await obtener('SELECT id FROM marcas WHERE id = ?', [marcaId]))) throw validacion('La marca no existe');
  const categoriaId = b.categoria_id === undefined ? (actual?.categoria_id ?? null)
    : (b.categoria_id === null || b.categoria_id === '' ? null : b.categoria_id);
  if (categoriaId !== null && !(await obtener('SELECT id FROM categorias WHERE id = ?', [categoriaId]))) {
    throw validacion('La categoría no existe');
  }
  return {
    marca_id: marcaId,
    nombre: textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 150),
    categoria_id: categoriaId,
    unidad: textoOpcional(b.unidad ?? actual?.unidad, 'unidad', 20),
    activa: bandera(b.activa, actual?.activa ?? 1),
  };
};

const COLUMNAS = ['marca_id', 'nombre', 'categoria_id', 'unidad', 'activa'];

router.post('/', soloAdminCatalogo, async (req, res, next) => {
  try {
    const datos = await normalizar(req.body || {}, null);
    const r = await ejecutar(
      `INSERT INTO guias_tallas (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map(() => '?').join(', ')})`,
      COLUMNAS.map((c) => datos[c]));
    await guardarGuia(r.id, req.body || {});
    res.status(201).json({ datos: await enriquecer(await obtener('SELECT * FROM guias_tallas WHERE id = ?', [r.id])) });
  } catch (e) { next(e); }
});

router.put('/:id', soloAdminCatalogo, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const actual = await obtener('SELECT * FROM guias_tallas WHERE id = ?', [id]);
    if (!actual) throw noEncontrado();
    const datos = await normalizar(req.body || {}, actual);
    await ejecutar(`UPDATE guias_tallas SET ${COLUMNAS.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      [...COLUMNAS.map((c) => datos[c]), id]);
    await guardarGuia(id, req.body || {});
    res.json({ datos: await enriquecer(await obtener('SELECT * FROM guias_tallas WHERE id = ?', [id])) });
  } catch (e) { next(e); }
});

router.delete('/:id', soloAdminCatalogo, async (req, res, next) => {
  try {
    const r = await ejecutar('DELETE FROM guias_tallas WHERE id = ?', [idValido(req.params.id)]);
    if (!r.cambios) throw noEncontrado();
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
