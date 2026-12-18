// Integración: variante con precio_costo propio no afecta otras variantes/colores; enriquecimiento
// de margen/utilidad/alertaMargenBajo en endpoints admin.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_variantes_costo_');

const { cerrar } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('variante con precioCosto propio no afecta otras variantes; margen/utilidad/alertaMargenBajo se calculan por variante', async () => {
  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Variantes Costo Prueba' });
  const colores = await cliente.get('/api/admin/colores');
  const colorId = colores.json.datos[0].id;

  // Producto base: costo 85 (margen = (100-85)/100*100 = 15%, justo en el umbral, NO es "bajo")
  // Variante L: costo propio 90 (margen = 10%, SÍ bajo). Variante M: hereda costo del producto.
  const producto = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Producto Variantes Costo Prueba',
    precio_venta: 100,
    precio_costo: 85,
    colores: [{
      colorId,
      variantes: [
        { talla: 'M', precioVenta: 100 }, // hereda precioCosto del producto (85)
        { talla: 'L', precioVenta: 100, precioCosto: 90 }, // costo propio: más caro, margen bajo
      ],
    }],
  });
  assert.strictEqual(producto.status, 201, JSON.stringify(producto.json));
  const id = producto.json.datos.id;

  const releido = await cliente.get(`/api/admin/productos/${id}`);
  const color = releido.json.datos.colores[0];
  const m = color.variantes.find((v) => v.talla === 'M');
  const l = color.variantes.find((v) => v.talla === 'L');

  assert.strictEqual(m.precioCosto, null, 'M no tiene costo propio (hereda)');
  assert.strictEqual(m.margen, 15);
  assert.strictEqual(m.alertaMargenBajo, false, 'margen de 15% no es "bajo" (umbral estricto <15)');

  assert.strictEqual(l.precioCosto, 90, 'L tiene su propio costo, independiente del producto y de M');
  assert.strictEqual(l.utilidad, 10);
  assert.strictEqual(l.alertaMargenBajo, true, 'margen de 10% sí es bajo');

  // El producto expone su propio margen/utilidad/alerta también
  assert.strictEqual(releido.json.datos.utilidad, 15);
  assert.strictEqual(releido.json.datos.margen, 15);
  assert.strictEqual(releido.json.datos.alertaMargenBajo, false);
});
