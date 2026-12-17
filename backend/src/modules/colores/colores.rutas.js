const { Router } = require('express');
const { listar } = require('../../infra/db/conexion');

const router = Router();

// Público: catálogo de colores reutilizable (no hay columna `activo` en 008; se listan todos).
router.get('/', async (req, res, next) => {
  try {
    res.json({ datos: await listar('SELECT id, nombre, slug, hex_referencia AS hexReferencia FROM colores ORDER BY nombre') });
  } catch (e) { next(e); }
});

module.exports = router;
