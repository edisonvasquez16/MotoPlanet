import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography } from '@mui/material'
import SelectorTallas from '../catalogo/SelectorTallas'
import { formatearPrecio } from '../../shared/formato'

// Selector rápido de talla antes de agregar a la consulta (no permite confirmar sin talla)
export default function DialogoTalla({ producto, abierto, onCerrar, onConfirmar, textoConfirmar = 'Agregar', inicial = null }) {
  const [variante, setVariante] = useState(inicial)
  const precio = variante ? (variante.precioConDescuento ?? variante.precio) : null
  return (
    <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="xs" aria-labelledby="titulo-dialogo-talla">
      <DialogTitle id="titulo-dialogo-talla">Elige tu talla</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2, fontWeight: 600 }} id="etiqueta-dialogo-tallas">{producto.nombre}</Typography>
        <SelectorTallas variantes={producto.variantes ?? []} seleccion={variante} onCambiar={setVariante} etiquetaId="etiqueta-dialogo-tallas" permitirQuitar={false} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }} aria-live="polite">
          {variante
            ? `Talla ${variante.talla}${precio != null ? ` · ${formatearPrecio(precio)}` : ''}${variante.disponible === false ? ' · Agotada, la confirmamos por WhatsApp' : ''}`
            : 'Selecciona una talla para continuar.'}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cancelar</Button>
        <Button variant="contained" disabled={!variante} onClick={() => onConfirmar(variante)}>{textoConfirmar}</Button>
      </DialogActions>
    </Dialog>
  )
}
