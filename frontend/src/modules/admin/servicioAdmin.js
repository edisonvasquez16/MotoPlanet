import { solicitar } from '../../services/apiClient'
import { emitirCambioCotizaciones } from '../../shared/eventosAdmin'

export const login = (email, password) => solicitar('/admin/auth/login', { metodo: 'POST', cuerpo: { email, password } })
export const logout = () => solicitar('/admin/auth/logout', { metodo: 'POST' })
export const sesionActual = (signal) => solicitar('/admin/auth/yo', { signal })

export const listarRecurso = (recurso, signal) => solicitar(`/admin/${recurso}`, { signal })
export const crearRecurso = (recurso, cuerpo) => solicitar(`/admin/${recurso}`, { metodo: 'POST', cuerpo })
export const actualizarRecurso = (recurso, id, cuerpo) => solicitar(`/admin/${recurso}/${id}`, { metodo: 'PUT', cuerpo })
export const eliminarRecurso = (recurso, id) => solicitar(`/admin/${recurso}/${id}`, { metodo: 'DELETE' })

export const obtenerTiendaAdmin = (signal) => solicitar('/admin/tienda', { signal })
export const guardarTienda = (cuerpo) => solicitar('/admin/tienda', { metodo: 'PUT', cuerpo })

export const obtenerProducto = (id, signal) => solicitar(`/admin/productos/${id}`, { signal })

// Productos con stock real en una sede (para el POS de "Nueva venta"): para vendedor el backend
// ignora sedeId y usa su sede activa; para administrador es obligatorio enviarlo.
export const productosDisponiblesVenta = (sedeId, signal) => solicitar(`/admin/productos/disponibles-venta${sedeId ? `?sedeId=${sedeId}` : ''}`, { signal })

export const listarImagenes = (productoId, signal) => solicitar(`/admin/productos/${productoId}/imagenes`, { signal })
export const subirImagen = (productoId, archivo, textoAlt) => {
  const f = new FormData()
  f.append('imagen', archivo)
  if (textoAlt) f.append('texto_alt', textoAlt)
  return solicitar(`/admin/productos/${productoId}/imagenes`, { metodo: 'POST', formData: f })
}
export const actualizarImagen = (id, cuerpo) => solicitar(`/admin/imagenes/${id}`, { metodo: 'PUT', cuerpo })
export const eliminarImagen = (id) => solicitar(`/admin/imagenes/${id}`, { metodo: 'DELETE' })

// Hero Slider
export const listarHeroSlides = (signal) => solicitar('/admin/hero-slides', { signal })
export const obtenerHeroSlide = (id, signal) => solicitar(`/admin/hero-slides/${id}`, { signal })
export const crearHeroSlide = (cuerpo) => solicitar('/admin/hero-slides', { metodo: 'POST', cuerpo })
export const actualizarHeroSlide = (id, cuerpo) => solicitar(`/admin/hero-slides/${id}`, { metodo: 'PUT', cuerpo })
export const cambiarEstadoHeroSlide = (id, activo) => solicitar(`/admin/hero-slides/${id}/estado`, { metodo: 'PATCH', cuerpo: { activo: !!activo } })
export const reordenarHeroSlides = (ids) => solicitar('/admin/hero-slides/reordenar', { metodo: 'PATCH', cuerpo: { ids } })
export const eliminarHeroSlide = (id) => solicitar(`/admin/hero-slides/${id}`, { metodo: 'DELETE' })
export const subirImagenHero = (archivo) => {
  const f = new FormData()
  f.append('imagen', archivo)
  return solicitar('/admin/hero-slides/imagen', { metodo: 'POST', formData: f })
}

// Marcas: subida del logo (la marca ya debe existir con un id)
export const subirLogoMarca = (marcaId, archivo) => {
  const f = new FormData()
  f.append('imagen', archivo)
  return solicitar(`/admin/marcas/${marcaId}/logo`, { metodo: 'POST', formData: f })
}

// Inventario (no es CRUD genérico: consolidado/por sede + ajuste manual con trazabilidad)
export const listarInventario = (sedeId, signal) => solicitar(`/admin/inventario${sedeId ? `?sede_id=${sedeId}` : ''}`, { signal })
export const listarMovimientosInventario = (params = {}, signal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return solicitar(`/admin/inventario/movimientos${s ? `?${s}` : ''}`, { signal })
}
export const ajustarInventario = (cuerpo) => solicitar('/admin/inventario/ajuste', { metodo: 'POST', cuerpo })

