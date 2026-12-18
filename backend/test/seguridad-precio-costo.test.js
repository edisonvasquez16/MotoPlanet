// Seguridad: los endpoints públicos (/api/*, sin /admin) nunca deben exponer precio_costo,
// utilidad, margen ni costo_unitario en ninguna respuesta JSON.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_seguridad_precio_');

const { cerrar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;

const CLAVES_PROHIBIDAS = ['precio_costo', 'precioCosto', 'utilidad', 'margen', 'costo_unitario', 'costoUnitario'];

const sinClavesProhibidas = (json) => {
  const texto = JSON.stringify(json);
  for (const clave of CLAVES_PROHIBIDAS) {
    assert.ok(!texto.includes(`"${clave}"`), `la clave "${clave}" no debe aparecer en una respuesta pública: ${texto.slice(0, 300)}`);
  }
};

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('/api/productos nunca expone precio_costo/utilidad/margen', async () => {
  const r = await cliente.get('/api/productos?limite=50');
  assert.strictEqual(r.status, 200);
  sinClavesProhibidas(r.json);
});

test('/api/productos/:slug nunca expone precio_costo/utilidad/margen', async () => {
  const lista = await cliente.get('/api/productos?limite=1');
  const slug = lista.json.datos[0].slug;
  const r = await cliente.get(`/api/productos/${slug}`);
  assert.strictEqual(r.status, 200);
  sinClavesProhibidas(r.json);
});

test('/api/productos/filtros nunca expone precio_costo/utilidad/margen', async () => {
  const r = await cliente.get('/api/productos/filtros');
  assert.strictEqual(r.status, 200);
  sinClavesProhibidas(r.json);
});

test('/api/promociones nunca expone precio_costo/utilidad/margen', async () => {
  const r = await cliente.get('/api/promociones');
  assert.strictEqual(r.status, 200);
  sinClavesProhibidas(r.json);
});
