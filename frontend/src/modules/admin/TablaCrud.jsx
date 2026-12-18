import { useState, useMemo } from 'react'
import {
  Box, Button, Table, TableHead, TableRow, TableCell, TableBody, Paper, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, MenuItem, FormControlLabel, Switch, Alert, IconButton, Stack, TableContainer, Chip, Tooltip, TablePagination,
} from '@mui/material'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import VisibilityIcon from '@mui/icons-material/Visibility'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import { moduloPorRuta } from './metadatosModulos'
import EncabezadoModulo from './ui/EncabezadoModulo'
import ConfirmarDialogo from './ui/ConfirmarDialogo'
import { useAviso } from './ui/useAviso'
import { listarRecurso, crearRecurso, actualizarRecurso, eliminarRecurso } from './servicioAdmin'
import { useSesion } from './useSesion'

const normalizarTexto = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const textoALista = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((x) => String(x).trim()).filter(Boolean)

// Campos: { nombre, etiqueta, tipo: texto|numero|fecha|booleano|select|multilinea, opciones?, requerido?, enTabla? }
// accionExtra (opcional): { icono: Component, titulo, mostrar: (fila) => boolean, contenido: (fila, { cerrar, recargar }) => nodo }
// Permite agregar una acción adicional en la fila (ej. "Aprobar") que abre un diálogo propio, sin afectar
// el comportamiento de los módulos que no la usan.
export default function TablaCrud({ recurso, titulo, campos, valoresIniciales = {}, extra, preparar, alGuardar, opcionesExtra, validar, confirmarGuardar, accionExtra }) {
  const { usuario } = useSesion() ?? {}
  // El vendedor puede consultar (GET ya permitido por el backend) pero nunca crear/editar/eliminar;
  // se oculta la UI de escritura para no ofrecer acciones que el backend rechazaría con 403.
  const soloLectura = usuario?.rol === 'vendedor'
  const { datos, cargando, error, recargar } = useDatos((s) => listarRecurso(recurso, s), [recurso])
  const [editando, setEditando] = useState(null)
  const [formulario, setFormulario] = useState({})
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [confirmacion, setConfirmacion] = useState(null)
  const [filaAccionExtra, setFilaAccionExtra] = useState(null)
  const [filtros, setFiltros] = useState({})
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(10)
  const { avisar } = useAviso()
  const filas = datos?.datos ?? []
  const modulo = moduloPorRuta(`/admin/${recurso}`)

  const abrir = async (fila) => {
    setErrorForm('')
    setEditando(fila ?? {})
    const base = fila ? { ...fila } : { ...valoresIniciales }
    setFormulario(preparar ? await preparar(base, fila) : base)
  }

  const guardar = async (e, confirmado = false) => {
    e?.preventDefault?.()
    setErrorForm('')
    const problema = validar?.(formulario, filas, editando)
    if (problema) { setErrorForm(problema); return }
    const aviso = confirmarGuardar?.(formulario, editando)
    if (aviso && !confirmado) { setConfirmacion({ titulo: 'Confirmar cambio', mensaje: aviso, textoConfirmar: 'Continuar', alConfirmar: () => guardar(e, true) }); return }
    setGuardando(true)
    try {
      const cuerpo = {}
      campos.filter((c) => !c.soloLectura).forEach((c) => {
        const v = formulario[c.nombre]
        if (c.tipo === 'lista') {
          cuerpo[c.nombre] = textoALista(v)
          return
        }
        cuerpo[c.nombre] = c.tipo === 'numero' ? (v === '' || v == null ? null : Number(v)) : (v === '' ? null : v)
      })
      if (formulario.productos) cuerpo.productos = formulario.productos
      if (Array.isArray(formulario.colores)) {
        cuerpo.colores = formulario.colores
          .filter((c) => c.colorId)
          .map(({ id, colorId, referencia, orden, activo, variantes }) => ({
            id, colorId: Number(colorId), referencia: referencia || null, orden: orden ?? 0, activo: activo ?? 1,
            variantes: (variantes ?? []).filter((v) => String(v.talla ?? '').trim())
              .map(({ talla, precioCosto, precioVenta }) => ({ talla, precioCosto: precioCosto ?? null, precioVenta: precioVenta ?? null })),
          }))
      } else if (Array.isArray(formulario.variantes)) {
        cuerpo.variantes = formulario.variantes
          .filter((v) => String(v.talla ?? '').trim())
          .map(({ talla, precioCosto, precioVenta }) => ({ talla, precioCosto: precioCosto ?? null, precioVenta: precioVenta ?? null }))
      }
      if (Array.isArray(formulario.filas)) {
        cuerpo.filas = formulario.filas
          .filter((f) => String(f.talla ?? '').trim())
          .map(({ talla, medida1, medida2, equivalencia, orden }) => ({ talla, medida1: medida1 || null, medida2: medida2 || null, equivalencia: equivalencia || null, orden: orden ?? 0 }))
      }
      if (formulario.rol && !cuerpo.rol) cuerpo.rol = formulario.rol
      const r = editando.id ? await actualizarRecurso(recurso, editando.id, cuerpo) : await crearRecurso(recurso, cuerpo)
      if (alGuardar) await alGuardar(r.datos)
      avisar(editando.id ? 'Cambios guardados' : 'Registro creado')
      setEditando(null)
      recargar()
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setGuardando(false)
    }
  }

  const borrar = (fila) => setConfirmacion({
    titulo: 'Eliminar registro',
    mensaje: `¿Eliminar "${fila.nombre ?? fila.titulo ?? fila.email}"? Esta acción no se puede deshacer.`,
    textoConfirmar: 'Eliminar',
    destructivo: true,
    alConfirmar: async () => {
      try {
        await eliminarRecurso(recurso, fila.id)
        avisar('Registro eliminado')
        recargar()
      } catch (err) {
        avisar(err.message, 'error')
      }
    },
  })

  const columnas = campos.filter((c) => c.enTabla)
  const textoFiltrable = (fila, c) => {
    if (c.valorTabla) return c.valorTabla(fila)
    const v = fila[c.nombre]
    if (c.tipo === 'booleano') return v ? 'si' : 'no'
    if (Array.isArray(v)) return v.join(' ')
    return v == null ? '' : String(v)
  }
  const filasFiltradas = useMemo(() => columnas.reduce((acc, c) => {
    const f = (filtros[c.nombre] ?? '').trim()
    if (!f) return acc
    if (c.tipo === 'booleano' || c.filtroSelect) return acc.filter((fila) => textoFiltrable(fila, c) === f)
    const q = normalizarTexto(f)
    return acc.filter((fila) => normalizarTexto(textoFiltrable(fila, c)).includes(q))
  }, filas), [filas, filtros]) // eslint-disable-line react-hooks/exhaustive-deps
  const paginaValida = Math.min(pagina, Math.max(0, Math.ceil(filasFiltradas.length / porPagina) - 1))
  const filasPagina = filasFiltradas.slice(paginaValida * porPagina, paginaValida * porPagina + porPagina)
  const opcionesFiltro = (c) => [...new Set(filas.map((fila) => textoFiltrable(fila, c)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
  const hayFiltros = Object.values(filtros).some((v) => (v ?? '').trim())
  const cambiarFiltro = (nombre, valor) => { setFiltros((f) => ({ ...f, [nombre]: valor })); setPagina(0) }

  const valorCelda = (fila, c) => {
    if (c.valorTabla) return c.valorTabla(fila) || '—'
    const v = fila[c.nombre]
    if (c.tipo === 'booleano') return <Chip size="small" label={v ? 'Sí' : 'No'} color={v ? 'success' : 'default'} variant={v ? 'filled' : 'outlined'} />
    if (c.tipo === 'lista') return Array.isArray(v) && v.length ? v.join(', ') : '—'
    return v ?? '—'
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={titulo} descripcion={modulo?.descripcion}>
        {!soloLectura && <Button variant="contained" color="accent" onClick={() => abrir(null)}>Nuevo</Button>}
      </EncabezadoModulo>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!filas.length} textoVacio="Aún no hay registros.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                {campos.filter((c) => c.enTabla).map((c) => <TableCell key={c.nombre} sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700, ...(c.anchoTabla ? { width: c.anchoTabla } : {}) }}>{c.etiqueta}</TableCell>)}
                <TableCell align="right" sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Acciones</TableCell>
              </TableRow>
              <TableRow>
                {columnas.map((c) => (
                  <TableCell key={c.nombre} sx={{ py: 0.5 }}>
                    {c.tipo === 'booleano' ? (
                      <TextField select size="small" fullWidth value={filtros[c.nombre] ?? ''} onChange={(e) => cambiarFiltro(c.nombre, e.target.value)}
                        slotProps={{ select: { displayEmpty: true }, htmlInput: { 'aria-label': `Filtrar por ${c.etiqueta}` } }}>
                        <MenuItem value="">Todos</MenuItem>
                        <MenuItem value="si">Sí</MenuItem>
                        <MenuItem value="no">No</MenuItem>
                      </TextField>
                    ) : c.filtroSelect ? (
                      <TextField select size="small" fullWidth value={filtros[c.nombre] ?? ''} onChange={(e) => cambiarFiltro(c.nombre, e.target.value)}
                        slotProps={{ select: { displayEmpty: true, MenuProps: { slotProps: { paper: { sx: { maxHeight: 280 } } } } }, htmlInput: { 'aria-label': `Filtrar por ${c.etiqueta}` } }}>
                        <MenuItem value="">Todas</MenuItem>
                        {opcionesFiltro(c).map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                      </TextField>
                    ) : (
                      <TextField size="small" fullWidth placeholder="Filtrar" value={filtros[c.nombre] ?? ''} onChange={(e) => cambiarFiltro(c.nombre, e.target.value)}
                        slotProps={{ htmlInput: { 'aria-label': `Filtrar por ${c.etiqueta}` } }} />
                    )}
                  </TableCell>
                ))}
                <TableCell align="right" sx={{ py: 0.5 }}>
                  {hayFiltros && <Button size="small" onClick={() => { setFiltros({}); setPagina(0) }}>Limpiar</Button>}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {!filasPagina.length && <TableRow><TableCell colSpan={columnas.length + 1} align="center" sx={{ py: 4, color: 'text.secondary' }}>Ningún registro coincide con los filtros.</TableCell></TableRow>}
              {filasPagina.map((f) => (
                <TableRow key={f.id} hover>
                  {campos.filter((c) => c.enTabla).map((c) => <TableCell key={c.nombre} sx={c.anchoTabla ? { width: c.anchoTabla } : undefined}>{valorCelda(f, c)}</TableCell>)}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {soloLectura ? (
                      <Tooltip title="Ver"><IconButton size="small" aria-label="Ver" onClick={() => abrir(f)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
                    ) : (
                      <>
                        <Tooltip title="Editar"><IconButton size="small" aria-label="Editar" onClick={() => abrir(f)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                        {!opcionesExtra?.sinEliminar && <Tooltip title="Eliminar"><IconButton size="small" aria-label="Eliminar" onClick={() => borrar(f)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
                      </>
                    )}
                    {accionExtra && accionExtra.mostrar?.(f) && (
                      <Tooltip title={accionExtra.titulo}>
                        <IconButton size="small" aria-label={accionExtra.titulo} onClick={() => setFilaAccionExtra(f)}>
                          <accionExtra.icono fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div" count={filasFiltradas.length} page={paginaValida} rowsPerPage={porPagina}
            rowsPerPageOptions={[10, 25, 50, 100]} labelRowsPerPage="Filas por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            onPageChange={(_, p) => setPagina(p)} onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0) }}
          />
        </TableContainer>
      </Estado>
      <Dialog open={!!editando} onClose={() => setEditando(null)} fullWidth maxWidth="md" component="form" onSubmit={guardar}>
        <DialogTitle>{soloLectura ? 'Ver' : (editando?.id ? 'Editar' : 'Nuevo')} · {titulo}</DialogTitle>
        <DialogContent dividers>
          {errorForm && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{errorForm}</Alert>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {campos.map((c) => {
            if (c.soloLectura) return null
            const valor = formulario[c.nombre] ?? ''
            const cambiar = (v) => setFormulario((f) => (c.alCambiar ? c.alCambiar(f, v) : { ...f, [c.nombre]: v }))
            const opciones = c.opcionesDe ? c.opcionesDe(formulario) : c.opciones
            const deshabilitado = soloLectura || (c.deshabilitadoSi?.(formulario) ?? false)
            if (c.tipo === 'lista') {
              return (
                <Box key={c.nombre} sx={{ flex: '1 1 100%' }}>
                  <TextField
                    label={c.etiqueta} fullWidth margin="dense" helperText={c.ayuda}
                    value={Array.isArray(formulario[c.nombre]) ? formulario[c.nombre].join(', ') : (formulario[c.nombre] ?? '')}
                    onChange={(e) => cambiar(e.target.value)}
                  />
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                    {textoALista(formulario[c.nombre]).map((t) => <Chip key={t} size="small" label={t} />)}
                  </Stack>
                </Box>
              )
            }
            if (c.tipo === 'booleano') {
              return <FormControlLabel key={c.nombre} sx={{ display: 'block', flex: '1 1 100%' }} label={c.etiqueta}
                control={<Switch checked={!!formulario[c.nombre]} disabled={soloLectura} onChange={(e) => cambiar(e.target.checked ? 1 : 0)} />} />
            }
            return (
              <TextField
                key={c.nombre} label={c.etiqueta} value={valor} onChange={(e) => cambiar(e.target.value)}
                select={c.tipo === 'select'} multiline={c.tipo === 'multilinea'} minRows={c.tipo === 'multilinea' ? 3 : undefined}
                type={c.tipo === 'numero' ? 'number' : c.tipo === 'fecha' ? 'date' : c.tipo === 'password' ? 'password' : 'text'}
                placeholder={c.placeholder}
                slotProps={c.tipo === 'fecha' ? { inputLabel: { shrink: true } } : c.tipo === 'select' ? { select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 240 } } } } } } : undefined}
                required={c.requerido} disabled={deshabilitado} margin="dense" helperText={c.ayuda}
                sx={{ flex: c.tipo === 'multilinea' ? '1 1 100%' : '1 1 260px' }}
              >
                {c.tipo === 'select' && !c.requerido && <MenuItem value=""><em>Ninguna</em></MenuItem>}
                {c.tipo === 'select' && opciones.map((o) => <MenuItem key={o.valor} value={o.valor}>{o.texto}</MenuItem>)}
              </TextField>
            )
          })}
          </Box>
          {extra && extra({ formulario, setFormulario, editando, soloLectura })}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditando(null)}>{soloLectura ? 'Cerrar' : 'Cancelar'}</Button>
          {!soloLectura && <Button type="submit" variant="contained" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>}
        </DialogActions>
      </Dialog>
      <ConfirmarDialogo
        abierto={!!confirmacion} titulo={confirmacion?.titulo} mensaje={confirmacion?.mensaje} textoConfirmar={confirmacion?.textoConfirmar}
        destructivo={confirmacion?.destructivo} onCancelar={() => setConfirmacion(null)}
        onConfirmar={() => { const c = confirmacion; setConfirmacion(null); c.alConfirmar() }}
      />
      {accionExtra && filaAccionExtra && accionExtra.contenido(filaAccionExtra, {
        cerrar: () => setFilaAccionExtra(null),
        recargar,
      })}
    </Box>
  )
}
