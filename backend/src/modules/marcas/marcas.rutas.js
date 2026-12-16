const { Router } = require('express');
const servicio = require('../catalogo/catalogo.servicio');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    res.json(await servicio.marcasPublicas());
  } catch (e) {
    next(e);
  }
});

module.exports = router;
