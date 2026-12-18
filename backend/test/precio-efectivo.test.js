// Consistencia: precio efectivo en SQL == calcularPrecioConDescuento (shared/precios.js)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

// BD temporal propia: se fija ANTES de cargar los módulos que abren la conexión
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'mp_test_'));
process.env.DB_PATH = path.join(carpeta, 'prueba.db');
process.env.UPLOADS_DIR = path.join(carpeta, 'uploads');

const { listar, cerrar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const repo = require('../src/modules/catalogo/catalogo.repositorio');
const { calcularPrecioConDescuento } = require('../src/shared/precios');
const { hoyIso } = require('../src/shared/validacion');

test.after(async () => {
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('precio efectivo SQL coincide con la fórmula compartida', async () => {
  await sembrar(); // migra y siembra la BD temporal
  const hoy = hoyIso();
  const filas = await listar(`SELECT p.id, p.precio_venta, ${repo.PRECIO_EFECTIVO} AS efectivo FROM productos p`, [hoy]);
  assert.ok(filas.length > 0);
  for (const f of filas) {
    const promos = await repo.promocionesVigentesDe([f.id], hoy);
    const esperado = f.precio_venta == null ? null : (calcularPrecioConDescuento(f.precio_venta, promos) ?? f.precio_venta);
    assert.strictEqual(f.efectivo, esperado, `producto ${f.id}`);
  }
});
