const { Router } = require('express');
const auth = require('./auth.rutas');
const imagenes = require('./imagenes.rutas');
const recursos = require('./recursos');
const { requerirSesion, requerirRol } = require('./sesion');
const { soloAdmin, adminOVendedor } = require('./autorizacion');

const router = Router();
// Catálogo (categorías, marcas, colores, guías de tallas, productos): el vendedor necesita
// CONSULTARLO (GET) para armar el carrito del POS interno, pero la escritura (POST/PUT/DELETE)
// sigue siendo exclusiva de administrador. El montaje general se abre a ambos roles
// y cada router restringe localmente sus rutas de escritura (mismo patrón que inventario/ventas).
const lecturaCatalogo = requerirRol('administrador', 'vendedor');

router.use('/auth', auth);
router.use(requerirSesion);

router.use('/categorias', lecturaCatalogo, recursos.categorias);
router.use('/subcategorias', lecturaCatalogo, recursos.subcategorias);
router.use('/marcas', lecturaCatalogo, recursos.marcas);
router.use('/colores', lecturaCatalogo, recursos.colores);
router.use('/guias-tallas', lecturaCatalogo, require('../guias-tallas/guias-tallas.rutas'));
router.use('/productos', lecturaCatalogo, recursos.productos);
router.use('/', imagenes.router);
router.use('/promociones', soloAdmin, recursos.promociones);
router.use('/eventos', soloAdmin, recursos.eventos);
router.use('/hero-slides', soloAdmin, require('../hero/hero.admin.rutas'));
router.use('/sedes', soloAdmin, recursos.sedes);
router.use('/tienda', soloAdmin, recursos.tienda);
// Copia de seguridad y purga total de la BD: exclusivo administrador, acción irreversible.
router.use('/bd', soloAdmin, require('../bd/bd.rutas'));
router.use('/sesion', require('./sesion-sede.rutas'));
// Usuarios: el CRUD completo es exclusivo de administrador, pero GET /activos-venta (listado
// acotado para el selector "¿Quién atendió al cliente?") también debe ser accesible a
// vendedor; la restricción fina se aplica DENTRO del propio router (ver recursos.js), por eso
// aquí se monta sin soloAdmin y se delega la autorización local a cada ruta.
router.use('/usuarios', recursos.usuarios);
router.use('/usuarios', soloAdmin, require('../usuarios/usuario-sedes.rutas'));
// Inventario/contactos/ventas tocan operación comercial sensible (stock, datos de clientes,
// registro de ventas): se habilitan tanto a administradores como a vendedores (venta en
// tienda física multisede); las operaciones sensibles (ajustes de stock, anulación,
// devoluciones, PUT/estado de contactos) se restringen localmente dentro de cada router.
router.use('/inventario', adminOVendedor, require('../inventario/inventario.rutas'));
router.use('/contactos', adminOVendedor, require('../contactos/contactos.admin.rutas'));
// Borradores de "Nueva venta": se monta ANTES del router de ventas para que
// /ventas/borradores no sea capturado por /ventas/:id.
router.use('/ventas/borradores', adminOVendedor, require('../ventas/venta-borradores.rutas'));
router.use('/ventas', adminOVendedor, require('../ventas/ventas.rutas'));
router.use('/medios-pago', adminOVendedor, require('../ventas/medios-pago.rutas'));
router.use('/dashboard-comercial', adminOVendedor, require('../dashboard-comercial/dashboard-comercial.rutas'));
router.use('/caja', adminOVendedor, require('../caja/caja.rutas'));
router.use('/creditos', adminOVendedor, require('../caja/creditos.rutas'));

module.exports = router;
