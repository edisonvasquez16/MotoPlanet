import { useMemo, useState } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Alert, Table, TableHead,
  TableRow, TableCell, TableBody, Autocomplete, Stack, ToggleButtonGroup, ToggleButton, Typography,
} from '@mui/material'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import { obtenerVenta, listarContactos, crearContacto } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'

// Diálogo de devolución parcial/total por ítem de una venta CONFIRMADA (solo administrador).
// La devolución NUNCA reintegra dinero: siempre genera un crédito de cliente para canjear por
// otro artículo de igual o mayor valor. Si la venta original no tiene cliente registrado
// (cliente ocasional), el backend exige indicar uno ahora (409 CLIENTE_REQUERIDO_PARA_CREDITO).
export default function DevolucionVenta({ venta, onCerrar, onConfirmar }) {
  const { datos, cargando, error, recargar } = useDatos((s) => obtenerVenta(venta.id, s), [venta.id])
  const items = useMemo(() => datos?.datos?.items ?? [], [datos])
  const ventaTieneCliente = !!(datos?.datos?.contacto_id)

  const [cantidades, setCantidades] = useState({})
  const [motivo, setMotivo] = useState('')
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [creditoGenerado, setCreditoGenerado] = useState(null)

  // Captura rápida de cliente para ventas ocasionales: buscar un contacto existente o registrar
  // uno nuevo con nombre y teléfono, reutilizando el mismo patrón que NuevaVenta.jsx.
  const [modoCliente, setModoCliente] = useState('buscar')
  const [busquedaCliente, setBusquedaCliente] = useState('')
  const { datos: datosContactos } = useDatos((s) => listarContactos({ q: busquedaCliente || undefined }, s), [busquedaCliente])
  const contactos = datosContactos?.datos ?? []
  const [clienteSel, setClienteSel] = useState(null)
  const [nuevoNombre, setNuevoNombre] = useState('')
  const [nuevoTelefono, setNuevoTelefono] = useState('')
  const [registrandoContacto, setRegistrandoContacto] = useState(false)

  const disponiblePorItem = useMemo(() => Object.fromEntries(
    items.map((it) => [it.id, it.cantidad - (it.cantidad_devuelta ?? 0)]),
  ), [items])

  const cambiarCantidad = (itemId, valor) => {
    const n = Number(valor)
    setCantidades((c) => ({ ...c, [itemId]: Number.isFinite(n) ? n : 0 }))
  }

  const confirmar = async () => {
    const seleccion = Object.entries(cantidades)
      .map(([ventaItemId, cantidad]) => ({ ventaItemId: Number(ventaItemId), cantidad: Number(cantidad) }))
      .filter((it) => it.cantidad > 0)

    if (!seleccion.length) { setErrorForm('Ingresa al menos una cantidad a devolver'); return }
    for (const it of seleccion) {
      const disponible = disponiblePorItem[it.ventaItemId] ?? 0
      if (!Number.isInteger(it.cantidad) || it.cantidad < 1) { setErrorForm('Las cantidades deben ser enteros positivos'); return }
      if (it.cantidad > disponible) { setErrorForm('Una cantidad a devolver excede la cantidad disponible del ítem'); return }
    }
    if (motivo.trim().length < 10) { setErrorForm('El motivo debe tener al menos 10 caracteres'); return }

    let contactoId
    if (!ventaTieneCliente) {
      if (modoCliente === 'buscar') {
        if (!clienteSel) { setErrorForm('Selecciona el cliente que recibirá el crédito'); return }
        contactoId = clienteSel.id
      } else if (!nuevoNombre.trim()) {
        setErrorForm('Indica el nombre del cliente'); return
      }
    }

    setErrorForm('')
    setGuardando(true)
    try {
      if (!ventaTieneCliente && modoCliente === 'nuevo') {
        setRegistrandoContacto(true)
        const r = await crearContacto({ nombre: nuevoNombre.trim(), telefono: nuevoTelefono.trim() || undefined })
        contactoId = r.datos.id
        setRegistrandoContacto(false)
      }
      const resultado = await onConfirmar({
        motivo: motivo.trim(), items: seleccion,
        contactoId: !ventaTieneCliente ? contactoId : undefined,
      })
      setCreditoGenerado(resultado?.datos?.creditoGenerado ?? null)
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open onClose={onCerrar} fullWidth maxWidth="sm">
      <DialogTitle>Devolver ítems de la venta</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          Esto generará un crédito para que el cliente lo canjee por otro artículo de igual o mayor
          valor (nunca se devuelve dinero). También repone el inventario por la cantidad devuelta
          de cada ítem; puede ser parcial o total.
        </Alert>
        {errorForm && <Alert severity="error" sx={{ mb: 2 }}>{errorForm}</Alert>}
        {creditoGenerado && (
          <Alert severity="success" sx={{ mb: 2 }}>
            Devolución registrada. Se generó un crédito de {formatearPrecio(creditoGenerado.valor)} para el cliente.
          </Alert>
        )}
        {!creditoGenerado && (
          <>
            <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!items.length} textoVacio="Esta venta no tiene ítems.">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Producto</TableCell>
                    <TableCell align="right">Vendida</TableCell>
                    <TableCell align="right">Disponible</TableCell>
                    <TableCell align="right">A devolver</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((it) => {
                    const disponible = disponiblePorItem[it.id] ?? 0
                    return (
                      <TableRow key={it.id}>
                        <TableCell>
                          {it.producto_nombre}
                          {(it.color_nombre || it.talla) && (
                            <Typography variant="caption" color="text.secondary" display="block">
                              {[it.color_nombre, it.talla].filter(Boolean).join(' · ')}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">{it.cantidad}</TableCell>
                        <TableCell align="right">{disponible}</TableCell>
                        <TableCell align="right">
                          <TextField
                            type="number" size="small" sx={{ width: 90 }} disabled={disponible <= 0}
                            value={cantidades[it.id] ?? 0}
                            slotProps={{ htmlInput: { min: 0, max: disponible } }}
                            onChange={(e) => cambiarCantidad(it.id, e.target.value)}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Estado>
            <TextField
              label="Motivo de la devolución" fullWidth required multiline minRows={2} sx={{ mt: 2 }} value={motivo}
              onChange={(e) => setMotivo(e.target.value)} helperText="Mínimo 10 caracteres"
            />
            {!cargando && !ventaTieneCliente && (
              <Stack spacing={1.5} sx={{ mt: 2 }}>
                <Alert severity="warning">
                  Esta venta fue de un cliente ocasional. Debes registrar al cliente que recibirá el crédito.
                </Alert>
                <ToggleButtonGroup exclusive size="small" value={modoCliente} onChange={(_, v) => v && setModoCliente(v)}>
                  <ToggleButton value="buscar">Buscar contacto existente</ToggleButton>
                  <ToggleButton value="nuevo">Registrar cliente nuevo</ToggleButton>
                </ToggleButtonGroup>
                {modoCliente === 'buscar' ? (
                  <Autocomplete
                    options={contactos}
                    value={clienteSel}
                    getOptionLabel={(c) => `${c.nombre}${c.telefono ? ` · ${c.telefono}` : ''}`}
                    isOptionEqualToValue={(a, b) => a.id === b.id}
                    onInputChange={(_, v) => setBusquedaCliente(v)}
                    onChange={(_, v) => setClienteSel(v)}
                    renderInput={(params) => <TextField {...params} label="Buscar por nombre o teléfono" size="small" />}
                  />
                ) : (
                  <Stack spacing={1.5}>
                    <TextField label="Nombre" size="small" value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} />
                    <TextField label="Teléfono (opcional)" size="small" value={nuevoTelefono} onChange={(e) => setNuevoTelefono(e.target.value)} />
                  </Stack>
                )}
              </Stack>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>{creditoGenerado ? 'Cerrar' : 'Cancelar'}</Button>
        {!creditoGenerado && (
          <Button variant="contained" color="accent" disabled={guardando || cargando} onClick={confirmar}>
            {registrandoContacto ? 'Registrando cliente…' : guardando ? 'Procesando…' : 'Confirmar devolución'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
