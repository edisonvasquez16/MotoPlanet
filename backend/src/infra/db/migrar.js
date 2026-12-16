const fs = require('fs');
const path = require('path');
const { ejecutar, listar, exec } = require('./conexion');

const carpeta = path.join(__dirname, 'migraciones');

async function migrar() {
  await ejecutar(
    'CREATE TABLE IF NOT EXISTS migraciones (nombre TEXT PRIMARY KEY, aplicada_en TEXT NOT NULL DEFAULT (datetime(\'now\')))'
  );
  const aplicadas = new Set((await listar('SELECT nombre FROM migraciones')).map((m) => m.nombre));
  const archivos = fs.readdirSync(carpeta).filter((f) => f.endsWith('.sql')).sort();
  for (const archivo of archivos) {
    if (aplicadas.has(archivo)) continue;
    await ejecutar('BEGIN');
    try {
      await exec(fs.readFileSync(path.join(carpeta, archivo), 'utf8'));
      await ejecutar('INSERT INTO migraciones (nombre) VALUES (?)', [archivo]);
      await ejecutar('COMMIT');
      console.log(`Migración aplicada: ${archivo}`);
    } catch (error) {
      await ejecutar('ROLLBACK');
      throw error;
    }
  }
}

module.exports = { migrar };

if (require.main === module) {
  migrar()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
