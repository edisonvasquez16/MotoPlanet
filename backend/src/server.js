const app = require('./app');
const { puerto } = require('./config/entorno');
const { iniciarEsquema } = require('./infra/db/iniciar');
const { obtener } = require('./infra/db/conexion');
const { sembrar } = require('./infra/db/seed');

async function arrancar() {
  // El esquema es idempotente (CREATE TABLE/INDEX IF NOT EXISTS) y se aplica en cada arranque.
  await iniciarEsquema();

  // Instalación desde cero: si no existe la fila de tienda (id = 1), la base de datos
  // acaba de ser creada sin datos. En ese caso se siembra automáticamente para que el
  // sitio público no quede mostrando "La tienda no está configurada".
  const tienda = await obtener('SELECT id FROM tienda WHERE id = 1');
  if (!tienda) {
    console.log('Instalación vacía detectada (sin datos en "tienda"): ejecutando siembra automática...');
    await sembrar();
    console.log('Siembra automática completada.');
  }

  app.listen(puerto, () =>
    console.log(
      `API MotoPlanet escuchando en el puerto ${puerto} (NODE_ENV=${process.env.NODE_ENV || 'development'})`
    )
  );
}

arrancar().catch((e) => {
  console.error('Error al iniciar el servidor:', e);
  process.exit(1);
});
