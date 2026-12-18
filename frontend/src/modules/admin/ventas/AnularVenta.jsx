import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Alert } from '@mui/material'
import { useState } from 'react'

// Diálogo de confirmación para anular una venta (solo administrador). Exige un motivo
// obligatorio de al menos 10 caracteres, como lo valida también el backend.
export default function AnularVenta({ abierto, onCerrar, onConfirmar }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const confirmar = async () => {
    if (motivo.trim().length < 10) { setError('El motivo debe tener al menos 10 caracteres'); return }
    setError('')
    setGuardando(true)
    try {
      await onConfirmar(motivo.trim())
      setMotivo('')
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="sm">
      <DialogTitle>Anular venta</DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Esta acción revierte el inventario descontado por la venta y marca la venta como ANULADA. No se puede deshacer.
        </Alert>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField
          label="Motivo de la anulación" fullWidth required multiline minRows={2} value={motivo}
          onChange={(e) => setMotivo(e.target.value)} helperText="Mínimo 10 caracteres"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cancelar</Button>
        <Button variant="contained" color="error" disabled={guardando} onClick={confirmar}>
          {guardando ? 'Anulando…' : 'Anular venta'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
