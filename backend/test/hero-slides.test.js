// Hero slider: orden/filtrado público, referencias vencidas o borradas, validaciones y reordenamiento
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

// BD temporal propia: se fija ANTES de cargar los módulos que abren la conexión
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'mp_hero_'));
process.env.DB_PATH = path.join(carpeta, 'prueba.db');
process.env.UPLOADS_DIR = path.join(carpeta, 'uploads');

const { ejecutar, obtener, listar, cerrar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const hero = require('../src/modules/hero/hero.servicio');

const IMG = '/uploads/ejemplo-1.jpg';
const esValidacion = (e) => e.estado === 422 && e.codigo === 'VALIDACION';

test.before(async () => {
  await sembrar();
  await sembrar(); // idempotencia: no debe duplicar slides
});

test.after(async () => {
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('la semilla crea 4 slides una sola vez con duraciones 5,7,9,6', async () => {
  const filas = await listar('SELECT tipo, duracion_segundos FROM hero_slides ORDER BY posicion, id');
  assert.deepStrictEqual(filas.map((f) => f.duracion_segundos), [5, 7, 9, 6]);
  assert.deepStrictEqual(filas.map((f) => f.tipo), ['promocion', 'producto', 'evento', 'personalizado']);
});

test('público: solo activos, ordenados por posicion e id, con CTA por defecto', async () => {
  const inactivo = await hero.crear({ tipo: 'personalizado', titulo: 'Oculto', imagen_ruta: IMG, activo: false });
  const { datos } = await hero.listarPublico();
  assert.ok(!datos.some((d) => d.id === inactivo.datos.id));
  const pos = datos.map((d) => [d.posicion, d.id]);
  assert.deepStrictEqual(pos, [...pos].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  const promo = datos.find((d) => d.tipo === 'promocion');
  assert.strictEqual(promo.ctaUrl, '/descuentos');
  assert.strictEqual(promo.ctaTexto, 'Ver descuentos');
  const prod = datos.find((d) => d.tipo === 'producto');
  assert.strictEqual(prod.ctaUrl, `/producto/${prod.referencia.slug}`);
  assert.ok(Array.isArray(prod.referencia.variantes));
  assert.strictEqual(datos.find((d) => d.tipo === 'evento').ctaUrl, '/#eventos');
  assert.strictEqual(datos.find((d) => d.tipo === 'personalizado').referencia, null);
  await hero.eliminar(inactivo.datos.id);
});

test('omite promoción vencida y referencia borrada (ON DELETE SET NULL conserva el slide)', async () => {
  const promo = await ejecutar(`INSERT INTO promociones (titulo, tipo, valor, fecha_inicio, fecha_fin)
    VALUES ('Promo test vencida', 'porcentaje', 5, '2000-01-01', '2000-02-01')`);
  const vencida = await hero.crear({ tipo: 'promocion', promocion_id: promo.id });
  const ev = await ejecutar(`INSERT INTO eventos (titulo, fecha_inicio) VALUES ('Evento test', '2999-01-01')`);
  const deEvento = await hero.crear({ tipo: 'evento', evento_id: ev.id, titulo: 'Propio' });

  let { datos } = await hero.listarPublico();
  assert.ok(!datos.some((d) => d.id === vencida.datos.id), 'promoción vencida omitida');
  assert.strictEqual(datos.find((d) => d.id === deEvento.datos.id).titulo, 'Propio');

  await ejecutar('DELETE FROM eventos WHERE id = ?', [ev.id]);
  const fila = await obtener('SELECT * FROM hero_slides WHERE id = ?', [deEvento.datos.id]);
  assert.ok(fila, 'el slide se conserva');
  assert.strictEqual(fila.evento_id, null);
  ({ datos } = await hero.listarPublico());
  assert.ok(!datos.some((d) => d.id === deEvento.datos.id), 'slide huérfano omitido');

  const admin = (await hero.listarAdmin()).datos;
  assert.strictEqual(admin.find((d) => d.id === deEvento.datos.id).estadoReferencia, 'sin_referencia');
  assert.strictEqual(admin.find((d) => d.id === vencida.datos.id).estadoReferencia, 'no_vigente');
  await hero.eliminar(vencida.datos.id);
  await hero.eliminar(deEvento.datos.id);
});

test('cta_url: rechaza javascript:, //, http:, data: y espacios; acepta ruta interna y https', async () => {
  for (const url of ['javascript:alert(1)', '//evil.com', 'http://x.com', 'data:text/html,x', '/con espacio', 'https://']) {
    await assert.rejects(hero.crear({ tipo: 'personalizado', titulo: 'T', imagen_ruta: IMG, cta_texto: 'Ir', cta_url: url }), esValidacion, url);
  }
  assert.strictEqual(hero.validarCtaUrl('/cascos'), '/cascos');
  assert.strictEqual(hero.validarCtaUrl('https://motoplanet.co/x'), 'https://motoplanet.co/x');
  await assert.rejects(hero.crear({ tipo: 'personalizado', titulo: 'T', imagen_ruta: IMG, cta_url: '/cascos' }), esValidacion);
});

test('duracion_segundos fuera de rango o no entera es rechazada', async () => {
  for (const d of [hero.DURACION_MIN - 1, hero.DURACION_MAX + 1, 5.5, '6']) {
    await assert.rejects(hero.crear({ tipo: 'personalizado', titulo: 'T', imagen_ruta: IMG, duracion_segundos: d }), esValidacion, String(d));
  }
  const ok = await hero.crear({ tipo: 'personalizado', titulo: 'T', imagen_ruta: IMG, duracion_segundos: hero.DURACION_MAX });
  assert.strictEqual(ok.datos.duracion_segundos, 30);
  await hero.eliminar(ok.datos.id);
});

test('otras validaciones: tipo, referencia inexistente, personalizado sin imagen, activo estricto, imagen insegura', async () => {
  await assert.rejects(hero.crear({ tipo: 'banner' }), esValidacion);
  await assert.rejects(hero.crear({ tipo: 'producto', producto_id: 999999 }), esValidacion);
  await assert.rejects(hero.crear({ tipo: 'producto' }), esValidacion);
  await assert.rejects(hero.crear({ tipo: 'personalizado', titulo: 'T' }), esValidacion);
  await assert.rejects(hero.crear({ tipo: 'personalizado', titulo: 'T', imagen_ruta: IMG, activo: 'si' }), esValidacion);
  await assert.rejects(hero.crear({ tipo: 'personalizado', titulo: 'T', imagen_ruta: '/uploads/../x.jpg' }), esValidacion);
  await assert.rejects(hero.cambiarEstado(1, { activo: 1 }), esValidacion);
});

test('crear sin posicion asigna MAX+1', async () => {
  const { maximo } = await obtener('SELECT MAX(posicion) AS maximo FROM hero_slides');
  const s = await hero.crear({ tipo: 'personalizado', titulo: 'Nuevo', imagen_ruta: IMG });
  assert.strictEqual(s.datos.posicion, maximo + 1);
  await hero.eliminar(s.datos.id);
});

test('reordenar exige todos los ids sin repetir y reasigna 0..n-1', async () => {
  const ids = (await listar('SELECT id FROM hero_slides ORDER BY posicion, id')).map((f) => f.id);
  await assert.rejects(hero.reordenar({ ids: ids.slice(1) }), esValidacion);
  await assert.rejects(hero.reordenar({ ids: [...ids.slice(1), ids[1]] }), esValidacion);
  await assert.rejects(hero.reordenar({ ids: [...ids, 999999] }), esValidacion);
  const invertidos = [...ids].reverse();
  const { datos } = await hero.reordenar({ ids: invertidos });
  assert.deepStrictEqual(datos.map((d) => d.id), invertidos);
  assert.deepStrictEqual(datos.map((d) => d.posicion), invertidos.map((_, i) => i));
});
