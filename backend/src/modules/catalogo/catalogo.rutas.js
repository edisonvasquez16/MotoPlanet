const { Router } = require('express');
const servicio = require('./catalogo.servicio');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    res.json(await servicio.consultar(req.query));
  } catch (e) {
    next(e);
  }
});

router.get('/filtros', async (req, res, next) => {
  try {
    res.json(await servicio.filtros(req.query));
  } catch (e) {
    next(e);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    res.json(await servicio.detalle(req.params.slug));
  } catch (e) {
    next(e);
  }
});

module.exports = router;
