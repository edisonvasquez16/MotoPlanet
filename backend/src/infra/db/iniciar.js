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

  // `calcula_iva`/`iva_porcentaje_general`: activan el cálculo de IVA en facturación de ventas
  // y definen la tarifa general heredable por ítem (ver nota junto al CREATE TABLE tienda en
  // esquema.sql).
  await agregarColumnaSiNoExiste('tienda', 'calcula_iva', 'INTEGER NOT NULL DEFAULT 0 CHECK (calcula_iva IN (0,1))');
  await agregarColumnaSiNoExiste('tienda', 'iva_porcentaje_general', 'REAL CHECK (iva_porcentaje_general IS NULL OR (iva_porcentaje_general >= 0 AND iva_porcentaje_general <= 100))');

  // `iva_porcentaje`/`base_gravable`/`iva_valor`: snapshot histórico de IVA por ítem de venta,
  // calculado al confirmar la venta (ver nota junto al CREATE TABLE venta_items en esquema.sql).
  await agregarColumnaSiNoExiste('venta_items', 'iva_porcentaje', 'REAL CHECK (iva_porcentaje IS NULL OR (iva_porcentaje >= 0 AND iva_porcentaje <= 100))');
  await agregarColumnaSiNoExiste('venta_items', 'base_gravable', 'INTEGER CHECK (base_gravable IS NULL OR base_gravable >= 0)');
  await agregarColumnaSiNoExiste('venta_items', 'iva_valor', 'INTEGER CHECK (iva_valor IS NULL OR iva_valor >= 0)');

  await agregarColumnaSiNoExiste('medios_pago', 'requiere_referencia', 'INTEGER NOT NULL DEFAULT 0 CHECK (requiere_referencia IN (0, 1))');
  await agregarColumnaSiNoExiste('venta_pagos', 'referencia', 'TEXT');

  // `afecta_efectivo`: indica si el medio de pago mueve el efectivo físico de caja (ver nota
  // junto al CREATE TABLE medios_pago en esquema.sql).
  await agregarColumnaSiNoExiste('medios_pago', 'afecta_efectivo', 'INTEGER NOT NULL DEFAULT 1 CHECK (afecta_efectivo IN (0, 1))');
  // `sesion_caja_id`: sesión de caja bajo la cual se registró la venta (ver nota junto al
  // CREATE TABLE ventas en esquema.sql).
  await agregarColumnaSiNoExiste('ventas', 'sesion_caja_id', 'INTEGER REFERENCES sesiones_caja(id)');

  // `total_addi_snapshot`: total pagado con el medio "Addi/Esmiopción" congelado al cierre de
  // la sesión de caja, igual que las demás columnas *_snapshot (ver nota junto al CREATE TABLE
  // sesiones_caja en esquema.sql).
  await agregarColumnaSiNoExiste('sesiones_caja', 'total_addi_snapshot', 'INTEGER');

  // Índice único de comprobante por sede: depende de la columna numero_comprobante, así que se
  // crea aquí (tras garantizar que la columna existe) en vez de en esquema.sql.
  await ejecutar(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_ventas_comprobante_sede ON ventas(sede_id, numero_comprobante)
     WHERE numero_comprobante IS NOT NULL`
  );

  // `cantidad`/`precio_unitario`: cotización real por ítem consultado (ver nota junto al
  // CREATE TABLE contacto_productos en esquema.sql). `precio_unitario` es nullable: el público
  // nunca lo fija, solo el vendedor en atención.
  await agregarColumnaSiNoExiste('contacto_productos', 'cantidad', 'INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0)');
  await agregarColumnaSiNoExiste(
    'contacto_productos',
    'precio_unitario',
    'INTEGER CHECK (precio_unitario IS NULL OR precio_unitario >= 0)'
  );
}

// Migra los valores viejos de `contactos.estado` (enum de 3 valores) al enum vigente de 6
// valores (ver nota junto al CREATE TABLE contactos en esquema.sql). Es idempotente: cada
// UPDATE solo afecta filas que todavía tengan el valor viejo, por lo que puede ejecutarse en
// cada arranque sin duplicar efectos ni tocar filas ya migradas.
async function migrarEstadosContactos() {
  await ejecutar("UPDATE contactos SET estado = 'NUEVA' WHERE estado = 'ABIERTO'");
  await ejecutar("UPDATE contactos SET estado = 'EN_ATENCION' WHERE estado = 'INCONCLUSO'");
  await ejecutar("UPDATE contactos SET estado = 'NO_CONCRETADA' WHERE estado = 'CERRADO'");
}

// Aplica el esquema completo de la base de datos. Es seguro ejecutarlo en cada arranque:
// todas las sentencias usan CREATE TABLE/INDEX IF NOT EXISTS e INSERT OR IGNORE, por lo que
// no existe ningún mecanismo de "migraciones aplicadas" que rastrear.
async function iniciarEsquema() {
  await exec(fs.readFileSync(rutaEsquema, 'utf8'));
  await agregarColumnasNuevas();
  await migrarEstadosContactos();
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
