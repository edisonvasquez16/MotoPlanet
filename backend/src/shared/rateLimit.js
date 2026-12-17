// Rate-limit básico en memoria, usado SOLO en POST /api/contactos (único endpoint público
// de escritura fuera de /api/admin). Ventana deslizante simple por clave IP+teléfono.
const intentos = new Map();

const limitarPorClave = ({ ventanaMs = 60000, maximo = 5 } = {}) => (clave) => {
  const ahora = Date.now();
  const historial = (intentos.get(clave) || []).filter((t) => ahora - t < ventanaMs);
  if (historial.length >= maximo) return false;
  historial.push(ahora);
  intentos.set(clave, historial);
  return true;
};

// Middleware Express: usa IP + teléfono del cuerpo como clave.
const rateLimitContactos = (() => {
  const permitir = limitarPorClave();
  return (req, res, next) => {
    const telefono = String(req.body?.telefono || '').replace(/\D/g, '');
    const clave = `${req.ip}:${telefono}`;
    if (!permitir(clave)) {
      return res.status(429).json({ error: 'Demasiadas solicitudes, intenta de nuevo en un minuto', codigo: 'DEMASIADAS_SOLICITUDES' });
    }
    next();
  };
})();

module.exports = { rateLimitContactos, limitarPorClave };
