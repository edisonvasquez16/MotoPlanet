const fs = require('fs');
const path = require('path');
const { exec } = require('./conexion');

const rutaEsquema = path.join(__dirname, 'esquema.sql');

// Aplica el esquema completo de la base de datos. Es seguro ejecutarlo en cada arranque:
// todas las sentencias usan CREATE TABLE/INDEX IF NOT EXISTS e INSERT OR IGNORE, por lo que
// no existe ningún mecanismo de "migraciones aplicadas" que rastrear.
async function iniciarEsquema() {
  await exec(fs.readFileSync(rutaEsquema, 'utf8'));
}

module.exports = { iniciarEsquema };

if (require.main === module) {
  iniciarEsquema()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
