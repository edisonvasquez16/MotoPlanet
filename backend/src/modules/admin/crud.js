const { Router } = require('express');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { noEncontrado } = require('../../shared/errores');
const { aEnteroPositivo } = require('../../shared/validacion');

const idValido = (valor) => aEnteroPositivo(valor, 'id', { min: 1 });

// Genera listar/obtener/crear/actualizar/eliminar para una tabla.
// `normalizar(cuerpo, actual)` valida y devuelve el objeto de columnas a guardar.
// `middlewareEscritura` (opcional): middleware aplicado SOLO a POST/PUT/DELETE (ej. restringir
// a administrador cuando el router se monta con un rol de lectura más permisivo (vendedor), como
// ocurre con el catálogo que el vendedor puede consultar pero no modificar).
// `enriquecer(fila)`: añade datos derivados (no columnas de la tabla) a UNA fila, reutilizado
// tanto al leer una sola fila (GET /:id) como tras crear/actualizar.
// `enriquecerLista(filas)`: variante opcional para el LISTADO (GET /). Se mantiene separada de
// `enriquecer` a propósito: algunos recursos (ej. productos) tienen un `enriquecer` costoso que
// no conviene aplicar fila por fila sobre listados completos; así cada CRUD decide explícitamente
// si quiere enriquecer también el listado, sin afectar el rendimiento de los demás.
const crearCrud = ({ tabla, columnas, orden, normalizar, despuesDeGuardar, enriquecer, enriquecerLista, middlewareEscritura }) => {
  const router = Router();
  const soloEscritura = middlewareEscritura ? [middlewareEscritura] : [];
  const releer = async (id) => {
    const fila = await obtener(`SELECT * FROM ${tabla} WHERE id = ?`, [id]);
    return enriquecer ? enriquecer(fila) : fila;
  };

  router.get('/', async (req, res, next) => {
    try {
      const filas = await listar(`SELECT * FROM ${tabla} ORDER BY ${orden}`);
      res.json({ datos: enriquecerLista ? await enriquecerLista(filas) : filas });
    } catch (e) { next(e); }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const fila = await releer(idValido(req.params.id));
      if (!fila) throw noEncontrado();
      res.json({ datos: fila });
    } catch (e) { next(e); }
  });

  router.post('/', ...soloEscritura, async (req, res, next) => {
    let idCreado = null;
    try {
      const datos = await normalizar(req.body || {}, null, req);
      const r = await ejecutar(
        `INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})`,
        columnas.map((c) => datos[c]));
      idCreado = r.id;
      if (despuesDeGuardar) await despuesDeGuardar(r.id, req.body || {}, req);
      res.status(201).json({ datos: await releer(r.id) });
    } catch (e) {
      // Si `despuesDeGuardar` falla tras el INSERT (ej. color/variante inválidos), se revierte
      // la fila base recién creada para no dejar un registro huérfano sin datos relacionados.
      if (idCreado !== null) {
        try { await ejecutar(`DELETE FROM ${tabla} WHERE id = ?`, [idCreado]); } catch { /* best-effort */ }
      }
      next(e);
    }
  });

  router.put('/:id', ...soloEscritura, async (req, res, next) => {
    try {
      const id = idValido(req.params.id);
      const actual = await obtener(`SELECT * FROM ${tabla} WHERE id = ?`, [id]);
      if (!actual) throw noEncontrado();
      const datos = await normalizar(req.body || {}, actual, req);
      await ejecutar(`UPDATE ${tabla} SET ${columnas.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
        [...columnas.map((c) => datos[c]), id]);
      if (despuesDeGuardar) await despuesDeGuardar(id, req.body || {}, req);
      res.json({ datos: await releer(id) });
    } catch (e) { next(e); }
  });

  router.delete('/:id', ...soloEscritura, async (req, res, next) => {
    try {
      const r = await ejecutar(`DELETE FROM ${tabla} WHERE id = ?`, [idValido(req.params.id)]);
      if (!r.cambios) throw noEncontrado();
      res.status(204).end();
    } catch (e) { next(e); }
  });

  return router;
};

module.exports = { crearCrud, idValido };
