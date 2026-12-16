const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { origenCors, carpetaUploads } = require('./config/entorno');
const { rutaNoEncontrada, manejarErrores } = require('./shared/middleware');

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: origenCors, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/uploads', express.static(carpetaUploads, { index: false, dotfiles: 'deny' }));

app.use('/api/categorias', require('./modules/categorias/categorias.rutas'));
app.use('/api/marcas', require('./modules/marcas/marcas.rutas'));
app.use('/api/productos', require('./modules/catalogo/catalogo.rutas'));
app.use('/api/promociones', require('./modules/promociones/promociones.rutas'));
app.use('/api/eventos', require('./modules/eventos/eventos.rutas'));
app.use('/api/hero-slides', require('./modules/hero/hero.rutas'));
app.use('/api/tienda', require('./modules/tienda/tienda.rutas'));

app.use('/api/admin', require('./modules/admin/admin.rutas'));

app.use(rutaNoEncontrada);
app.use(manejarErrores);

module.exports = app;
