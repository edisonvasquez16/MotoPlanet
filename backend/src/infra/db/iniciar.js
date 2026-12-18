const fs = require('fs');
const path = require('path');
const { exec, listar, ejecutar } = require('./conexion');

const rutaEsquema = path.join(__dirname, 'esquema.sql');

// SQLite no soporta "ALTER TABLE ... ADD COLUMN IF NOT EXISTS", así que para agregar columnas
// de forma idempotente a tablas ya existentes se consulta PRAGMA table_info y solo se ejecuta
// el ALTER TABLE si la columna aún no existe. `definicionSql` es el fragmento completo tal como
// iría después de "ADD COLUMN" (tipo, DEFAULT, CHECK, REFERENCES...).
async function agregarColumnaSiNoExiste(tabla, columna, definicionSql) {
  const columnas = await listar(`PRAGMA table_info(${tabla})`);
  const existe = columnas.some((c) => c.name === columna);
  if (!existe) {
    await ejecutar(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicionSql}`);
  }
}

// Columnas nuevas agregadas a tablas ya existentes, de forma idempotente (ver nota en
// agregarColumnaSiNoExiste). Documentadas también como comentario junto a cada CREATE TABLE
// original en esquema.sql.
async function agregarColumnasNuevas() {
  await agregarColumnaSiNoExiste('ventas', 'canal', "TEXT NOT NULL DEFAULT 'TIENDA' CHECK (canal IN ('TIENDA','WEB'))");
  await agregarColumnaSiNoExiste('ventas', 'estado', "TEXT NOT NULL DEFAULT 'CONFIRMADA' CHECK (estado IN ('CONFIRMADA','ANULADA'))");
  await agregarColumnaSiNoExiste('ventas', 'numero_comprobante', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'total', 'INTEGER CHECK (total IS NULL OR total >= 0)');
  await agregarColumnaSiNoExiste('ventas', 'cliente_ocasional_nombre', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'cliente_ocasional_telefono', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'motivo_anulacion', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'anulado_por', 'INTEGER REFERENCES usuarios_admin(id)');
  await agregarColumnaSiNoExiste('ventas', 'anulado_en', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'tienda_nombre_snapshot', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'tienda_nit_snapshot', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'tienda_razon_social_snapshot', 'TEXT');
  await agregarColumnaSiNoExiste('ventas', 'tienda_direccion_snapshot', 'TEXT');
  // `atendido_por_id`: quien atendió comercialmente al cliente (puede diferir de
  // usuario_admin_id, que es quien confirma/registra la venta). Ver nota junto al CREATE TABLE
  // ventas en esquema.sql.
  await agregarColumnaSiNoExiste('ventas', 'atendido_por_id', 'INTEGER REFERENCES usuarios_admin(id)');

  await agregarColumnaSiNoExiste('venta_items', 'descuento_unitario', 'INTEGER NOT NULL DEFAULT 0 CHECK (descuento_unitario >= 0)');

  await agregarColumnaSiNoExiste('tienda', 'nit', 'TEXT');
  await agregarColumnaSiNoExiste('tienda', 'razon_social', 'TEXT');
  await agregarColumnaSiNoExiste('tienda', 'logo_ruta', 'TEXT');

  await agregarColumnaSiNoExiste('medios_pago', 'requiere_referencia', 'INTEGER NOT NULL DEFAULT 0 CHECK (requiere_referencia IN (0, 1))');
  await agregarColumnaSiNoExiste('venta_pagos', 'referencia', 'TEXT');

  // `afecta_efectivo`: indica si el medio de pago mueve el efectivo físico de caja (ver nota
  // junto al CREATE TABLE medios_pago en esquema.sql).
  await agregarColumnaSiNoExiste('medios_pago', 'afecta_efectivo', 'INTEGER NOT NULL DEFAULT 1 CHECK (afecta_efectivo IN (0, 1))');
  // `sesion_caja_id`: sesión de caja bajo la cual se registró la venta (ver nota junto al
  // CREATE TABLE ventas en esquema.sql).
  await agregarColumnaSiNoExiste('ventas', 'sesion_caja_id', 'INTEGER REFERENCES sesiones_caja(id)');

  // Índice único de comprobante por sede: depende de la columna numero_comprobante, así que se
  // crea aquí (tras garantizar que la columna existe) en vez de en esquema.sql.
  await ejecutar(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_comprobante_sede ON ventas(sede_id, numero_comprobante)
     WHERE numero_comprobante IS NOT NULL`
  );
}

// Aplica el esquema completo de la base de datos. Es seguro ejecutarlo en cada arranque:
// todas las sentencias usan CREATE TABLE/INDEX IF NOT EXISTS e INSERT OR IGNORE, por lo que
// no existe ningún mecanismo de "migraciones aplicadas" que rastrear.
async function iniciarEsquema() {
  await exec(fs.readFileSync(rutaEsquema, 'utf8'));
  await agregarColumnasNuevas();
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
