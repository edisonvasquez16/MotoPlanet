import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography } from '@mui/material'
import SelectorColor from '../catalogo/SelectorColor'
import SelectorTallas from '../catalogo/SelectorTallas'
import { formatearPrecio } from '../../shared/formato'
import { variantesDeColor } from '../../shared/producto'

// Diálogo rápido para elegir color y/o talla antes de agregar a la consulta o de consultar por WhatsApp
// desde la tarjeta de catálogo (no permite confirmar si falta una elección requerida).
// `color`: color ya fijo a mostrar (producto con un solo color o color ya elegido en la página de detalle).
// `colores`: lista de colores entre los que elegir (solo se debe pasar cuando el producto tiene más de uno).
// Si se indica `colores`, el usuario elige color primero y las tallas se recalculan según el color elegido.
export default function DialogoTalla({ producto, color, colores, abierto, onCerrar, onConfirmar, textoConfirmar = 'Agregar', inicial = null }) {
  const [colorElegido, setColorElegido] = useState(color ?? null)
  const [variante, setVariante] = useState(inicial)
  const precio = variante ? (variante.precioConDescuento ?? variante.precio) : null
  const colorActivo = colores ? colorElegido : color
  const variantes = colorActivo ? variantesDeColor(producto, colorActivo) : (producto.variantes ?? [])
  const faltaColor = !!colores && !colorElegido
  const faltaTalla = variantes.length > 0 && !variante
  const titulo = colores ? (variantes.length > 0 || faltaColor ? 'Elige tu color y talla' : 'Elige tu color') : 'Elige tu talla'

  const alCambiarColor = (c) => {
    setColorElegido(c)
    setVariante(null)
  }

  return (
    <Dialog open={abierto} onClose={onCerrar} fullWidth maxWidth="xs" aria-labelledby="titulo-dialogo-talla">
      <DialogTitle id="titulo-dialogo-talla">{titulo}</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2, fontWeight: 600 }} id="etiqueta-dialogo-tallas">{producto.nombre}{!colores && color ? ` · ${color.nombre}` : ''}</Typography>
        {colores && (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Color</Typography>
            <SelectorColor colores={colores} seleccion={colorElegido} onCambiar={alCambiarColor} etiquetaId="etiqueta-dialogo-tallas" compacto />
          </>
        )}
        {(!colores || colorElegido) && variantes.length > 0 && (
          <>
            {colores && <Typography variant="body2" color="text.secondary" sx={{ mt: 2, mb: 1 }}>Talla</Typography>}
            <SelectorTallas variantes={variantes} seleccion={variante} onCambiar={setVariante} etiquetaId="etiqueta-dialogo-tallas" permitirQuitar={false} />
          </>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }} aria-live="polite">
          {faltaColor
            ? 'Selecciona un color para continuar.'
            : variante
              ? `Talla ${variante.talla}${precio != null ? ` · ${formatearPrecio(precio)}` : ''}${variante.disponible === false ? ' · Agotada, la confirmamos por WhatsApp' : ''}`
              : faltaTalla ? 'Selecciona una talla para continuar.' : ''}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cancelar</Button>
        <Button variant="contained" disabled={faltaColor || faltaTalla} onClick={() => onConfirmar(colorActivo, variante)}>{textoConfirmar}</Button>
      </DialogActions>
    </Dialog>
  )
}
