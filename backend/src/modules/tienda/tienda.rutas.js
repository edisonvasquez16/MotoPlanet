const { Router } = require('express');
const { obtener, listar } = require('../../infra/db/conexion');
const { noEncontrado } = require('../../shared/errores');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const t = await obtener('SELECT nombre, whatsapp, telefono, direccion, ciudad, horarios, mapa_url, descripcion FROM tienda WHERE id = 1');
    if (!t) throw noEncontrado('La tienda no está configurada', 'TIENDA_NO_CONFIGURADA');
    const sedes = await listar('SELECT nombre, direccion, mapa_url FROM sedes WHERE activa = 1 ORDER BY orden, nombre');
    res.json({ datos: { ...t, sedes: sedes.map((x) => ({ nombre: x.nombre, direccion: x.direccion, mapaUrl: x.mapa_url })), mapaUrl: t.mapa_url, mapa_url: undefined } });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
