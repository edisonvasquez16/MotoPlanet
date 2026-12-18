import { useState, useMemo, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams, Link as RouterLink } from 'react-router-dom'
import {
  Box, Paper, Typography, TextField, MenuItem, Button, Autocomplete, Table, TableHead, TableRow,
  TableCell, TableBody, TableContainer, IconButton, Alert, Stack, Chip, Grid, Divider, ToggleButton, ToggleButtonGroup,
  Checkbox, FormControlLabel,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import AddIcon from '@mui/icons-material/Add'
import SaveIcon from '@mui/icons-material/Save'
import PendingActionsIcon from '@mui/icons-material/PendingActions'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { useSesion } from '../useSesion'
import { moduloPorRuta } from '../metadatosModulos'
import {
  listarRecurso, listarContactos, listarMediosPago, crearVenta, productosDisponiblesVenta, usuariosActivosVenta,
  estadoCaja, creditosDisponiblesContacto, obtenerTiendaAdmin, obtenerContacto,
  crearBorradorVenta, actualizarBorradorVenta, obtenerBorradorVenta, eliminarBorradorVenta,
} from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'
import { calcularDesgloseIva } from '../../../shared/iva'

const CANALES = [{ valor: 'TIENDA', texto: 'Tienda' }, { valor: 'WEB', texto: 'WhatsApp/Web' }]

// Pantalla de venta en vivo (POS interno): arma un carrito local, selecciona cliente y medios
// de pago y confirma la venta contra POST /admin/ventas. No es checkout en línea: siempre la
// opera un administrador o vendedor autenticado en el panel.
export default function NuevaVenta() {
  const navegar = useNavigate()
  const [searchParams] = useSearchParams()
  // Precarga desde una cotización de WhatsApp: si llega ?contactoId=… (navegado desde
  // "Convertir en venta" en Contactos), se carga el contacto y se precargan cliente/carrito.
  const contactoIdParam = searchParams.get('contactoId')
  // Precarga desde un borrador guardado (?borradorId=…), navegado desde "Ventas pendientes" o al
  // volver de otra sección: vuelca el snapshot JSON guardado en el formulario.
  const borradorIdParam = searchParams.get('borradorId')
  const { usuario } = useSesion()
  const { avisar } = useAviso()
  const esAdmin = usuario?.rol === 'administrador'

  const [borradorId, setBorradorId] = useState(borradorIdParam ? Number(borradorIdParam) : null)
  const [borradorActualizadoEn, setBorradorActualizadoEn] = useState(null)
  const [guardandoBorrador, setGuardandoBorrador] = useState(false)
  const [cambiosPendientes, setCambiosPendientes] = useState(false)
  const primerRenderRef = useRef(true)

  const [sedeId, setSedeId] = useState(esAdmin ? '' : (usuario?.sedeActivaId ?? ''))
  const [canal, setCanal] = useState('TIENDA')
  const [carrito, setCarrito] = useState([])
  const [cliente, setCliente] = useState(null)
  const [clienteOcasionalNombre, setClienteOcasionalNombre] = useState('')
  const [clienteOcasionalTelefono, setClienteOcasionalTelefono] = useState('')
  const [modoCliente, setModoCliente] = useState('ocasional')
  const [pagos, setPagos] = useState([{ medioPagoId: '', valor: '', referencia: '' }])
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []
  // Sede relevante para resolver disponibilidad: la activa del vendedor, o la elegida por el
  // administrador en el selector de arriba. Si el admin aún no elige sede no se consulta nada.
  const sedeDisponibilidad = esAdmin ? sedeId : usuario?.sedeActivaId
  const { datos: datosProductos, cargando: cargandoProductos } = useDatos(
    (s) => (sedeDisponibilidad ? productosDisponiblesVenta(sedeDisponibilidad, s) : Promise.resolve({ datos: [] })),
    [sedeDisponibilidad],
  )
  const productos = datosProductos?.datos ?? []
  const { datos: datosMedios } = useDatos((s) => listarMediosPago(s), [])
  const mediosPago = (datosMedios?.datos ?? []).filter((m) => m.activo)

  // Borrador a precargar (?borradorId=…): se consulta una sola vez al montar y su `datos`
  // (snapshot JSON) se vuelca en el formulario completo, igual que la precarga de contacto.
  const { datos: datosBorradorPrecarga } = useDatos(
    (s) => (borradorIdParam ? obtenerBorradorVenta(borradorIdParam, s) : Promise.resolve({ datos: null })),
    [borradorIdParam],
  )
  const borradorPrecarga = datosBorradorPrecarga?.datos ?? null

  // Contacto a precargar (cotización de WhatsApp convertida en venta). Se consulta solo si
  // viene ?contactoId= en la URL; una vez cargados productos de la sede, se vuelca una sola vez
  // en cliente/carrito (ver precargaContactoHecha más abajo).
  const { datos: datosContactoPrecarga } = useDatos(
    (s) => (contactoIdParam ? obtenerContacto(contactoIdParam, s) : Promise.resolve({ datos: null })),
    [contactoIdParam],
  )
  const contactoPrecarga = datosContactoPrecarga?.datos ?? null

  // Config de IVA de la tienda: si está activo, cada ítem hereda la tarifa general por defecto
  // pero puede editarse individualmente (edición por ítem, mismo patrón que el total invariante).
  const { datos: datosTienda } = useDatos((s) => obtenerTiendaAdmin(s), [])
  const tienda = datosTienda?.datos
  const ivaActivo = Boolean(tienda?.calcula_iva)
  const ivaPorcentajeGeneral = tienda?.iva_porcentaje_general ?? null

  // Usuarios activos (admin+vendedor) para registrar quién atendió comercialmente al cliente,
  // que puede diferir de quien confirma la venta en el sistema (usuario logueado).
  const { datos: datosUsuariosVenta } = useDatos((s) => usuariosActivosVenta(s), [])
  const usuariosVenta = datosUsuariosVenta?.datos ?? []
  const [atendidoPorId, setAtendidoPorId] = useState('')
  const [atendidoPorInicializado, setAtendidoPorInicializado] = useState(false)
  if (!atendidoPorInicializado && usuariosVenta.length) {
    setAtendidoPorInicializado(true)
    if (usuario?.id && usuariosVenta.some((u) => u.id === usuario.id)) setAtendidoPorId(usuario.id)
  }
  const [busquedaCliente, setBusquedaCliente] = useState('')
  const { datos: datosContactos } = useDatos((s) => listarContactos({ q: busquedaCliente || undefined }, s), [busquedaCliente])
  const contactos = datosContactos?.datos ?? []

  // Estado de la caja de la sede relevante: bloquea todo el formulario si no hay caja abierta,
  // reflejando lo que el backend ya rechaza (POST /admin/ventas exige req.sesionCaja).
  const sedeCaja = esAdmin ? sedeId : usuario?.sedeActivaId
  const { datos: datosEstadoCaja, cargando: cargandoCaja } = useDatos(
    (s) => (sedeCaja ? estadoCaja({ sedeId: sedeCaja }, s) : Promise.resolve({ datos: null })),
    [sedeCaja],
  )
  const cajaAbierta = datosEstadoCaja?.datos?.estado === 'ABIERTA'

  // Créditos disponibles del cliente seleccionado (solo aplica en modo "Buscar contacto"), para
  // ofrecer aplicarlos como canje parcial o total del total a pagar.
  const { datos: datosCreditos } = useDatos(
    (s) => (modoCliente === 'contacto' && cliente?.id ? creditosDisponiblesContacto(cliente.id, s) : Promise.resolve({ datos: [] })),
    [modoCliente, cliente?.id],
  )
  const creditosDisponibles = datosCreditos?.datos ?? []
  const [creditosSeleccionados, setCreditosSeleccionados] = useState({})

  // Si cambia el cliente seleccionado, los créditos elegidos ya no corresponden: se limpian
  // durante el render (mismo patrón usado arriba para la sede), sin pasar por un efecto.
  const [clientePrevio, setClientePrevio] = useState(cliente?.id ?? null)
  if (clientePrevio !== (cliente?.id ?? null)) {
    setClientePrevio(cliente?.id ?? null)
    setCreditosSeleccionados({})
  }

  const alternarCredito = (creditoId, activo, valorDisponible) => {
    setCreditosSeleccionados((c) => {
      const copia = { ...c }
      if (activo) copia[creditoId] = valorDisponible
      else delete copia[creditoId]
      return copia
    })
  }
  const cambiarValorCredito = (creditoId, valor) => setCreditosSeleccionados((c) => ({ ...c, [creditoId]: valor }))

  // Precarga de cliente desde la cotización (paso 1): en cuanto llega el contacto, se fija el
  // modo "Buscar contacto" con sus datos y, si el administrador aún no eligió sede, se usa la
  // sede del propio contacto para poder resolver la disponibilidad de sus productos cotizados.
  // Mismo patrón "ajustar estado durante el renderizado" usado arriba (atendidoPorInicializado).
  const [clientePrecargado, setClientePrecargado] = useState(false)
  if (contactoPrecarga && !clientePrecargado) {
    setClientePrecargado(true)
    setModoCliente('contacto')
    setCliente({ id: contactoPrecarga.id, nombre: contactoPrecarga.nombre, telefono: contactoPrecarga.telefono })
    if (esAdmin && !sedeId && contactoPrecarga.sede_id) setSedeId(contactoPrecarga.sede_id)
  }

  // Precarga del carrito (paso 2): solo cuando ya se resolvió el cliente y la lista de
  // productos disponibles de la sede terminó de cargar (para poder cruzar nombre/color/talla
  // reales); se ejecuta una única vez gracias a carritoPrecargado.
  const [carritoPrecargado, setCarritoPrecargado] = useState(false)
  if (contactoPrecarga && clientePrecargado && !carritoPrecargado && !cargandoProductos) {
    setCarritoPrecargado(true)
    const lineas = (contactoPrecarga.productos ?? []).map((item, i) => {
      const producto = productos.find((p) => p.id === item.producto_id)
      const color = producto?.colores?.find((c) => c.id === item.producto_color_id)
      const variante = color?.variantes?.find((v) => v.id === item.producto_variante_id)
      return {
        clave: `contacto-${item.id}-${i}`,
        productoId: item.producto_id,
        productoColorId: item.producto_color_id ?? null,
        productoVarianteId: item.producto_variante_id ?? null,
        // Decisión: si el producto cotizado no aparece entre los disponibles de esta sede (p.
        // ej. sin existencias), se usa igualmente el nombre guardado en la cotización para no
        // perder la línea; el vendedor deberá revisar/ajustar color y talla manualmente.
        nombre: producto?.nombre ?? item.producto_nombre,
        esServicio: !!producto?.es_servicio,
        // El backend ya resuelve color_nombre/talla al consultar el contacto, sin depender del
        // stock actual de la sede; se prioriza ese dato y el cruce con productos disponibles
        // queda solo como respaldo para datos legados donde esos campos vinieran nulos.
        colorNombre: item.color_nombre ?? color?.nombre ?? null,
        talla: item.talla ?? variante?.talla ?? null,
        cantidad: item.cantidad,
        // El público nunca fija precio_unitario en su cotización vía WhatsApp; si viene nulo,
        // se usa precio_catalogo que el backend ya resuelve con la jerarquía variante→producto
        // (obtenerContacto trae este campo). Se prefiere sobre cruzar con productosDisponiblesVenta
        // porque ese cruce podía fallar si el producto no tenía existencias en la sede actual.
        precioUnitario: item.precio_unitario ?? item.precio_catalogo ?? 0,
        descuentoUnitario: 0,
        ivaPorcentaje: ivaActivo ? (ivaPorcentajeGeneral || 0) : null,
      }
    })
    if (lineas.length) setCarrito((c) => [...c, ...lineas])
  }

  // Precarga del borrador guardado: se vuelca una única vez el snapshot completo del formulario
  // (carrito, cliente, canal, pagos, créditos, atendidoPorId, sedeId). No depende de productos
  // de la sede porque el borrador ya guarda todos los campos de cada línea.
  const [borradorPrecargado, setBorradorPrecargado] = useState(false)
  if (borradorPrecarga && !borradorPrecargado) {
    setBorradorPrecargado(true)
    const d = borradorPrecarga.datos ?? {}
    if (d.sedeId != null) setSedeId(d.sedeId)
    if (d.canal) setCanal(d.canal)
    if (Array.isArray(d.carrito)) setCarrito(d.carrito)
    if (d.modoCliente) setModoCliente(d.modoCliente)
    if (d.cliente) setCliente(d.cliente)
    if (d.clienteOcasionalNombre != null) setClienteOcasionalNombre(d.clienteOcasionalNombre)
    if (d.clienteOcasionalTelefono != null) setClienteOcasionalTelefono(d.clienteOcasionalTelefono)
    if (Array.isArray(d.pagos)) setPagos(d.pagos)
    if (d.creditosSeleccionados) setCreditosSeleccionados(d.creditosSeleccionados)
    if (d.atendidoPorId != null) setAtendidoPorId(d.atendidoPorId)
    setBorradorId(borradorPrecarga.id)
    setBorradorActualizadoEn(borradorPrecarga.actualizado_en ?? borradorPrecarga.creado_en ?? null)
  }

  const [productoSel, setProductoSel] = useState(null)
  const [colorSel, setColorSel] = useState('')
  const [varianteSel, setVarianteSel] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [descuento, setDescuento] = useState(0)
  const [ivaPorcentajeNuevo, setIvaPorcentajeNuevo] = useState(null)
  const [ivaPorcentajeNuevoInicializado, setIvaPorcentajeNuevoInicializado] = useState(false)
  if (!ivaPorcentajeNuevoInicializado && ivaPorcentajeGeneral != null) {
    setIvaPorcentajeNuevoInicializado(true)
    setIvaPorcentajeNuevo(ivaPorcentajeGeneral)
  }

  // Si cambia la sede (el admin la cambia desde el selector), el producto elegido deja de ser
  // válido porque viene de la disponibilidad de la sede anterior: se limpia la selección en curso
  // durante el render, sin pasar por un efecto (patrón "ajustar estado durante el renderizado").
  const [sedePrevia, setSedePrevia] = useState(sedeDisponibilidad)
  if (sedePrevia !== sedeDisponibilidad) {
    setSedePrevia(sedeDisponibilidad)
    setProductoSel(null); setColorSel(''); setVarianteSel('')
  }

  const colorObj = productoSel?.colores?.find((c) => String(c.id) === String(colorSel))
  const tieneColores = (productoSel?.colores?.length ?? 0) > 0
  const tieneVariantes = (colorObj?.variantes?.length ?? 0) > 0

  const precioUnitario = useMemo(() => {
    if (!productoSel) return 0
    const variante = colorObj?.variantes?.find((v) => String(v.id) === String(varianteSel))
    return variante?.precioVenta ?? productoSel.precio_venta ?? 0
  }, [productoSel, colorObj, varianteSel])

  const agregarAlCarrito = () => {
    if (!productoSel) return
    if (tieneColores && !colorSel) { setError('Selecciona un color'); return }
    if (tieneVariantes && !varianteSel) { setError('Selecciona una talla'); return }
    if (!cantidad || Number(cantidad) < 1) { setError('La cantidad debe ser mayor a 0'); return }
    setError('')
    const variante = colorObj?.variantes?.find((v) => String(v.id) === String(varianteSel))
    setCarrito((c) => [...c, {
      clave: `${productoSel.id}-${colorSel || ''}-${varianteSel || ''}-${c.length}`,
      productoId: productoSel.id,
      productoColorId: colorSel ? Number(colorSel) : null,
      productoVarianteId: varianteSel ? Number(varianteSel) : null,
      nombre: productoSel.nombre,
      esServicio: !!productoSel.es_servicio,
      colorNombre: colorObj?.nombre ?? null,
      talla: variante?.talla ?? null,
      cantidad: Number(cantidad),
      precioUnitario,
      descuentoUnitario: Number(descuento) || 0,
      ivaPorcentaje: ivaActivo ? (Number(ivaPorcentajeNuevo) || 0) : null,
    }])
    setProductoSel(null); setColorSel(''); setVarianteSel(''); setCantidad(1); setDescuento(0)
    setIvaPorcentajeNuevo(ivaPorcentajeGeneral)
  }

  const quitarDelCarrito = (clave) => setCarrito((c) => c.filter((it) => it.clave !== clave))
  const cambiarCantidadCarrito = (clave, valor) => setCarrito((c) => c.map((it) => (it.clave === clave ? { ...it, cantidad: Math.max(1, Number(valor) || 1) } : it)))
  const cambiarIvaCarrito = (clave, valor) => setCarrito((c) => c.map((it) => (it.clave === clave
    ? { ...it, ivaPorcentaje: Math.min(100, Math.max(0, Number(valor) || 0)) }
    : it)))

  const total = carrito.reduce((acc, it) => acc + it.cantidad * (it.precioUnitario - it.descuentoUnitario), 0)
  const totalCreditos = Object.values(creditosSeleccionados).reduce((acc, v) => acc + (Number(v) || 0), 0)
  const totalPagos = pagos.reduce((acc, p) => acc + (Number(p.valor) || 0), 0)
  const pagosCuadran = carrito.length > 0 && (totalPagos + totalCreditos) === total

  const agregarPago = () => setPagos((p) => [...p, { medioPagoId: '', valor: '', referencia: '' }])
  const quitarPago = (i) => setPagos((p) => p.filter((_, j) => j !== i))
  const cambiarPago = (i, cambio) => setPagos((p) => p.map((x, j) => (j === i ? { ...x, ...cambio } : x)))

  // Snapshot serializable de todo el estado relevante del formulario, usado tanto para crear/
  // actualizar el borrador como para el autosave.
  const datosBorrador = () => ({
    sedeId: sedeId || null,
    canal,
    carrito,
    modoCliente,
    cliente,
    clienteOcasionalNombre,
    clienteOcasionalTelefono,
    pagos,
    creditosSeleccionados,
    atendidoPorId: atendidoPorId || null,
  })

  // Marca "cambios pendientes" ante cualquier modificación del carrito/cliente/pagos, salvo en
  // el primer render (montaje/precarga inicial).
  useEffect(() => {
    if (primerRenderRef.current) { primerRenderRef.current = false; return }
    setCambiosPendientes(true)
  }, [carrito, cliente, clienteOcasionalNombre, clienteOcasionalTelefono, modoCliente, canal, pagos, creditosSeleccionados, atendidoPorId, sedeId])

  // Advierte al cerrar/recargar la pestaña si hay cambios sin guardar en el borrador.
  useEffect(() => {
    const manejar = (e) => {
      if (!cambiosPendientes) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', manejar)
    return () => window.removeEventListener('beforeunload', manejar)
  }, [cambiosPendientes])

  const guardarBorrador = async (silencioso = false) => {
    if (!silencioso) setGuardandoBorrador(true)
    try {
      const cuerpo = { sedeId: sedeId ? Number(sedeId) : undefined, contactoId: modoCliente === 'contacto' ? cliente?.id : undefined, canal, datos: datosBorrador() }
      const r = borradorId ? await actualizarBorradorVenta(borradorId, cuerpo) : await crearBorradorVenta(cuerpo)
      setBorradorId(r.datos.id)
      setBorradorActualizadoEn(r.datos.actualizado_en ?? new Date().toISOString())
      setCambiosPendientes(false)
      if (!silencioso) avisar('Borrador guardado')
    } catch (err) {
      if (!silencioso) setError(err.message)
    } finally {
      if (!silencioso) setGuardandoBorrador(false)
    }
  }

  // Autosave con debounce: solo si ya existe un borradorId (nunca crea uno nuevo
  // automáticamente, para evitar duplicados por cada vez que se entra a la pantalla).
  useEffect(() => {
    if (!borradorId || !cambiosPendientes) return
    const t = setTimeout(() => { guardarBorrador(true) }, 25000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [borradorId, cambiosPendientes, carrito, cliente, clienteOcasionalNombre, clienteOcasionalTelefono, modoCliente, canal, pagos, creditosSeleccionados, atendidoPorId, sedeId])

  const confirmar = async () => {
    setError('')
    if (!sedeId) { setError('Selecciona la sede'); return }
    if (!carrito.length) { setError('Agrega al menos un producto al carrito'); return }
    if (modoCliente === 'ocasional' && !clienteOcasionalNombre.trim()) { setError('Indica el nombre del cliente'); return }
    if (modoCliente === 'contacto' && !cliente) { setError('Selecciona un cliente'); return }
    if (!pagosCuadran) { setError('La suma de los medios de pago y créditos aplicados debe coincidir con el total'); return }
    const pagosConValor = pagos.filter((p) => p.medioPagoId || (Number(p.valor) || 0) > 0)
    for (const p of pagosConValor) {
      if (!p.medioPagoId || !p.valor || Number(p.valor) <= 0) { setError('Completa todos los medios de pago con un valor mayor a 0'); return }
      const medio = mediosPago.find((m) => String(m.id) === String(p.medioPagoId))
      if (medio?.requiereReferencia && !p.referencia?.trim()) {
        setError(`El medio de pago "${medio.nombre}" requiere ingresar una referencia`)
        return
      }
    }
    setGuardando(true)
    try {
      const creditosAplicados = Object.entries(creditosSeleccionados)
        .map(([creditoId, valorAplicado]) => ({ creditoId: Number(creditoId), valorAplicado: Number(valorAplicado) || 0 }))
        .filter((c) => c.valorAplicado > 0)
      const r = await crearVenta({
        sedeId: Number(sedeId),
        canal,
        clienteId: modoCliente === 'contacto' ? cliente?.id : undefined,
        clienteOcasional: modoCliente === 'ocasional'
          ? { nombre: clienteOcasionalNombre.trim(), telefono: clienteOcasionalTelefono.trim() || undefined }
          : undefined,
        items: carrito.map((it) => ({
          productoId: it.productoId, productoColorId: it.productoColorId, productoVarianteId: it.productoVarianteId,
          cantidad: it.cantidad, precioUnitario: it.precioUnitario, descuentoUnitario: it.descuentoUnitario,
          ivaPorcentaje: it.ivaPorcentaje ?? undefined,
        })),
        pagos: pagosConValor.map((p) => ({ medioPagoId: Number(p.medioPagoId), valor: Number(p.valor), referencia: p.referencia?.trim() || undefined })),
        creditosAplicados: creditosAplicados.length ? creditosAplicados : undefined,
        atendidoPorId: atendidoPorId ? Number(atendidoPorId) : undefined,
      })
      avisar('Venta registrada')
      setCambiosPendientes(false)
      // Limpieza del borrador tras una venta confirmada con éxito: no debe bloquear la
      // navegación al comprobante si falla (fire-and-forget).
      if (borradorId) eliminarBorradorVenta(borradorId).catch(() => {})
      navegar(`/admin/ventas/${r.datos.id}/comprobante`)
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  const modulo = moduloPorRuta('/admin/ventas/nueva')

  // Bloquea TODO el formulario si no hay caja abierta en la sede relevante: refleja lo que el
  // backend ya rechaza (POST /admin/ventas exige una sesión de caja abierta).
  if (sedeCaja && !cargandoCaja && !cajaAbierta) {
    return (
      <Box>
        <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
        <Alert severity="warning" sx={{ mb: 2 }}>
          No hay una caja abierta en esta sede. Debes abrir la caja antes de poder registrar una venta.
        </Alert>
        <Button variant="contained" color="accent" onClick={() => navegar('/admin/caja/abrir')}>Ir a abrir caja</Button>
      </Box>
    )
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion}>
        <Button component={RouterLink} to="/admin/ventas/pendientes" size="small" startIcon={<PendingActionsIcon />}>
          Ventas pendientes
        </Button>
      </EncabezadoModulo>
      {contactoPrecarga && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Cotización de WhatsApp precargada; revisa cantidades y precios antes de confirmar la venta.
        </Alert>
      )}
      {borradorPrecarga && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Editando borrador guardado el {new Date(borradorPrecarga.actualizado_en ?? borradorPrecarga.creado_en).toLocaleString('es-CO')}.
        </Alert>
      )}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Sede y canal</Typography>
            <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap' }}>
              {esAdmin ? (
                <TextField select label="Sede de la venta" size="small" sx={{ minWidth: 220 }} value={sedeId} onChange={(e) => setSedeId(e.target.value)}>
                  {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
                </TextField>
              ) : (
                <Chip label={`Sede: ${usuario?.sedeActivaNombre ?? '—'}`} color="primary" variant="outlined" />
              )}
              <ToggleButtonGroup exclusive size="small" value={canal} onChange={(_, v) => v && setCanal(v)}>
                {CANALES.map((c) => <ToggleButton key={c.valor} value={c.valor}>{c.texto}</ToggleButton>)}
              </ToggleButtonGroup>
              <TextField
                select label="Atendió" size="small" sx={{ minWidth: 220 }}
                value={atendidoPorId} onChange={(e) => setAtendidoPorId(e.target.value)}
              >
                <MenuItem value="">Sin especificar</MenuItem>
                {usuariosVenta.map((u) => <MenuItem key={u.id} value={u.id}>{u.nombre} ({u.rol})</MenuItem>)}
              </TextField>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Agregar producto</Typography>
            <Grid container spacing={1.5}>
              <Grid size={12}>
                <Autocomplete
                  options={productos}
                  loading={cargandoProductos}
                  disabled={!sedeDisponibilidad}
                  value={productoSel}
                  getOptionLabel={(p) => `${p.nombre}${p.referencia ? ` · Ref. ${p.referencia}` : ''}${p.es_servicio ? ' · Servicio' : ''}`}
                  isOptionEqualToValue={(p, v) => p.id === v.id}
                  onChange={(_, v) => { setProductoSel(v); setColorSel(''); setVarianteSel('') }}
                  noOptionsText="Sin productos con existencias en esta sede"
                  renderInput={(params) => <TextField {...params} label="Buscar producto" />}
                />
              </Grid>
              {tieneColores && (
                <Grid size={{ xs: 12, sm: tieneVariantes ? 6 : 12 }}>
                  <TextField select label="Color" fullWidth size="small" value={colorSel} onChange={(e) => { setColorSel(e.target.value); setVarianteSel('') }}>
                    {productoSel.colores.map((c) => <MenuItem key={c.id} value={c.id}>{c.nombre}</MenuItem>)}
                  </TextField>
                </Grid>
              )}
              {tieneVariantes && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField select label="Talla" fullWidth size="small" value={varianteSel} onChange={(e) => setVarianteSel(e.target.value)}>
                    {colorObj.variantes.map((v) => <MenuItem key={v.id} value={v.id}>{v.talla}</MenuItem>)}
                  </TextField>
                </Grid>
              )}
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField label="Cantidad" type="number" size="small" fullWidth value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField label="Descuento unitario" type="number" size="small" fullWidth value={descuento} onChange={(e) => setDescuento(e.target.value)} />
              </Grid>
              {ivaActivo && (
                <Grid size={{ xs: 6, sm: 2 }}>
                  <TextField
                    label="% IVA" type="number" size="small" fullWidth
                    slotProps={{ htmlInput: { min: 0, max: 100, step: 0.1 } }}
                    value={ivaPorcentajeNuevo ?? ''}
                    onChange={(e) => setIvaPorcentajeNuevo(e.target.value)}
                  />
                </Grid>
              )}
              <Grid size={{ xs: 12, sm: ivaActivo ? 4 : 6 }}>
                <Typography variant="body2" color="text.secondary" sx={{ pt: 1 }}>
                  Precio unitario: {productoSel ? formatearPrecio(precioUnitario) : '—'}
                </Typography>
              </Grid>
              <Grid size={12}>
                <Button variant="outlined" startIcon={<AddIcon />} disabled={!productoSel} onClick={agregarAlCarrito}>Agregar al carrito</Button>
              </Grid>
            </Grid>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Carrito</Typography>
            <Estado cargando={false} error={null} vacio={!carrito.length} textoVacio="Aún no hay productos agregados.">
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Producto</TableCell>
                      <TableCell align="right">Cant.</TableCell>
                      <TableCell align="right">Precio</TableCell>
                      <TableCell align="right">Desc.</TableCell>
                      {ivaActivo && <TableCell align="right">% IVA</TableCell>}
                      {ivaActivo && <TableCell align="right">Base</TableCell>}
                      {ivaActivo && <TableCell align="right">IVA</TableCell>}
                      <TableCell align="right">Subtotal</TableCell>
                      <TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {carrito.map((it) => {
                      const subtotalLinea = it.cantidad * (it.precioUnitario - it.descuentoUnitario)
                      const { iva: ivaLinea, base: baseLinea } = calcularDesgloseIva(subtotalLinea, it.ivaPorcentaje)
                      return (
                      <TableRow key={it.clave}>
                        <TableCell>
                          {it.nombre}
                          {it.esServicio && (
                            <Typography variant="caption" color="text.secondary" display="block">Servicio</Typography>
                          )}
                          {(it.colorNombre || it.talla) && (
                            <Typography variant="caption" color="text.secondary" display="block">
                              {[it.colorNombre, it.talla].filter(Boolean).join(' · ')}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <TextField type="number" size="small" value={it.cantidad} sx={{ width: 70 }}
                            onChange={(e) => cambiarCantidadCarrito(it.clave, e.target.value)} />
                        </TableCell>
                        <TableCell align="right">{formatearPrecio(it.precioUnitario)}</TableCell>
                        <TableCell align="right">{formatearPrecio(it.descuentoUnitario)}</TableCell>
                        {ivaActivo && (
                          <TableCell align="right">
                            <TextField
                              type="number" size="small" value={it.ivaPorcentaje ?? 0} sx={{ width: 70 }}
                              slotProps={{ htmlInput: { min: 0, max: 100, step: 0.1 } }}
                              onChange={(e) => cambiarIvaCarrito(it.clave, e.target.value)}
                            />
                          </TableCell>
                        )}
                        {ivaActivo && <TableCell align="right">{formatearPrecio(baseLinea)}</TableCell>}
                        {ivaActivo && <TableCell align="right">{formatearPrecio(ivaLinea)}</TableCell>}
                        <TableCell align="right">{formatearPrecio(subtotalLinea)}</TableCell>
                        <TableCell align="right">
                          <IconButton size="small" aria-label="Quitar" onClick={() => quitarDelCarrito(it.clave)}><DeleteIcon fontSize="small" /></IconButton>
                        </TableCell>
                      </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Estado>
            <Divider sx={{ my: 1.5 }} />
            {ivaActivo && carrito.length > 0 && (
              <>
                <Typography variant="body2" align="right" color="text.secondary">
                  Subtotal / base gravable: {formatearPrecio(carrito.reduce((acc, it) => acc + calcularDesgloseIva(it.cantidad * (it.precioUnitario - it.descuentoUnitario), it.ivaPorcentaje).base, 0))}
                </Typography>
                <Typography variant="body2" align="right" color="text.secondary">
                  Total IVA: {formatearPrecio(carrito.reduce((acc, it) => acc + calcularDesgloseIva(it.cantidad * (it.precioUnitario - it.descuentoUnitario), it.ivaPorcentaje).iva, 0))}
                </Typography>
              </>
            )}
            <Typography variant="h6" align="right">Total: {formatearPrecio(total)}</Typography>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Cliente</Typography>
            <ToggleButtonGroup exclusive size="small" value={modoCliente} onChange={(_, v) => v && setModoCliente(v)} sx={{ mb: 2 }}>
              <ToggleButton value="ocasional">Cliente ocasional</ToggleButton>
              <ToggleButton value="contacto">Buscar contacto</ToggleButton>
            </ToggleButtonGroup>
            {modoCliente === 'ocasional' ? (
              <Stack spacing={1.5}>
                <TextField label="Nombre" size="small" value={clienteOcasionalNombre} onChange={(e) => setClienteOcasionalNombre(e.target.value)} />
                <TextField label="Teléfono (opcional)" size="small" value={clienteOcasionalTelefono} onChange={(e) => setClienteOcasionalTelefono(e.target.value)} />
              </Stack>
            ) : (
              <Autocomplete
                options={contactos}
                value={cliente}
                getOptionLabel={(c) => `${c.nombre}${c.telefono ? ` · ${c.telefono}` : ''}`}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                onInputChange={(_, v) => setBusquedaCliente(v)}
                onChange={(_, v) => setCliente(v)}
                renderInput={(params) => <TextField {...params} label="Buscar por nombre o teléfono" size="small" />}
              />
            )}
            {modoCliente === 'contacto' && cliente && !!creditosDisponibles.length && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Créditos disponibles</Typography>
                <Stack spacing={1}>
                  {creditosDisponibles.map((c) => {
                    const activo = creditosSeleccionados[c.id] !== undefined
                    return (
                      <Stack key={c.id} direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <FormControlLabel
                          control={<Checkbox checked={activo} onChange={(e) => alternarCredito(c.id, e.target.checked, c.valorDisponible)} />}
                          label={`Crédito #${c.id} · disponible ${formatearPrecio(c.valorDisponible)}`}
                        />
                        {activo && (
                          <TextField
                            label="Valor a aplicar" type="number" size="small" sx={{ width: 160 }}
                            value={creditosSeleccionados[c.id]}
                            slotProps={{ htmlInput: { min: 1, max: c.valorDisponible } }}
                            onChange={(e) => cambiarValorCredito(c.id, Math.min(Number(e.target.value) || 0, c.valorDisponible))}
                          />
                        )}
                      </Stack>
                    )
                  })}
                </Stack>
              </Box>
            )}
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Medios de pago</Typography>
            <Stack spacing={1.5}>
              {pagos.map((p, i) => {
                const medio = mediosPago.find((m) => String(m.id) === String(p.medioPagoId))
                return (
                  <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <TextField select label="Medio" size="small" sx={{ flex: 1, minWidth: 140 }} value={p.medioPagoId} onChange={(e) => cambiarPago(i, { medioPagoId: e.target.value })}>
                      {mediosPago.map((m) => <MenuItem key={m.id} value={m.id}>{m.nombre}</MenuItem>)}
                    </TextField>
                    <TextField label="Valor" type="number" size="small" sx={{ width: 140 }} value={p.valor} onChange={(e) => cambiarPago(i, { valor: e.target.value })} />
                    {medio?.requiereReferencia && (
                      <TextField label="Comprobante" size="small" sx={{ width: 200 }} value={p.referencia}
                        onChange={(e) => cambiarPago(i, { referencia: e.target.value })} />
                    )}
                    {pagos.length > 1 && (
                      <IconButton size="small" aria-label="Quitar medio de pago" onClick={() => quitarPago(i)}><DeleteIcon fontSize="small" /></IconButton>
                    )}
                  </Stack>
                )
              })}
              <Button size="small" startIcon={<AddIcon />} onClick={agregarPago}>Agregar medio de pago</Button>
              <Alert severity={pagosCuadran ? 'success' : 'warning'}>
                Pagado: {formatearPrecio(totalPagos)}{totalCreditos > 0 ? ` + crédito: ${formatearPrecio(totalCreditos)}` : ''} de {formatearPrecio(total)}
                {pagosCuadran ? ' · Cuadra con el total' : ' · No coincide con el total'}
              </Alert>
            </Stack>
          </Paper>

          <Stack spacing={1}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Button
                variant="outlined" startIcon={<SaveIcon />} disabled={guardandoBorrador}
                onClick={() => guardarBorrador(false)}
              >
                {guardandoBorrador ? 'Guardando…' : 'Guardar borrador'}
              </Button>
              {borradorActualizadoEn && (
                <Typography variant="caption" color="text.secondary">
                  Última actualización: {new Date(borradorActualizadoEn).toLocaleString('es-CO')}
                </Typography>
              )}
            </Stack>
            <Button variant="contained" color="accent" fullWidth size="large" disabled={guardando || !pagosCuadran} onClick={confirmar}>
              {guardando ? 'Guardando…' : 'Confirmar venta'}
            </Button>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  )
}
