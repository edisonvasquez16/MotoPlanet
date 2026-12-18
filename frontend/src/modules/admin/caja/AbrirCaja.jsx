import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Box, Paper, TextField, MenuItem, Button, Alert, Stack } from '@mui/material'
import useDatos from '../../../shared/useDatos'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { useAviso } from '../ui/useAviso'
import { useSesion } from '../useSesion'
import { moduloPorRuta } from '../metadatosModulos'
import { abrirCaja, listarRecurso } from '../servicioAdmin'

// Formulario de apertura de caja: fondo inicial (obligatorio) y observaciones (opcional). Para
// el vendedor la sede se resuelve en el backend (su sede activa). Para el administrador es
// obligatorio indicar la sede: se preselecciona con el query param `sedeId` (heredado desde el
// selector de "Sede a consultar" de EstadoCaja) y puede cambiarse aquí mismo.
export default function AbrirCaja() {
  const navegar = useNavigate()
  const { avisar } = useAviso()
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const [params] = useSearchParams()

  const [sedeId, setSedeId] = useState(esAdmin ? (params.get('sedeId') || '') : '')
  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = useMemo(() => datosSedes?.datos ?? [], [datosSedes])

  // Si es administrador, no vino `sedeId` por query param y aún no se ha elegido ninguna,
  // preselecciona la primera sede de la lista en cuanto llegue.
  const sedePreseleccionada = useRef(false)
  useEffect(() => {
    if (esAdmin && !sedePreseleccionada.current && sedeId === '' && sedes.length > 0) {
      sedePreseleccionada.current = true
      setSedeId(sedes[0].id)
    }
  }, [esAdmin, sedeId, sedes])

  const [fondoInicial, setFondoInicial] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const modulo = moduloPorRuta('/admin/caja/abrir')

  const confirmar = async () => {
    if (esAdmin && !sedeId) { setError('Selecciona la sede en la que se abrirá la caja'); return }
    const fondo = Number(fondoInicial)
    if (!Number.isInteger(fondo) || fondo < 0) { setError('El fondo inicial debe ser un entero mayor o igual a 0'); return }
    setError('')
    setGuardando(true)
    try {
      await abrirCaja({
        ...(esAdmin ? { sedeId: Number(sedeId) } : {}),
        fondoInicial: fondo,
        observaciones: observaciones.trim() || undefined,
      })
      avisar('Caja abierta correctamente')
      navegar('/admin/caja')
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Paper variant="outlined" sx={{ p: 2, maxWidth: 480 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2}>
          {esAdmin && (
            <TextField
              select label="Sede" required value={sedeId}
              onChange={(e) => setSedeId(e.target.value)}
              helperText="Sede en la que se abrirá la caja"
            >
              {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
            </TextField>
          )}
          <TextField
            label="Fondo inicial" type="number" required value={fondoInicial}
            onChange={(e) => setFondoInicial(e.target.value)} helperText="Valor en COP con el que abre la caja"
          />
          <TextField
            label="Observaciones (opcional)" multiline minRows={2} value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
          />
          <Button variant="contained" color="accent" disabled={guardando || (esAdmin && !sedeId)} onClick={confirmar}>
            {guardando ? 'Abriendo…' : 'Abrir caja'}
          </Button>
        </Stack>
      </Paper>
    </Box>
  )
}
