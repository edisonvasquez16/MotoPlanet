import { useState, useMemo, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Box, Paper, Typography, Table, TableHead, TableRow, TableCell, TableBody, TextField, Button,
  Alert, Stack, ToggleButton, ToggleButtonGroup, Chip,
} from '@mui/material'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { moduloPorRuta } from '../metadatosModulos'
import { estadoCaja, registrarArqueoCaja, listarRecurso } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'
import { DENOMINACIONES } from './denominaciones'
import { useSesion } from '../useSesion'

const COLOR_ESTADO = { CUADRADO: 'success', SOBRANTE: 'info', FALTANTE: 'error' }

export default function ArqueoCaja() {
  const navegar = useNavigate()
  const { avisar } = useAviso()
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const modulo = moduloPorRuta('/admin/caja/arqueo')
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

  const { datos, cargando, error } = useDatos((s) => estadoCaja({ sedeId }, s), [sedeId])
  const estado = datos?.datos
  const efectivoEsperado = estado?.estado === 'ABIERTA' ? estado.totales.efectivoEsperado : null

  const [modo, setModo] = useState('denominaciones')
  const [cantidades, setCantidades] = useState({})
  const [montoTotal, setMontoTotal] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [resultado, setResultado] = useState(null)

  const efectivoContado = useMemo(() => {
    if (modo === 'denominaciones') {
      return DENOMINACIONES.reduce((acc, d) => acc + d * (Number(cantidades[d]) || 0), 0)
    }
    return Number(montoTotal) || 0
  }, [modo, cantidades, montoTotal])

  const diferencia = efectivoEsperado != null ? efectivoContado - efectivoEsperado : null
  const estadoArqueo = diferencia === null ? null : diferencia === 0 ? 'CUADRADO' : diferencia > 0 ? 'SOBRANTE' : 'FALTANTE'

  const confirmar = async () => {
    setErrorForm('')
    if (estadoArqueo !== 'CUADRADO' && !observaciones.trim()) {
      setErrorForm('Indica observaciones ya que hay una diferencia entre lo esperado y lo contado')
      return
    }
    setGuardando(true)
    try {
      const cuerpo = modo === 'denominaciones'
        ? { sedeId, denominaciones: DENOMINACIONES.map((d) => ({ denominacion: d, cantidad: Number(cantidades[d]) || 0 })), observaciones: observaciones.trim() || undefined }
        : { sedeId, efectivoContado: Number(montoTotal) || 0, observaciones: observaciones.trim() || undefined }
      const r = await registrarArqueoCaja(cuerpo)
      setResultado(r.datos)
      avisar('Arqueo registrado')
    } catch (err) {
      setErrorForm(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Estado cargando={cargando} error={error} vacio={estado?.estado !== 'ABIERTA'} textoVacio="No hay una caja abierta para arquear.">
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography variant="subtitle1">Efectivo esperado: <strong>{formatearPrecio(efectivoEsperado ?? 0)}</strong></Typography>
        </Paper>

        {errorForm && <Alert severity="error" sx={{ mb: 2 }}>{errorForm}</Alert>}

        <ToggleButtonGroup exclusive size="small" value={modo} onChange={(_, v) => v && setModo(v)} sx={{ mb: 2 }}>
          <ToggleButton value="denominaciones">Conteo por denominación</ToggleButton>
          <ToggleButton value="total">Monto total contado</ToggleButton>
        </ToggleButtonGroup>

        {modo === 'denominaciones' ? (
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Denominación</TableCell>
                  <TableCell align="right">Cantidad</TableCell>
                  <TableCell align="right">Subtotal</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {DENOMINACIONES.map((d) => (
                  <TableRow key={d}>
                    <TableCell>{formatearPrecio(d)}</TableCell>
                    <TableCell align="right">
                      <TextField
                        type="number" size="small" sx={{ width: 90 }} value={cantidades[d] ?? ''}
                        slotProps={{ htmlInput: { min: 0 } }}
                        onChange={(e) => setCantidades((c) => ({ ...c, [d]: e.target.value }))}
                      />
                    </TableCell>
                    <TableCell align="right">{formatearPrecio(d * (Number(cantidades[d]) || 0))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        ) : (
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <TextField label="Monto total contado" type="number" value={montoTotal} onChange={(e) => setMontoTotal(e.target.value)} />
          </Paper>
        )}

        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography>Contado: <strong>{formatearPrecio(efectivoContado)}</strong></Typography>
            <Typography>Diferencia: <strong>{formatearPrecio(diferencia ?? 0)}</strong></Typography>
            {estadoArqueo && <Chip label={estadoArqueo} color={COLOR_ESTADO[estadoArqueo]} />}
          </Stack>
        </Paper>

        <TextField
          label="Observaciones" multiline minRows={2} fullWidth sx={{ mb: 2 }} value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          helperText={estadoArqueo !== 'CUADRADO' ? 'Obligatorio porque hay una diferencia' : 'Opcional'}
        />

        {resultado ? (
          <Stack spacing={2}>
            <Alert severity="success">Arqueo registrado correctamente.</Alert>
            <Stack direction="row" spacing={2}>
              <Button variant="contained" color="accent" onClick={() => navegar(sedeId ? `/admin/caja/cerrar?sedeId=${sedeId}` : '/admin/caja/cerrar')}>Ir a cerrar caja</Button>
              <Button variant="outlined" onClick={() => navegar('/admin/caja')}>Volver a caja</Button>
            </Stack>
          </Stack>
        ) : (
          <Button variant="contained" color="accent" disabled={guardando} onClick={confirmar}>
            {guardando ? 'Guardando…' : 'Registrar arqueo'}
          </Button>
        )}
      </Estado>
    </Box>
  )
}