// Contactos (CRM de WhatsApp): filtros, detalle con historial/productos, cambio de estado
export const listarContactos = (params = {}, signal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return solicitar(`/admin/contactos${s ? `?${s}` : ''}`, { signal })
}
export const obtenerContacto = (id, signal) => solicitar(`/admin/contactos/${id}`, { signal })
// Tras un cambio de estado exitoso el contacto puede haber salido (o no) de NUEVA, así que se
// notifica al resto de la pestaña (p. ej. el indicador del menú) para que se actualice sin esperar
// el polling.
export const cambiarEstadoContacto = (id, estado, comentario) => solicitar(`/admin/contactos/${id}/estado`, { metodo: 'PATCH', cuerpo: { estado, comentario } })
  .then((r) => { emitirCambioCotizaciones(); return r })

// Cotización del contacto (productos consultados/acordados): agregar, editar cantidad/precio y
// eliminar ítems. Ver contactos.admin.rutas.js para el contrato exacto (auto-transición a
// COTIZADA al agregar el primer producto). Agregar el primer producto puede auto-transicionar el
// contacto fuera de NUEVA, por eso se emite el aviso aquí también.
export const agregarProductoContacto = (contactoId, cuerpo) => solicitar(`/admin/contactos/${contactoId}/productos`, { metodo: 'POST', cuerpo })
  .then((r) => { emitirCambioCotizaciones(); return r })
export const actualizarProductoContacto = (contactoId, itemId, cuerpo) => solicitar(`/admin/contactos/${contactoId}/productos/${itemId}`, { metodo: 'PATCH', cuerpo })
export const eliminarProductoContacto = (contactoId, itemId) => solicitar(`/admin/contactos/${contactoId}/productos/${itemId}`, { metodo: 'DELETE' })

// Ventas: registro administrativo RETROACTIVO de una venta ya acordada (nunca checkout en línea)
export const listarVentas = (params = {}, signal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return solicitar(`/admin/ventas${s ? `?${s}` : ''}`, { signal })
}
// Confirmar una venta puede auto-transicionar el contacto asociado desde NUEVA/EN_ATENCION a
// VENTA_CONCRETADA en el backend, por lo que se notifica el posible cambio en el conteo.
export const crearVenta = (cuerpo) => solicitar('/admin/ventas', { metodo: 'POST', cuerpo })
  .then((r) => { emitirCambioCotizaciones(); return r })
export const obtenerVenta = (id, signal) => solicitar(`/admin/ventas/${id}`, { signal })
export const anularVenta = (id, motivo) => solicitar(`/admin/ventas/${id}/anular`, { metodo: 'POST', cuerpo: { motivo } })
export const devolverItemsVenta = (id, cuerpo) => solicitar(`/admin/ventas/${id}/devoluciones`, { metodo: 'POST', cuerpo })
export const obtenerComprobanteVenta = (id, signal) => solicitar(`/admin/ventas/${id}/comprobante`, { signal })

// Borradores de "Nueva venta": persistencia del avance del formulario (sin tocar
// inventario/caja/cartera), para poder salir a otra sección y continuar luego.
export const listarBorradoresVenta = (sedeId, signal) =>
  solicitar(`/admin/ventas/borradores${sedeId ? `?sedeId=${sedeId}` : ''}`, { signal })
export const obtenerBorradorVenta = (id, signal) => solicitar(`/admin/ventas/borradores/${id}`, { signal })
export const crearBorradorVenta = (cuerpo) => solicitar('/admin/ventas/borradores', { metodo: 'POST', cuerpo })
export const actualizarBorradorVenta = (id, cuerpo) => solicitar(`/admin/ventas/borradores/${id}`, { metodo: 'PUT', cuerpo })
export const eliminarBorradorVenta = (id) => solicitar(`/admin/ventas/borradores/${id}`, { metodo: 'DELETE' })

// Sesión / sede activa (para administrador y vendedor)
export const sedesDisponiblesSesion = (signal) => solicitar('/admin/sesion/sedes-disponibles', { signal })
export const elegirSedeSesion = (sedeId) => solicitar('/admin/sesion/sede', { metodo: 'POST', cuerpo: { sedeId } })

