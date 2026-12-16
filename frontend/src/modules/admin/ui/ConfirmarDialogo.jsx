import { Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button } from '@mui/material'

export default function ConfirmarDialogo({ abierto, titulo = 'Confirmar', mensaje, textoConfirmar = 'Confirmar', destructivo = false, onConfirmar, onCancelar }) {
  return (
    <Dialog open={abierto} onClose={onCancelar} aria-labelledby="titulo-confirmar" aria-describedby="mensaje-confirmar">
      <DialogTitle id="titulo-confirmar">{titulo}</DialogTitle>
      <DialogContent><DialogContentText id="mensaje-confirmar">{mensaje}</DialogContentText></DialogContent>
      <DialogActions>
        <Button onClick={onCancelar} autoFocus>Cancelar</Button>
        <Button variant="contained" color={destructivo ? 'error' : 'primary'} onClick={onConfirmar}>{textoConfirmar}</Button>
      </DialogActions>
    </Dialog>
  )
}
