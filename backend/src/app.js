const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { origenesCors, esProduccion, carpetaUploads } = require('./config/entorno');
const { rutaNoEncontrada, manejarErrores } = require('./shared/middleware');

const app = express();
app.disable('x-powered-by');

// Validación de la lista de orígenes permitidos para CORS.
if (esProduccion && origenesCors.length === 0) {
  throw new Error(
    'Configuración inválida: no hay orígenes CORS autorizados en producción (CORS_ORIGIN vacío).'
  );
}

app.use(
  cors({
    origin(origen, callback) {
      // Peticiones sin header "Origin" (ej. curl, health checks) se permiten.
      if (!origen) return callback(null, true);
      if (origenesCors.includes(origen)) return callback(null, true);
      console.warn(`CORS: origen rechazado -> ${origen}`);
      return callback(new Error('No autorizado por CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/uploads', express.static(carpetaUploads, { index: false, dotfiles: 'deny' }));

app.use('/api/categorias', require('./modules/categorias/categorias.rutas'));
app.use('/api/marcas', require('./modules/marcas/marcas.rutas'));
app.use('/api/productos', require('./modules/catalogo/catalogo.rutas'));
app.use('/api/colores', require('./modules/colores/colores.rutas'));
app.use('/api/motos-modelos', require('./modules/motos-modelos/motos-modelos.rutas'));
app.use('/api/cascos-modelos', require('./modules/cascos-modelos/cascos-modelos.rutas'));
app.use('/api/contactos', require('./modules/contactos/contactos.publico.rutas'));
app.use('/api/promociones', require('./modules/promociones/promociones.rutas'));
app.use('/api/eventos', require('./modules/eventos/eventos.rutas'));
app.use('/api/hero-slides', require('./modules/hero/hero.rutas'));
app.use('/api/tienda', require('./modules/tienda/tienda.rutas'));

app.use('/api/admin', require('./modules/admin/admin.rutas'));

app.use(rutaNoEncontrada);
app.use(manejarErrores);

module.exports = app;
