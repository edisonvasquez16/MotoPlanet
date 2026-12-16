const { Router } = require('express');
const servicio = require('./hero.servicio');

// API pública: solo lectura
const router = Router();

router.get('/', async (req, res, next) => {
  try {
    res.json(await servicio.listarPublico());
  } catch (e) { next(e); }
});

module.exports = router;
