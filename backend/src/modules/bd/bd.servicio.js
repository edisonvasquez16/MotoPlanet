const fs = require('fs');
const path = require('path');
const { db, ejecutar, cerrar } = require('../../infra/db/conexion');
const { rutaBackups, rutaDb, carpetaUploads } = require('../../config/entorno');
const { ErrorApi } = require('../../shared/errores');

const PATRON_BACKUP = /^motoplanet_\d{4}-\d{2}-\d{2}\.db$/;

const nombreBackupHoy = () => `motoplanet_${new Date().toISOString().slice(0, 10)}.db`;

// Genera (o reemplaza) el backup del día actual usando VACUUM INTO, que crea una copia
// consistente y compacta de la BD en un único archivo.
const generarBackup = () =>
  new Promise((resolver, rechazar) => {
    fs.mkdirSync(rutaBackups, { recursive: true });
    const archivo = nombreBackupHoy();
    const rutaCompleta = path.join(rutaBackups, archivo);
    if (fs.existsSync(rutaCompleta)) fs.rmSync(rutaCompleta);

    // sqlite3 (node) no soporta parámetros `?` dentro de VACUUM INTO en todas las versiones
    // del driver: la cláusula se arma con interpolación directa. Esto es seguro porque
    // `rutaCompleta` la genera el propio backend (fecha ISO + carpeta configurada), nunca
    // llega texto proveniente del usuario/cliente a esta cadena.
    const sql = `VACUUM INTO ${JSON.stringify(rutaCompleta)}`;
    db.exec(sql, (err) => {
      if (err) return rechazar(err);
      const stat = fs.statSync(rutaCompleta);
      resolver({ archivo, tamanio: stat.size, creadoEn: stat.mtime.toISOString() });
    });
  });

// Lista los backups existentes en rutaBackups, más reciente primero.
const listarBackups = () => {
  if (!fs.existsSync(rutaBackups)) return [];
  return fs
    .readdirSync(rutaBackups)
    .filter((nombre) => PATRON_BACKUP.test(nombre))
    .map((archivo) => {
      const stat = fs.statSync(path.join(rutaBackups, archivo));
      return { archivo, tamanio: stat.size, creadoEn: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.archivo.localeCompare(a.archivo));
};

// Sustituye la BD actual por un backup previo y reinicia el proceso (pm2 lo vuelve a levantar).
const restaurarBackup = async (nombreArchivo) => {
  const base = path.basename(nombreArchivo || '');
  if (base !== nombreArchivo || !PATRON_BACKUP.test(base)) {
    throw new ErrorApi(400, 'BACKUP_INVALIDO', 'Nombre de archivo de backup inválido');
  }
  const origen = path.join(rutaBackups, base);
  if (!fs.existsSync(origen)) throw new ErrorApi(404, 'BACKUP_NO_ENCONTRADO', 'La copia de seguridad no existe');

  await cerrar();

  const destinoDir = path.dirname(rutaDb);
  const temporal = path.join(destinoDir, `.restaurando-${Date.now()}.db`);
  fs.copyFileSync(origen, temporal);
  fs.renameSync(temporal, rutaDb);
};

// Elimina en cascada (hijos → padres) las tablas operativas/transaccionales del negocio,
// preservando los datos base de la tienda:
// - categorias y subcategorias: el usuario pidió explícitamente conservar "Categorías"; las
//   subcategorias se conservan junto con ellas porque dependen de categoria_id y forman parte
//   de la misma jerarquía (borrarlas dejaría inconsistentes las categorías con
//   admite_subcategorias=1). productos/producto_variantes/producto_colores/producto_imagenes
//   igual se borran por completo (y antes, en el orden de la transacción) por lo que no hay
//   conflicto de FKs al dejar categorias/subcategorias intactas.
// - usuarios_admin y roles: se conservan íntegros (todos los usuarios y todos los roles, no
//   solo el que ejecuta la purga).
// - tienda y sedes: datos de la empresa, se conservan íntegros; usuario_sedes también se
//   conserva porque tanto usuarios como sedes permanecen y borrarla rompería asignaciones
//   vigentes sin necesidad.
const purgarTodo = async (usuarioAdminId) => {
  // usuarioAdminId ya no se usa para filtrar ningún DELETE (usuarios_admin y roles se
  // conservan completos), pero se mantiene el parámetro por compatibilidad con la firma
  // del endpoint que invoca esta función (y como posible punto de trazabilidad/log futuro).
  await ejecutar('BEGIN');
  try {
    const tablas = [
      'arqueo_denominaciones', 'arqueos_caja', 'movimientos_caja', 'sesiones_caja', 'cajas',
      'venta_creditos_aplicados', 'creditos_cliente', 'devolucion_items', 'devoluciones',
      'venta_pagos', 'venta_items', 'ventas', 'contadores_comprobante', 'medios_pago',
      'contacto_historial', 'contacto_productos', 'contactos',
      'movimientos_inventario', 'inventario',
      'hero_slides', 'autorizaciones_promocion', 'producto_promocion', 'promociones', 'eventos',
      'producto_imagenes', 'producto_variantes', 'producto_colores', 'productos',
      'guia_tallas_filas', 'guias_tallas', 'colores', 'marcas',
    ];
    for (const tabla of tablas) {
      await ejecutar(`DELETE FROM ${tabla}`);
    }
    await ejecutar('COMMIT');
  } catch (error) {
    await ejecutar('ROLLBACK');
    throw error;
  }

  if (fs.existsSync(carpetaUploads)) {
    for (const nombre of fs.readdirSync(carpetaUploads)) {
      if (nombre === '.gitkeep') continue;
      const rutaArchivo = path.join(carpetaUploads, nombre);
      if (fs.statSync(rutaArchivo).isFile()) fs.rmSync(rutaArchivo);
    }
  }
};

module.exports = { generarBackup, listarBackups, restaurarBackup, purgarTodo, PATRON_BACKUP };
