const { ErrorApi } = require('./errores');

const rutaNoEncontrada = (req, res) =>
  res.status(404).json({ error: 'Ruta no encontrada', codigo: 'RUTA_NO_ENCONTRADA' });

// eslint-disable-next-line no-unused-vars
const manejarErrores = (err, req, res, next) => {
  if (err instanceof ErrorApi) return res.status(err.estado).json({ error: err.message, codigo: err.codigo });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido', codigo: 'JSON_INVALIDO' });
  if (err.code === 'SQLITE_CONSTRAINT') return res.status(409).json({ error: 'El registro viola una restricción de datos', codigo: 'CONFLICTO' });
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor', codigo: 'ERROR_INTERNO' });
};

module.exports = { rutaNoEncontrada, manejarErrores };
