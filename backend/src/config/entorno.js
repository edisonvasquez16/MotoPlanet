const path = require('path');

// Se usa el .env de la raíz del repositorio
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '..', '.env'), quiet: true });

const raiz = path.resolve(__dirname, '..', '..');

const esProduccion = process.env.NODE_ENV === 'production';

// En producción no se permite usar el valor por defecto de desarrollo (localhost).
const origenCorsCrudo = process.env.CORS_ORIGIN || (esProduccion ? '' : 'http://localhost:5173');

// Validación temprana de variables críticas: en producción deben estar definidas explícitamente.
if (esProduccion) {
  if (!process.env.SESSION_SECRET || !process.env.SESSION_SECRET.trim()) {
    throw new Error(
      'Configuración inválida: SESSION_SECRET es obligatorio y no puede estar vacío cuando NODE_ENV=production.'
    );
  }
  if (!origenCorsCrudo || !origenCorsCrudo.trim()) {
    throw new Error(
      'Configuración inválida: CORS_ORIGIN es obligatorio en producción (no se permite el valor por defecto de desarrollo).'
    );
  }
}

// CORS_ORIGIN admite una lista de orígenes separados por coma.
const origenesCors = origenCorsCrudo
  .split(',')
  .map((origen) => origen.trim())
  .filter(Boolean);

module.exports = {
  puerto: Number(process.env.PORT) || 3001,
  rutaDb: path.resolve(raiz, process.env.DB_PATH || 'data/motoplanet.db'),
  rutaBackups: path.resolve(raiz, process.env.DB_BACKUPS_PATH || 'data/backups'),
  carpetaUploads: path.resolve(raiz, process.env.UPLOADS_DIR || 'uploads'),
  origenCors: origenCorsCrudo,
  origenesCors,
  secretoSesion: process.env.SESSION_SECRET || '',
  duracionSesionHoras: Number(process.env.SESSION_HORAS) || 8,
  esProduccion,
  adminInicial: {
    nombre: process.env.ADMIN_NOMBRE || 'Administrador',
    email: process.env.ADMIN_EMAIL || '',
    password: process.env.ADMIN_PASSWORD || '',
  },
  tamanoMaxImagenBytes: 3 * 1024 * 1024,
};
