// Integración: nuevo medio de pago "Addi/Esmiopción" en caja (estado en vivo y snapshot de cierre).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { prepararEntornoDb, crearClienteConCookies, levantarServidor, cerrarServidor } = require('./ayuda-servidor');

const carpeta = prepararEntornoDb('mp_integ_caja_addi_');

const { cerrar, obtener } = require('../src/infra/db/conexion');
const { sembrar } = require('../src/infra/db/seed');
const { adminInicial } = require('../src/config/entorno');
const app = require('../src/app');

let urlBase;
let servidor;
let cliente;
let productoId;
let sedeId;
let medioPagoAddiId;

test.before(async () => {
  await sembrar();
  ({ urlBase, servidor } = await levantarServidor(app));
  cliente = crearClienteConCookies(urlBase);
  await cliente.post('/api/admin/auth/login', { email: adminInicial.email, password: adminInicial.password });

  const categoria = await cliente.post('/api/admin/categorias', { nombre: 'Categoría Caja Addi Prueba' });
  const producto = await cliente.post('/api/admin/productos', {
    categoria_id: categoria.json.datos.id,
    nombre: 'Producto Caja Addi Prueba',
    precio_venta: 150000,
    precio_costo: 90000,
  });
  productoId = producto.json.datos.id;

  const sedes = await cliente.get('/api/admin/sedes');
  sedeId = sedes.json.datos[0].id;

  await cliente.post('/api/admin/inventario/ajuste', {
    sedeId, productoId, tipo: 'entrada', cantidad: 10, motivo: 'Carga para prueba de caja Addi',
  });

  await cliente.post('/api/admin/caja/abrir', { sedeId, fondoInicial: 50000 });

  const medioPago = await obtener("SELECT id FROM medios_pago WHERE nombre = 'Addi/Esmiopción'");
  assert.ok(medioPago, 'el seed debe incluir el medio de pago Addi/Esmiopción');
  medioPagoAddiId = medioPago.id;
});

test.after(async () => {
  await cerrarServidor(servidor);
  await cerrar();
  fs.rmSync(carpeta, { recursive: true, force: true });
});

test('venta pagada 100% con Addi/Esmiopción requiere referencia y se refleja en el estado de caja en vivo', async () => {
  // Sin referencia: debe rechazar la venta porque requiere_referencia = 1.
  const sinReferencia = await cliente.post('/api/admin/ventas', {
    sedeId,
    items: [{ productoId, cantidad: 1, precioUnitario: 150000 }],
    pagos: [{ medioPagoId: medioPagoAddiId, valor: 150000 }],
  });
  assert.strictEqual(sinReferencia.status, 422, JSON.stringify(sinReferencia.json));

  const venta = await cliente.post('/api/admin/ventas', {
    sedeId,
    items: [{ productoId, cantidad: 1, precioUnitario: 150000 }],
    pagos: [{ medioPagoId: medioPagoAddiId, valor: 150000, referencia: 'ADDI-REF-001' }],
  });
  assert.strictEqual(venta.status, 201, JSON.stringify(venta.json));

  const estado = await cliente.get(`/api/admin/caja/estado?sedeId=${sedeId}`);
  assert.strictEqual(estado.status, 200, JSON.stringify(estado.json));
  assert.strictEqual(estado.json.datos.totales.totalAddi, 150000);
  assert.strictEqual(estado.json.datos.totales.totalTarjeta, 0);
  assert.strictEqual(estado.json.datos.totales.totalTransferencia, 0);
  // Addi no afecta efectivo: no debe sumar al efectivo esperado por encima del fondo inicial.
  assert.strictEqual(estado.json.datos.totales.efectivoEsperado, 50000);
});

test('al cerrar la sesión, total_addi_snapshot persiste igual al total en vivo', async () => {
  const estadoPrevio = await cliente.get(`/api/admin/caja/estado?sedeId=${sedeId}`);
  const sesionId = estadoPrevio.json.datos.sesionId;
  const totalAddiEnVivo = estadoPrevio.json.datos.totales.totalAddi;

  const arqueo = await cliente.post('/api/admin/caja/arqueo', { sesionId, efectivoContado: 50000 });
  assert.strictEqual(arqueo.status, 201, JSON.stringify(arqueo.json));

  const cierre = await cliente.post('/api/admin/caja/cerrar', { sesionId });
  assert.strictEqual(cierre.status, 200, JSON.stringify(cierre.json));

  const sesionCerrada = await obtener('SELECT total_addi_snapshot FROM sesiones_caja WHERE id = ?', [sesionId]);
  assert.strictEqual(sesionCerrada.total_addi_snapshot, totalAddiEnVivo);
  assert.strictEqual(sesionCerrada.total_addi_snapshot, 150000);
});
