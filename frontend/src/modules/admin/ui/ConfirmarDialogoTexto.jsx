import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button, TextField, Alert, Stack } from '@mui/material'

// Diálogo de confirmación reforzada: exige escribir un texto exacto además de una contraseña.
// Pensado para acciones irreversibles de alto riesgo (ej. purga total de la base de datos).
// El llamador debe remontarlo (ej. con `key`) cada vez que se abre para partir de un estado limpio.
function ConfirmarDialogoTexto({
  abierto, titulo = 'Confirmar', mensaje, textoRequerido, textoConfirmar = 'Confirmar',
  error, cargando = false, onConfirmar, onCancelar,
}) {
  const [confirmacion, setConfirmacion] = useState('')
  const [password, setPassword] = useState('')

  // Si cambia a un error de contraseña incorrecta, se limpia el campo para evitar reenvíos accidentales.
  const [errorAnterior, setErrorAnterior] = useState(error)
  if (errorAnterior !== error) {
    setErrorAnterior(error)
    if (error && /contraseña/i.test(error) && password !== '') setPassword('')
  }

  const habilitado = confirmacion === textoRequerido && password.trim().length > 0 && !cargando

  return (
    <Dialog open={abierto} onClose={onCancelar} aria-labelledby="titulo-confirmar-texto" aria-describedby="mensaje-confirmar-texto" fullWidth maxWidth="xs">
      <DialogTitle id="titulo-confirmar-texto">{titulo}</DialogTitle>
      <DialogContent>
        <DialogContentText id="mensaje-confirmar-texto" sx={{ mb: 2 }}>{mensaje}</DialogContentText>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label={`Escribe "${textoRequerido}" para confirmar`}
            placeholder={textoRequerido}
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.target.value)}
            fullWidth
            autoFocus
            slotProps={{ htmlInput: { 'aria-label': `Escribe ${textoRequerido} para confirmar` } }}
          />
          <TextField
            label="Contraseña"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            slotProps={{ htmlInput: { 'aria-label': 'Contraseña de administrador' } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancelar} disabled={cargando}>Cancelar</Button>
        <Button
          variant="contained"
          color="error"
          disabled={!habilitado}
          onClick={() => onConfirmar(confirmacion, password)}
        >
          {cargando ? 'Procesando…' : textoConfirmar}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default ConfirmarDialogoTexto
