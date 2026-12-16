const { Router } = require('express');
const servicio = require('./hero.servicio');
const { idValido } = require('../admin/crud');
const { recibirImagen } = require('../admin/imagenes.rutas');

// Montado en /api/admin/hero-slides (sesión + rol editor/administrador desde admin.rutas.js)
const router = Router();

const manejar = (fn, estado = 200) => async (req, res, next) => {
  try {
    const r = await fn(req, res);
    if (estado === 204) return res.status(204).end();
    res.status(estado).json(r);
  } catch (e) { next(e); }
};

router.get('/', manejar(() => servicio.listarAdmin()));
router.post('/', manejar((req) => servicio.crear(req.body), 201));
// Rutas fijas antes de /:id
router.patch('/reordenar', manejar((req) => servicio.reordenar(req.body)));
router.post('/imagen', manejar(async (req, res) => {
  const archivo = await recibirImagen(req, res);
  return { datos: { ruta: `/uploads/${archivo.filename}` } };
}, 201));
router.get('/:id', manejar((req) => servicio.obtenerAdmin(idValido(req.params.id))));
router.put('/:id', manejar((req) => servicio.actualizar(idValido(req.params.id), req.body)));
router.patch('/:id/estado', manejar((req) => servicio.cambiarEstado(idValido(req.params.id), req.body)));
router.delete('/:id', manejar((req) => servicio.eliminar(idValido(req.params.id)), 204));

module.exports = router;
