import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Paper, Typography, TextField, MenuItem, Button, Autocomplete, Table, TableHead, TableRow,
  TableCell, TableBody, TableContainer, IconButton, Alert, Stack, Chip, Grid, Divider, ToggleButton, ToggleButtonGroup,
  Checkbox, FormControlLabel,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import AddIcon from '@mui/icons-material/Add'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { useSesion } from '../useSesion'
import { moduloPorRuta } from '../metadatosModulos'
import {
  listarRecurso, listarContactos, listarMediosPago, crearVenta, productosDisponiblesVenta, usuariosActivosVenta,
  estadoCaja, creditosDisponiblesContacto,
} from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'

const CANALES = [{ valor: 'TIENDA', texto: 'Tienda' }, { valor: 'WEB', texto: 'WhatsApp/Web' }]

// Pantalla de venta en vivo (POS interno): arma un carrito local, selecciona cliente y medios
// de pago y confirma la venta contra POST /admin/ventas. No es checkout en línea: siempre la
// opera un administrador o vendedor autenticado en el panel.
export default function NuevaVenta() {
  const navegar = useNavigate()
  const { usuario } = useSesion()
  const { avisar } = useAviso()
  const esAdmin = usuario?.rol === 'administrador'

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

  const [productoSel, setProductoSel] = useState(null)
  const [colorSel, setColorSel] = useState('')
  const [varianteSel, setVarianteSel] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [descuento, setDescuento] = useState(0)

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
    }])
    setProductoSel(null); setColorSel(''); setVarianteSel(''); setCantidad(1); setDescuento(0)
  }

  const quitarDelCarrito = (clave) => setCarrito((c) => c.filter((it) => it.clave !== clave))
  const cambiarCantidadCarrito = (clave, valor) => setCarrito((c) => c.map((it) => (it.clave === clave ? { ...it, cantidad: Math.max(1, Number(valor) || 1) } : it)))

  const total = carrito.reduce((acc, it) => acc + it.cantidad * (it.precioUnitario - it.descuentoUnitario), 0)
  const totalCreditos = Object.values(creditosSeleccionados).reduce((acc, v) => acc + (Number(v) || 0), 0)
  const totalPagos = pagos.reduce((acc, p) => acc + (Number(p.valor) || 0), 0)
  const pagosCuadran = carrito.length > 0 && (totalPagos + totalCreditos) === total

  const agregarPago = () => setPagos((p) => [...p, { medioPagoId: '', valor: '', referencia: '' }])
  const quitarPago = (i) => setPagos((p) => p.filter((_, j) => j !== i))
  const cambiarPago = (i, cambio) => setPagos((p) => p.map((x, j) => (j === i ? { ...x, ...cambio } : x)))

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
        })),
        pagos: pagosConValor.map((p) => ({ medioPagoId: Number(p.medioPagoId), valor: Number(p.valor), referencia: p.referencia?.trim() || undefined })),
        creditosAplicados: creditosAplicados.length ? creditosAplicados : undefined,
        atendidoPorId: atendidoPorId ? Number(atendidoPorId) : undefined,
      })
      avisar('Venta registrada')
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
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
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
                select label="Atendió al cliente" size="small" sx={{ minWidth: 220 }}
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
                  renderInput={(params) => <TextField {...params} label="Buscar producto por nombre, categoría o marca" />}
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
              <Grid size={{ xs: 12, sm: 6 }}>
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
                      <TableCell align="right">Subtotal</TableCell>
                      <TableCell align="right" />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {carrito.map((it) => (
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
                        <TableCell align="right">{formatearPrecio(it.cantidad * (it.precioUnitario - it.descuentoUnitario))}</TableCell>
                        <TableCell align="right">
                          <IconButton size="small" aria-label="Quitar" onClick={() => quitarDelCarrito(it.clave)}><DeleteIcon fontSize="small" /></IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Estado>
            <Divider sx={{ my: 1.5 }} />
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
                      <TextField label="N° de referencia / comprobante" size="small" sx={{ width: 200 }} value={p.referencia}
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

          <Button variant="contained" color="accent" fullWidth size="large" disabled={guardando || !pagosCuadran} onClick={confirmar}>
            {guardando ? 'Guardando…' : 'Confirmar venta'}
          </Button>
        </Grid>
      </Grid>
    </Box>
  )
}
