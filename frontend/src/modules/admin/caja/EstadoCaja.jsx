import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Paper, Typography, Grid, TextField, MenuItem, Button, Stack, Chip, Alert, Divider,
} from '@mui/material'
import AddCircleOutlineOutlinedIcon from '@mui/icons-material/AddCircleOutlineOutlined'
import RemoveCircleOutlineOutlinedIcon from '@mui/icons-material/RemoveCircleOutlineOutlined'
import ListAltIcon from '@mui/icons-material/ListAlt'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import FactCheckIcon from '@mui/icons-material/FactCheck'
import LockIcon from '@mui/icons-material/Lock'
import HistoryIcon from '@mui/icons-material/History'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useSesion } from '../useSesion'
import { moduloPorRuta } from '../metadatosModulos'
import { estadoCaja, listarRecurso } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'

// Calcula un texto de "tiempo transcurrido" desde una fecha ISO (naive, basta para esta vista).
function tiempoTranscurrido(iso) {
  if (!iso) return '—'
  const inicio = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T'))
  if (Number.isNaN(inicio.getTime())) return '—'
  const ms = Date.now() - inicio.getTime()
  const minutos = Math.max(0, Math.floor(ms / 60000))
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  if (horas <= 0) return `${resto} min`
  return `${horas} h ${resto} min`
}

function TarjetaTotal({ titulo, valor, color }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, textAlign: 'center', height: '100%' }}>
      <Typography variant="caption" color="text.secondary">{titulo}</Typography>
      <Typography variant="h6" sx={{ fontWeight: 700, color }}>{formatearPrecio(valor)}</Typography>
    </Paper>
  )
}

export default function EstadoCaja() {
  const navegar = useNavigate()
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const modulo = moduloPorRuta('/admin/caja')

  const [sedeId, setSedeId] = useState(esAdmin ? '' : (usuario?.sedeActivaId ?? ''))
  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = useMemo(() => datosSedes?.datos ?? [], [datosSedes])

  // Si es administrador y aún no ha elegido sede, preselecciona la primera de la lista en
  // cuanto llegue (orden ya resuelto por el backend). No sobrescribe si el usuario ya cambió el valor.
  const sedePreseleccionada = useRef(false)
  useEffect(() => {
    if (esAdmin && !sedePreseleccionada.current && sedeId === '' && sedes.length > 0) {
      sedePreseleccionada.current = true
      setSedeId(sedes[0].id)
    }
  }, [esAdmin, sedeId, sedes])

  const sedeConsulta = esAdmin ? sedeId : usuario?.sedeActivaId

  const { datos, cargando, error, recargar } = useDatos(
    (s) => (sedeConsulta ? estadoCaja({ sedeId: sedeConsulta }, s) : Promise.resolve({ datos: null })),
    [sedeConsulta],
  )
  const estado = datos?.datos

  // Arma el sufijo con sedeId para heredarlo en la navegación a las subpantallas de caja cuando
  // el usuario es administrador (las subpantallas lo necesitan para resolver su sesión/sede).
  const sufijoSede = (separador) => (esAdmin && sedeId ? `${separador}sedeId=${sedeId}` : '')

  // Refresca el "tiempo transcurrido" cada minuto sin volver a pedir datos al servidor.
  const [, forzarRender] = useState(0)
  useEffect(() => {
    const id = setInterval(() => forzarRender((n) => n + 1), 60000)
    return () => clearInterval(id)
  }, [])

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion}>
        <Button variant="outlined" startIcon={<HistoryIcon />} onClick={() => navegar('/admin/caja/historial')}>
          Historial de cierres
        </Button>
      </EncabezadoModulo>

      {esAdmin && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <TextField
            select label="Sede" size="small" sx={{ minWidth: 240 }}
            value={sedeId} onChange={(e) => setSedeId(e.target.value)}
          >
            {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
          </TextField>
        </Paper>
      )}

      {esAdmin && !sedeId ? (
        <Alert severity="info">Selecciona una sede para consultar el estado de su caja.</Alert>
      ) : (
        <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={false}>
          {estado?.estado === 'SIN_CAJA_ABIERTA' ? (
            <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="h6" sx={{ mb: 1 }}>No hay una caja abierta en esta sede</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Debes abrir la caja con un fondo inicial antes de poder registrar ventas o movimientos.
              </Typography>
              <Button
                variant="contained" color="accent"
                onClick={() => navegar(esAdmin && sedeId ? `/admin/caja/abrir?sedeId=${sedeId}` : '/admin/caja/abrir')}
              >
                Abrir caja
              </Button>
            </Paper>
          ) : estado?.estado === 'ABIERTA' ? (
            <>
              <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  <Chip color="success" label="Caja abierta" />
                  <Typography variant="body2">Sede: <strong>{sedes.find((s) => s.id === estado.sedeId)?.nombre ?? usuario?.sedeActivaNombre ?? estado.sedeId}</strong></Typography>
                  <Typography variant="body2">Abrió: <strong>{estado.abiertoPorNombre ?? '—'}</strong></Typography>
                  <Typography variant="body2">Hace: <strong>{tiempoTranscurrido(estado.abiertaEn)}</strong></Typography>
                  <Typography variant="body2">Fondo inicial: <strong>{formatearPrecio(estado.fondoInicial)}</strong></Typography>
                </Stack>
              </Paper>

              <Grid container spacing={1.5} sx={{ mb: 2 }}>
                <Grid size={{ xs: 6, sm: 3 }}><TarjetaTotal titulo="Efectivo esperado" valor={estado.totales.efectivoEsperado} color="accent.dark" /></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><TarjetaTotal titulo="Total ventas" valor={estado.totales.totalVentas} /></Grid>
                <Grid size={{ xs: 6, sm: 2.4 }}><TarjetaTotal titulo="Efectivo" valor={estado.totales.totalEfectivo} /></Grid>
                <Grid size={{ xs: 6, sm: 2.4 }}><TarjetaTotal titulo="Transferencia" valor={estado.totales.totalTransferencia} /></Grid>
                <Grid size={{ xs: 6, sm: 2.4 }}><TarjetaTotal titulo="Tarjeta" valor={estado.totales.totalTarjeta} /></Grid>
                <Grid size={{ xs: 6, sm: 2.4 }}><TarjetaTotal titulo="Addi/Esmiopción" valor={estado.totales.totalAddi} /></Grid>
                <Grid size={{ xs: 6, sm: 2.4 }}><TarjetaTotal titulo="Ingresos" valor={estado.totales.totalIngresos} color="success.main" /></Grid>
                <Grid size={{ xs: 6, sm: 2.4 }}><TarjetaTotal titulo="Retiros" valor={estado.totales.totalRetiros} color="error.main" /></Grid>
              </Grid>

              <Divider sx={{ my: 2 }} />

              <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap' }}>
                <Button variant="outlined" startIcon={<AddCircleOutlineOutlinedIcon />} onClick={() => navegar(`/admin/caja/movimientos?tipo=INGRESO${sufijoSede('&')}`)}>Registrar ingreso</Button>
                <Button variant="outlined" startIcon={<RemoveCircleOutlineOutlinedIcon />} onClick={() => navegar(`/admin/caja/movimientos?tipo=RETIRO${sufijoSede('&')}`)}>Registrar retiro</Button>
                <Button variant="outlined" startIcon={<ListAltIcon />} onClick={() => navegar(`/admin/caja/movimientos${sufijoSede('?')}`)}>Ver movimientos</Button>
                <Button variant="outlined" startIcon={<ReceiptLongIcon />} onClick={() => navegar(`/admin/caja/ventas${sufijoSede('?')}`)}>Ver ventas</Button>
                <Button variant="outlined" startIcon={<FactCheckIcon />} onClick={() => navegar(`/admin/caja/arqueo${sufijoSede('?')}`)}>Realizar arqueo</Button>
                <Button variant="contained" color="primary" startIcon={<LockIcon />} onClick={() => navegar(`/admin/caja/cerrar${sufijoSede('?')}`)}>Cerrar caja</Button>
              </Stack>
            </>
          ) : null}
        </Estado>
      )}
    </Box>
  )
}
