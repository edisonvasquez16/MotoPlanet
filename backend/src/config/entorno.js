const path = require('path');

// Se usa el .env de la raíz del repositorio
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '..', '.env'), quiet: true });

const raiz = path.resolve(__dirname, '..', '..');

module.exports = {
  puerto: Number(process.env.PORT) || 3001,
  rutaDb: path.resolve(raiz, process.env.DB_PATH || 'data/motoplanet.db'),
  carpetaUploads: path.resolve(raiz, process.env.UPLOADS_DIR || 'uploads'),
  origenCors: process.env.CORS_ORIGIN || 'http://localhost:5173',
  secretoSesion: process.env.SESSION_SECRET || '',
  duracionSesionHoras: Number(process.env.SESSION_HORAS) || 8,
  esProduccion: process.env.NODE_ENV === 'production',
  adminInicial: {
    nombre: process.env.ADMIN_NOMBRE || 'Administrador',
    email: process.env.ADMIN_EMAIL || '',
    password: process.env.ADMIN_PASSWORD || '',
  },
  tamanoMaxImagenBytes: 3 * 1024 * 1024,
};
