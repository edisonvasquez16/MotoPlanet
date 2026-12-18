import { useState } from 'react'
import { Box, Paper, Typography, List, ListItemButton, ListItemText, Alert, CircularProgress, Button } from '@mui/material'
import LogoutIcon from '@mui/icons-material/Logout'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import { sedesDisponiblesSesion, elegirSedeSesion } from './servicioAdmin'
import { useSesion } from './useSesion'
import logo from '../../assets/MotoPlanetLogo.jpeg'

// Pantalla intermedia: un vendedor sin sede activa debe elegir en cuál sede está trabajando
// antes de ver el resto del panel. Si no tiene ninguna sede asignada, se bloquea con un
// mensaje claro para que contacte al administrador.
export default function SelectorSedeVendedor() {
  const { recargarSesion, cerrar } = useSesion()
  const { datos, cargando, error, recargar } = useDatos((s) => sedesDisponiblesSesion(s), [])
  const [eligiendo, setEligiendo] = useState(false)
  const [errorElegir, setErrorElegir] = useState('')
  const sedes = datos?.datos ?? []

  const elegir = async (sedeId) => {
    setErrorElegir('')
    setEligiendo(true)
    try {
      await elegirSedeSesion(sedeId)
      await recargarSesion()
    } catch (err) {
      setErrorElegir(err.message)
    } finally {
      setEligiendo(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default' }}>
      <Paper variant="outlined" sx={{ p: 3, maxWidth: 420, width: '100%' }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
          <Box component="img" src={logo} alt="MotoPlanet Popayán" sx={{ height: 56, objectFit: 'contain' }} />
        </Box>
        <Typography variant="h6" component="h1" sx={{ mb: 1, textAlign: 'center' }}>Selecciona tu sede</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, textAlign: 'center' }}>
          Debes indicar en qué sede vas a trabajar antes de continuar.
        </Typography>
        {errorElegir && <Alert severity="error" sx={{ mb: 2 }}>{errorElegir}</Alert>}
        <Estado
          cargando={cargando} error={error} onReintentar={recargar}
          vacio={!sedes.length}
          textoVacio="No tienes ninguna sede asignada. Contacta a un administrador para que te asigne al menos una sede."
        >
          <List>
            {sedes.map((s) => (
              <ListItemButton key={s.id} disabled={eligiendo} onClick={() => elegir(s.id)}>
                <ListItemText primary={s.nombre} />
                {eligiendo && <CircularProgress size={18} />}
              </ListItemButton>
            ))}
          </List>
        </Estado>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={cerrar}
          >
            Cerrar sesión
          </Button>
        </Box>
      </Paper>
    </Box>
  )
}
