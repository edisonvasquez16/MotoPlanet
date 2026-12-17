const { Router } = require('express');
const auth = require('./auth.rutas');
const imagenes = require('./imagenes.rutas');
const recursos = require('./recursos');
const { requerirSesion, requerirRol } = require('./sesion');

const router = Router();
const editores = requerirRol('administrador', 'editor');
const soloAdmin = requerirRol('administrador');

router.use('/auth', auth);
router.use(requerirSesion);

router.use('/categorias', editores, recursos.categorias);
router.use('/subcategorias', editores, recursos.subcategorias);
router.use('/marcas', editores, recursos.marcas);
router.use('/colores', editores, recursos.colores);
router.use('/guias-tallas', editores, require('../guias-tallas/guias-tallas.rutas'));
router.use('/motos-modelos', editores, recursos.motosModelos);
router.use('/cascos-modelos', editores, recursos.cascosModelos);
router.use('/productos', editores, recursos.productos);
router.use('/', editores, imagenes.router);
router.use('/promociones', editores, recursos.promociones);
router.use('/eventos', editores, recursos.eventos);
router.use('/hero-slides', editores, require('../hero/hero.admin.rutas'));
router.use('/sedes', soloAdmin, recursos.sedes);
router.use('/tienda', soloAdmin, recursos.tienda);
router.use('/usuarios', soloAdmin, recursos.usuarios);
// Inventario/contactos/ventas tocan operación comercial sensible (stock, datos de clientes,
// registro de ventas): se restringen a administradores, no a editores de catálogo.
router.use('/inventario', soloAdmin, require('../inventario/inventario.rutas'));
router.use('/contactos', soloAdmin, require('../contactos/contactos.admin.rutas'));
router.use('/ventas', soloAdmin, require('../ventas/ventas.rutas'));

module.exports = router;