// Medios de pago (lectura admin+vendedor, escritura solo administrador)
export const listarMediosPago = (signal) => solicitar('/admin/medios-pago', { signal })
export const crearMedioPago = (cuerpo) => solicitar('/admin/medios-pago', { metodo: 'POST', cuerpo })
export const actualizarMedioPago = (id, cuerpo) => solicitar(`/admin/medios-pago/${id}`, { metodo: 'PUT', cuerpo })
export const eliminarMedioPago = (id) => solicitar(`/admin/medios-pago/${id}`, { metodo: 'DELETE' })

// Usuarios activos con rol administrador o vendedor (para asignar quién atendió una venta)
export const usuariosActivosVenta = (signal) => solicitar('/admin/usuarios/activos-venta', { signal })

// Sedes asignadas a un usuario vendedor
export const obtenerSedesUsuario = (usuarioId, signal) => solicitar(`/admin/usuarios/${usuarioId}/sedes`, { signal })
export const guardarSedesUsuario = (usuarioId, sedeIds) => solicitar(`/admin/usuarios/${usuarioId}/sedes`, { metodo: 'PUT', cuerpo: { sedeIds } })

// Dashboard comercial: agregados de ventas (sede, vendedor, canal, medio de pago, serie temporal)
export const dashboardComercial = (params = {}, signal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return solicitar(`/admin/dashboard-comercial${s ? `?${s}` : ''}`, { signal })
}

// Contactos: alta rápida (usado desde la venta en vivo para registrar cliente ocasional como contacto)
export const crearContacto = (cuerpo) => solicitar('/admin/contactos', { metodo: 'POST', cuerpo })

// Promociones: autorización manual (solo administrador) cuando el backend detecta pérdida estimada
export const autorizarPromocion = (id, cuerpo) => solicitar(`/admin/promociones/${id}/autorizar`, { metodo: 'POST', cuerpo })

// Rentabilidad de ventas: reporte agregado de utilidad/margen usando costo histórico (solo administrador)
export const rentabilidadVentas = (params = {}, signal) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return solicitar(`/admin/ventas/rentabilidad${s ? `?${s}` : ''}`, { signal })
}

// Caja: apertura/cierre de sesión de caja por sede, movimientos de ingreso/retiro, arqueo y
// cierre con snapshot. Para administrador, `sedeId` es necesario cuando no se envía `sesionId`
// (puede consultar cualquier sede); para vendedor siempre se usa su sede activa.
const query = (params = {}) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  const s = q.toString()
  return s ? `?${s}` : ''
}

export const estadoCaja = (params = {}, signal) => solicitar(`/admin/caja/estado${query(params)}`, { signal })
export const abrirCaja = (cuerpo) => solicitar('/admin/caja/abrir', { metodo: 'POST', cuerpo })
export const listarMovimientosCaja = (params = {}, signal) => solicitar(`/admin/caja/movimientos${query(params)}`, { signal })
export const registrarMovimientoCaja = (cuerpo) => solicitar('/admin/caja/movimientos', { metodo: 'POST', cuerpo })
export const ventasCaja = (params = {}, signal) => solicitar(`/admin/caja/ventas${query(params)}`, { signal })
export const registrarArqueoCaja = (cuerpo) => solicitar('/admin/caja/arqueo', { metodo: 'POST', cuerpo })
export const cerrarCaja = (cuerpo = {}) => solicitar('/admin/caja/cerrar', { metodo: 'POST', cuerpo })
export const historialCaja = (params = {}, signal) => solicitar(`/admin/caja/historial${query(params)}`, { signal })
export const detalleCierreCaja = (id, signal) => solicitar(`/admin/caja/historial/${id}`, { signal })

// BD: copias de seguridad y purga total (solo administrador)
export const listarBackups = (signal) => solicitar('/admin/bd/backups', { signal })
export const crearBackup = () => solicitar('/admin/bd/backups', { metodo: 'POST' })
export const restaurarBackup = (archivo) => solicitar(`/admin/bd/backups/${archivo}/restaurar`, { metodo: 'POST' })
export const purgarBaseDatos = (confirmacion, password) => solicitar('/admin/bd/purgar', { metodo: 'DELETE', cuerpo: { confirmacion, password } })

// Créditos de cliente (generados por devoluciones), consultables por contacto para aplicarlos
// como medio de pago adicional en una venta nueva.
export const creditosDisponiblesContacto = (contactoId, signal) => solicitar(`/admin/creditos${query({ contactoId })}`, { signal })
