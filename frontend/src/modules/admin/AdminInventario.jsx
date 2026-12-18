import { useEffect, useState, useMemo } from 'react'
import {
  Box, Table, TableHead, TableRow, TableCell, TableBody, Paper, TableContainer, TextField, MenuItem,
  Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert, CircularProgress, Typography,
  Autocomplete, Grid,
} from '@mui/material'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import EncabezadoModulo from './ui/EncabezadoModulo'
import { useAviso } from './ui/useAviso'
import { moduloPorRuta } from './metadatosModulos'
import { listarInventario, listarRecurso, ajustarInventario, obtenerProducto } from './servicioAdmin'
import { useSesion } from './useSesion'

const normalizarTexto = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const TIPOS = [{ valor: 'entrada', texto: 'Entrada' }, { valor: 'salida', texto: 'Salida' }, { valor: 'ajuste', texto: 'Ajuste (fija el total)' }]
const VACIO = { sedeId: '', productoId: '', productoColorId: '', productoVarianteId: '', cantidad: '', tipo: 'entrada', motivo: '' }

function FormularioAjuste({ sedes, abierto, onCerrar, onGuardado }) {
  const [f, setF] = useState(VACIO)
  const [producto, setProducto] = useState(null)
  const [buscandoProducto, setBuscandoProducto] = useState(false)
  const [errorProducto, setErrorProducto] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const { avisar } = useAviso()
  // Lista completa de productos para el buscador; se centraliza en este listado en lugar de recordar IDs
  const { datos: datosProductos } = useDatos((s) => listarRecurso('productos', s), [])
  // Los servicios no manejan inventario: se excluyen de las opciones de ajuste
  const productos = (datosProductos?.datos ?? []).filter((p) => !p.es_servicio)

  const cambiarProductoId = (valor) => {
    setF((x) => ({ ...x, productoId: valor, productoColorId: '', productoVarianteId: '' }))
    setProducto(null)
    setErrorProducto('')
  }

  const seleccionarProducto = (p) => {
    if (p?.es_servicio) return
    setF((x) => ({ ...x, productoId: p ? String(p.id) : '', productoColorId: '', productoVarianteId: '' }))
    setProducto(p ?? null)
    setErrorProducto('')
  }

  // Al ingresar el ID de producto se consulta su información (colores y tallas) para diligenciar el resto con "select"
  useEffect(() => {
    const id = Number(f.productoId)
    if (!f.productoId || !Number.isInteger(id) || id < 1) return undefined
    const controlador = new AbortController()
    const temporizador = setTimeout(() => {
      setBuscandoProducto(true)
      obtenerProducto(id, controlador.signal)
        .then((r) => {
          if (r.datos?.es_servicio) {
            setProducto(null)
            setErrorProducto('Este producto es un servicio: no maneja inventario')
            return
          }
          setProducto(r.datos)
          setF((x) => ({ ...x, productoColorId: '', productoVarianteId: '' }))
        })
        .catch((err) => { if (err.name !== 'AbortError') { setProducto(null); setErrorProducto('No se encontró un producto con ese ID') } })
        .finally(() => setBuscandoProducto(false))
    }, 400)
    return () => { clearTimeout(temporizador); controlador.abort() }
  }, [f.productoId])

  const colorSeleccionado = producto?.colores?.find((c) => String(c.id) === String(f.productoColorId))
  const tieneColores = (producto?.colores?.length ?? 0) > 0
  const tieneVariantes = (colorSeleccionado?.variantes?.length ?? 0) > 0

  const guardar = async (e) => {
    e.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await ajustarInventario({
        sedeId: Number(f.sedeId), productoId: Number(f.productoId),
        productoColorId: f.productoColorId ? Number(f.productoColorId) : null,
        productoVarianteId: f.productoVarianteId ? Number(f.productoVarianteId) : null,
        cantidad: Number(f.cantidad), tipo: f.tipo, motivo: f.motivo || null,
      })
      avisar('Movimiento registrado')
      onGuardado()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="md" component="form" onSubmit={guardar}>
      <DialogTitle>Ajuste de inventario</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Sede" fullWidth required value={f.sedeId} onChange={(e) => setF((x) => ({ ...x, sedeId: e.target.value }))}>
              {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="ID de producto" fullWidth required type="number" value={f.productoId} onChange={(e) => cambiarProductoId(e.target.value)}
              helperText={errorProducto} error={!!errorProducto}
              InputProps={{ endAdornment: buscandoProducto ? <CircularProgress size={18} /> : null }} />
          </Grid>
          <Grid size={12}>
            <Autocomplete
              options={productos}
              value={producto && productos.some((p) => p.id === producto.id) ? producto : null}
              getOptionLabel={(p) => `${p.nombre}${p.referencia ? ` · Ref. ${p.referencia}` : ''}`}
              isOptionEqualToValue={(p, v) => p.id === v.id}
              onChange={(_, v) => seleccionarProducto(v)}
              renderInput={(params) => <TextField {...params} label="Buscar producto por nombre" />} />
          </Grid>
          {producto && (
            <Grid size={12} sx={{ mt: -1.5 }}>
              <Typography variant="body2" color="text.secondary">
                {producto.nombre}{producto.referencia ? ` · Ref. ${producto.referencia}` : ''}
              </Typography>
            </Grid>
          )}
          {tieneColores && (
            <Grid size={{ xs: 12, sm: tieneVariantes ? 6 : 12 }}>
              <TextField select label="Color" fullWidth value={f.productoColorId}
                onChange={(e) => setF((x) => ({ ...x, productoColorId: e.target.value, productoVarianteId: '' }))}
                helperText="Opcional: deja vacío para ajustar el inventario general del producto">
                <MenuItem value="">Sin color específico</MenuItem>
                {producto.colores.map((c) => <MenuItem key={c.id} value={c.id}>{c.nombre}</MenuItem>)}
              </TextField>
            </Grid>
          )}
          {tieneVariantes && (
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Talla" fullWidth value={f.productoVarianteId}
                onChange={(e) => setF((x) => ({ ...x, productoVarianteId: e.target.value }))}
                helperText="Opcional: deja vacío para ajustar el inventario del color completo">
                <MenuItem value="">Sin talla específica</MenuItem>
                {colorSeleccionado.variantes.map((v) => <MenuItem key={v.id} value={v.id}>{v.talla}</MenuItem>)}
              </TextField>
            </Grid>
          )}
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Tipo de movimiento" fullWidth required value={f.tipo} onChange={(e) => setF((x) => ({ ...x, tipo: e.target.value }))}>
              {TIPOS.map((t) => <MenuItem key={t.valor} value={t.valor}>{t.texto}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField label="Cantidad" fullWidth required type="number" value={f.cantidad} onChange={(e) => setF((x) => ({ ...x, cantidad: e.target.value }))}
              helperText={f.tipo === 'ajuste' ? 'Cantidad final que quedará en el inventario' : ''} />
          </Grid>
          <Grid size={12}>
            <TextField label="Motivo" fullWidth multiline minRows={2} value={f.motivo} onChange={(e) => setF((x) => ({ ...x, motivo: e.target.value }))} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cancelar</Button>
        <Button type="submit" variant="contained" disabled={guardando}>{guardando ? 'Guardando…' : 'Registrar'}</Button>
      </DialogActions>
    </Dialog>
  )
}

export default function AdminInventario() {
  const { usuario } = useSesion()
  const esVendedor = usuario?.rol === 'vendedor'
  const [sedeId, setSedeId] = useState(esVendedor ? (usuario?.sedeActivaId ?? '') : '')
  const [dialogo, setDialogo] = useState(false)
  // Cambia en cada apertura para remontar el formulario y así partir siempre de un estado limpio
  const [dialogoClave, setDialogoClave] = useState(0)
  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []
  const { datos, cargando, error, recargar } = useDatos((s) => listarInventario(sedeId || null, s), [sedeId])
  const filas = useMemo(() => datos?.datos ?? [], [datos])
  const modulo = moduloPorRuta('/admin/inventario')

  const [filtros, setFiltros] = useState({ producto: '', color: '', talla: '' })
  const cambiarFiltro = (nombre, valor) => setFiltros((f) => ({ ...f, [nombre]: valor }))
  const hayFiltros = Object.values(filtros).some((v) => (v ?? '').trim())

  const filasFiltradas = useMemo(() => {
    const qProducto = normalizarTexto(filtros.producto)
    const qColor = normalizarTexto(filtros.color)
    const qTalla = normalizarTexto(filtros.talla)
    return filas.filter((f) => (
      (!qProducto || normalizarTexto(f.producto_nombre).includes(qProducto))
      && (!qColor || normalizarTexto(f.color_nombre ?? '').includes(qColor))
      && (!qTalla || normalizarTexto(f.talla ?? '').includes(qTalla))
    ))
  }, [filas, filtros])

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion}>
        {!esVendedor && (
          <Button variant="contained" color="accent" onClick={() => { setDialogoClave((k) => k + 1); setDialogo(true) }} disabled={!sedes.length}>Registrar ajuste</Button>
        )}
      </EncabezadoModulo>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!filas.length} textoVacio="Sin existencias registradas todavía.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Producto</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Color</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Talla</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Sede</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }} align="right">Cantidad</TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ py: 0.5 }}>
                  <TextField size="small" fullWidth placeholder="Filtrar" value={filtros.producto} onChange={(e) => cambiarFiltro('producto', e.target.value)}
                    slotProps={{ htmlInput: { 'aria-label': 'Filtrar por Producto' } }} />
                </TableCell>
                <TableCell sx={{ py: 0.5 }}>
                  <TextField size="small" fullWidth placeholder="Filtrar" value={filtros.color} onChange={(e) => cambiarFiltro('color', e.target.value)}
                    slotProps={{ htmlInput: { 'aria-label': 'Filtrar por Color' } }} />
                </TableCell>
                <TableCell sx={{ py: 0.5 }}>
                  <TextField size="small" fullWidth placeholder="Filtrar" value={filtros.talla} onChange={(e) => cambiarFiltro('talla', e.target.value)}
                    slotProps={{ htmlInput: { 'aria-label': 'Filtrar por Talla' } }} />
                </TableCell>
                <TableCell sx={{ py: 0.5 }}>
                  <TextField select size="small" fullWidth value={sedeId} disabled={esVendedor}
                    onChange={(e) => setSedeId(e.target.value)}
                    slotProps={{ htmlInput: { 'aria-label': 'Filtrar por Sede' } }}>
                    {!esVendedor && <MenuItem value="">Todas (consolidado)</MenuItem>}
                    {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell align="right" sx={{ py: 0.5 }}>
                  {hayFiltros && <Button size="small" onClick={() => setFiltros({ producto: '', color: '', talla: '' })}>Limpiar</Button>}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!filasFiltradas.length && <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>Ningún registro coincide con los filtros.</TableCell></TableRow>}
              {filasFiltradas.map((f) => (
                <TableRow key={f.id} hover>
                  <TableCell>{f.producto_nombre}</TableCell>
                  <TableCell>{f.color_nombre ?? '—'}</TableCell>
                  <TableCell>{f.talla ?? '—'}</TableCell>
                  <TableCell>{f.sede_nombre}</TableCell>
                  <TableCell align="right">{f.cantidad}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Estado>
      <FormularioAjuste key={dialogoClave} sedes={sedes} abierto={dialogo} onCerrar={() => setDialogo(false)} onGuardado={() => { setDialogo(false); recargar() }} />
    </Box>
  )
}
