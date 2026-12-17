import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Typography, Alert, CircularProgress } from '@mui/material'
import { crearContacto } from '../../services/publico'

// Captura mínima (nombre + celular) exigida por el plan antes de abrir cualquier enlace de WhatsApp.
// Se solicita en cada consulta (no se reutilizan datos de consultas anteriores).
// Solo si `POST /api/contactos` responde con éxito se invoca `alConfirmar(nombre)` (quien abre wa.me).
export default function FormularioContacto({ abierto, onCerrar, onConfirmar, origen, productos }) {
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const errorNombre = nombre.trim().length > 0 && (nombre.trim().length < 2 || nombre.trim().length > 100)
  const digitos = telefono.replace(/\D/g, '')
  const errorTelefono = digitos.length > 0 && (digitos.length < 7 || digitos.length > 13)
  const valido = nombre.trim().length >= 2 && nombre.trim().length <= 100 && digitos.length >= 7 && digitos.length <= 13

  const enviar = async (e) => {
    e.preventDefault()
    if (!valido) return
    setEnviando(true)
    setError('')
    try {
      await crearContacto({ nombre: nombre.trim(), telefono: digitos, origen, productos })
      onConfirmar(nombre.trim())
    } catch (err) {
      setError(err.message || 'No se pudo registrar el contacto.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={abierto} onClose={enviando ? undefined : onCerrar} fullWidth maxWidth="xs" component="form" onSubmit={enviar}>
      <DialogTitle>Antes de continuar</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Déjanos tus datos para abrir el chat de WhatsApp. No es una compra, solo nos ayuda a atenderte mejor.
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField
          label="Nombre" fullWidth margin="dense" value={nombre} onChange={(e) => setNombre(e.target.value)}
          error={errorNombre} helperText={errorNombre ? 'Entre 2 y 100 caracteres' : ' '}
          slotProps={{ htmlInput: { maxLength: 100 } }} autoFocus required
        />
        <TextField
          label="Celular" fullWidth margin="dense" value={telefono}
          onChange={(e) => setTelefono(e.target.value.replace(/[^\d\s()-]/g, ''))}
          error={errorTelefono} helperText={errorTelefono ? 'Debe tener entre 7 y 13 dígitos' : ''}
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 20 } }} required
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar} disabled={enviando}>Cancelar</Button>
        <Button type="submit" variant="contained" color="whatsapp" disabled={!valido || enviando}>
          {enviando ? <CircularProgress size={20} /> : 'Continuar'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
