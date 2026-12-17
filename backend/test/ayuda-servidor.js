// Arranca la app Express real en un puerto de pruebas, contra una BD SQLite temporal
// sembrada de forma determinista (misma estrategia que hero-slides.test.js / variantes.test.js:
// DB_PATH/UPLOADS_DIR se fijan ANTES de requerir los módulos que abren la conexión).
// Expone un cliente `fetch` con manejo manual de cookie de sesión (el backend usa cookies,
// no Bearer tokens), para simular el navegador en las pruebas de integración.
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

function prepararEntornoDb(prefijo) {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), prefijo));
  process.env.DB_PATH = path.join(carpeta, 'prueba.db');
  process.env.UPLOADS_DIR = path.join(carpeta, 'uploads');
  process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'secreto-de-pruebas-0123456789abcdef';
  process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin-prueba@motoplanet.test';
  process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ClaveDePruebas123';
  process.env.ADMIN_NOMBRE = process.env.ADMIN_NOMBRE || 'Admin de prueba';
  return carpeta;
}

// Crea un cliente que conserva la cookie `mp_sesion` entre peticiones, como lo haría un navegador.
function crearClienteConCookies(urlBase) {
  let cookie = null;
  const solicitar = async (ruta, { metodo = 'GET', cuerpo, headers = {} } = {}) => {
    const opciones = { method: metodo, headers: { ...headers } };
    if (cuerpo !== undefined) {
      opciones.headers['Content-Type'] = 'application/json';
      opciones.body = JSON.stringify(cuerpo);
    }
    if (cookie) opciones.headers.Cookie = cookie;
    const respuesta = await fetch(`${urlBase}${ruta}`, opciones);
    const setCookie = respuesta.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    let json = null;
    if (respuesta.status !== 204) {
      const texto = await respuesta.text();
      json = texto ? JSON.parse(texto) : null;
    }
    return { status: respuesta.status, json };
  };
  return {
    get: (ruta) => solicitar(ruta),
    post: (ruta, cuerpo) => solicitar(ruta, { metodo: 'POST', cuerpo }),
    put: (ruta, cuerpo) => solicitar(ruta, { metodo: 'PUT', cuerpo }),
    patch: (ruta, cuerpo) => solicitar(ruta, { metodo: 'PATCH', cuerpo }),
    delete: (ruta) => solicitar(ruta, { metodo: 'DELETE' }),
    olvidarCookie: () => { cookie = null; },
  };
}

// Levanta `app` en un puerto efímero del loopback y devuelve { urlBase, servidor }.
function levantarServidor(app) {
  return new Promise((resolver, rechazar) => {
    const servidor = http.createServer(app);
    servidor.listen(0, '127.0.0.1', () => {
      const { port } = servidor.address();
      resolver({ urlBase: `http://127.0.0.1:${port}`, servidor });
    });
    servidor.on('error', rechazar);
  });
}

const cerrarServidor = (servidor) => new Promise((resolver) => servidor.close(() => resolver()));

module.exports = { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor };
