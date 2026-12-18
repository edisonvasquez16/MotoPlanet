import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Box, Paper, Typography, Button, Alert, Stack, Grid } from '@mui/material'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { moduloPorRuta } from '../metadatosModulos'
import { estadoCaja, cerrarCaja, listarRecurso } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'
import { useSesion } from '../useSesion'

export default function CerrarCaja() {
  const navegar = useNavigate()
  const { avisar } = useAviso()
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const modulo = moduloPorRuta('/admin/caja/cerrar')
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

  const { datos, cargando, error, recargar } = useDatos((s) => estadoCaja({ sedeId }, s), [sedeId])
  const estado = datos?.datos
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  const confirmar = async () => {
    setErrorForm('')
    setGuardando(true)
    try {
      await cerrarCaja({ sedeId })
      avisar('Caja cerrada correctamente')
      navegar('/admin/caja')
    } catch (err) {
      if (err.codigo === 'ARQUEO_REQUERIDO') {
        setErrorForm('Debes realizar el arqueo de caja antes de cerrarla.')
      } else {
        setErrorForm(err.message)
      }
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={estado?.estado !== 'ABIERTA'} textoVacio="No hay una caja abierta para cerrar.">
        {errorForm && (
          <Alert severity="error" sx={{ mb: 2 }} action={
            errorForm.includes('arqueo') ? <Button color="inherit" size="small" onClick={() => navegar(sedeId ? `/admin/caja/arqueo?sedeId=${sedeId}` : '/admin/caja/arqueo')}>Ir al arqueo</Button> : undefined
          }>
            {errorForm}
          </Alert>
        )}
        {estado?.estado === 'ABIERTA' && (
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Resumen de la sesión</Typography>
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 6, sm: 4 }}><Typography variant="body2" color="text.secondary">Fondo inicial</Typography><Typography>{formatearPrecio(estado.fondoInicial)}</Typography></Grid>
              <Grid size={{ xs: 6, sm: 4 }}><Typography variant="body2" color="text.secondary">Total ventas</Typography><Typography>{formatearPrecio(estado.totales.totalVentas)}</Typography></Grid>
              <Grid size={{ xs: 6, sm: 4 }}><Typography variant="body2" color="text.secondary">Ingresos</Typography><Typography>{formatearPrecio(estado.totales.totalIngresos)}</Typography></Grid>
              <Grid size={{ xs: 6, sm: 4 }}><Typography variant="body2" color="text.secondary">Retiros</Typography><Typography>{formatearPrecio(estado.totales.totalRetiros)}</Typography></Grid>
              <Grid size={{ xs: 6, sm: 4 }}><Typography variant="body2" color="text.secondary">Efectivo esperado</Typography><Typography>{formatearPrecio(estado.totales.efectivoEsperado)}</Typography></Grid>
            </Grid>
          </Paper>
        )}
        <Alert severity="warning" sx={{ mb: 2 }}>
          Esta acción requiere que ya exista un arqueo registrado para esta sesión. Si aún no lo
          has hecho, <Button size="small" onClick={() => navegar(sedeId ? `/admin/caja/arqueo?sedeId=${sedeId}` : '/admin/caja/arqueo')}>realiza el arqueo primero</Button>.
        </Alert>
        <Stack direction="row" spacing={2}>
          <Button variant="contained" color="primary" disabled={guardando} onClick={confirmar}>
            {guardando ? 'Cerrando…' : 'Confirmar cierre de caja'}
          </Button>
          <Button variant="outlined" onClick={() => navegar('/admin/caja')}>Cancelar</Button>
        </Stack>
      </Estado>
    </Box>
  )
}
