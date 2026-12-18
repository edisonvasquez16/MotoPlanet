import { useState, useEffect, useRef, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Box, Paper, Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  TextField, MenuItem, Stack, Button, Alert, TablePagination, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { moduloPorRuta } from '../metadatosModulos'
import { listarMovimientosCaja, registrarMovimientoCaja, listarRecurso } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'
import { useSesion } from '../useSesion'

const TIPOS = ['INGRESO', 'RETIRO']
const CATEGORIAS = [
  { valor: 'REINTEGRO', texto: 'Reintegro' },
  { valor: 'GASTO_OPERATIVO', texto: 'Gasto operativo' },
  { valor: 'RETIRO_ADMINISTRATIVO', texto: 'Retiro administrativo' },
  { valor: 'OTRO', texto: 'Otro' },
]

function FormularioMovimiento({ abierto, tipoInicial, sedeId, onCerrar, onGuardado }) {
  const { avisar } = useAviso()
  const [tipo, setTipo] = useState(tipoInicial || 'INGRESO')
  const [categoria, setCategoria] = useState('')
  const [valor, setValor] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const confirmar = async () => {
    if (!TIPOS.includes(tipo)) { setError('Selecciona un tipo'); return }
    if (!categoria) { setError('Selecciona una categoría'); return }
    const v = Number(valor)
    if (!Number.isInteger(v) || v <= 0) { setError('El valor debe ser un entero positivo'); return }
    if (!descripcion.trim()) { setError('La descripción es obligatoria'); return }
    setError('')
    setGuardando(true)
    try {
      await registrarMovimientoCaja({ sedeId, tipo, categoria, valor: v, descripcion: descripcion.trim() })
      avisar(tipo === 'INGRESO' ? 'Ingreso registrado' : 'Retiro registrado')
      onGuardado()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="xs">
      <DialogTitle>Registrar movimiento de caja</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField select label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <MenuItem value="INGRESO">Ingreso</MenuItem>
            <MenuItem value="RETIRO">Retiro</MenuItem>
          </TextField>
          <TextField select label="Categoría" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS.map((c) => <MenuItem key={c.valor} value={c.valor}>{c.texto}</MenuItem>)}
          </TextField>
          <TextField label="Valor" type="number" value={valor} onChange={(e) => setValor(e.target.value)} />
          <TextField label="Descripción" multiline minRows={2} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cancelar</Button>
        <Button variant="contained" color="accent" disabled={guardando} onClick={confirmar}>
          {guardando ? 'Guardando…' : 'Registrar'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default function MovimientosCaja() {
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const modulo = moduloPorRuta('/admin/caja/movimientos')
  const [params] = useSearchParams()
  const [sedeId, setSedeId] = useState(params.get('sedeId') || undefined)
  const { datos: datosSedes } = useDatos((s) => (esAdmin && !sedeId ? listarRecurso('sedes', s) : Promise.resolve(null)), [esAdmin, sedeId])
  const sedes = useMemo(() => datosSedes?.datos ?? [], [datosSedes])

  // Si es administrador, no vino `sedeId` por query param y aún no se ha resuelto ninguna,
  // preselecciona la primera sede de la lista en cuanto llegue.
  const sedePreseleccionada = useRef(false)
  useEffect(() => {
    if (esAdmin && !sedePreseleccionada.current && !sedeId && sedes.length > 0) {
      sedePreseleccionada.current = true
      setSedeId(sedes[0].id)
    }
  }, [esAdmin, sedeId, sedes])

  const [filtros, setFiltros] = useState({ tipo: params.get('tipo') || '', categoria: '', desde: '', hasta: '' })
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(20)
  const [dialogoAbierto, setDialogoAbierto] = useState(!!params.get('tipo'))

  const consulta = {
    sedeId,
    tipo: filtros.tipo || undefined,
    categoria: filtros.categoria || undefined,
    desde: filtros.desde || undefined,
    hasta: filtros.hasta || undefined,
    pagina: pagina + 1,
    limite: porPagina,
  }
  const { datos, cargando, error, recargar } = useDatos(
    (s) => listarMovimientosCaja(consulta, s),
    [filtros.tipo, filtros.categoria, filtros.desde, filtros.hasta, pagina, porPagina],
  )
  const filas = datos?.datos ?? []
  const total = datos?.meta?.total ?? filas.length

  const cambiarFiltro = (campo, valor) => { setFiltros((f) => ({ ...f, [campo]: valor })); setPagina(0) }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion}>
        <Button variant="contained" color="accent" startIcon={<AddIcon />} onClick={() => setDialogoAbierto(true)}>Registrar movimiento</Button>
      </EncabezadoModulo>

      <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
        <TextField select label="Tipo" size="small" sx={{ minWidth: 140 }} value={filtros.tipo} onChange={(e) => cambiarFiltro('tipo', e.target.value)}>
          <MenuItem value="">Todos</MenuItem>
          {TIPOS.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
        </TextField>
        <TextField select label="Categoría" size="small" sx={{ minWidth: 180 }} value={filtros.categoria} onChange={(e) => cambiarFiltro('categoria', e.target.value)}>
          <MenuItem value="">Todas</MenuItem>
          {CATEGORIAS.map((c) => <MenuItem key={c.valor} value={c.valor}>{c.texto}</MenuItem>)}
        </TextField>
        <TextField label="Desde" type="date" size="small" value={filtros.desde} onChange={(e) => cambiarFiltro('desde', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 160 }} />
        <TextField label="Hasta" type="date" size="small" value={filtros.hasta} onChange={(e) => cambiarFiltro('hasta', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 160 }} />
      </Stack>

      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!filas.length} textoVacio="Sin movimientos registrados.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Fecha</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>Categoría</TableCell>
                <TableCell>Descripción</TableCell>
                <TableCell align="right">Valor</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.id} hover>
                  <TableCell>{(f.creado_en ?? '').slice(0, 16).replace('T', ' ')}</TableCell>
                  <TableCell>{f.tipo}</TableCell>
                  <TableCell>{CATEGORIAS.find((c) => c.valor === f.categoria)?.texto ?? f.categoria}</TableCell>
                  <TableCell>{f.descripcion}</TableCell>
                  <TableCell align="right">{formatearPrecio(f.valor)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div" count={total} page={pagina} rowsPerPage={porPagina}
            rowsPerPageOptions={[10, 20, 50, 100]} labelRowsPerPage="Filas por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            onPageChange={(_, p) => setPagina(p)} onRowsPerPageChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(0) }}
          />
        </TableContainer>
      </Estado>

      {dialogoAbierto && (
        <FormularioMovimiento
          abierto={dialogoAbierto} tipoInicial={filtros.tipo} sedeId={sedeId}
          onCerrar={() => setDialogoAbierto(false)}
          onGuardado={() => { setDialogoAbierto(false); recargar() }}
        />
      )}
    </Box>
  )
}
