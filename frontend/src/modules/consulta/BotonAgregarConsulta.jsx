import { useState } from 'react'
import { IconButton, Tooltip, Button } from '@mui/material'
import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCartOutlined'
import { useConsulta } from './useConsulta'
import DialogoTalla from './DialogoTalla'
import { colorPorDefecto, variantesDeColor } from '../../shared/producto'

// Agrega a la lista de consulta. Si el producto requiere talla y no viene `variante`, abre el selector.
// `color`: color activo (de PaginaProducto); si no se indica, usa el color por defecto del producto.
export default function BotonAgregarConsulta({ producto, color, variante, compacto = false, sx, ...props }) {
  const { agregar } = useConsulta()
  const [dialogo, setDialogo] = useState(false)
  const colorActivo = color ?? colorPorDefecto(producto)
  const requiere = producto.requiereTalla ?? variantesDeColor(producto, colorActivo).length > 0
  const etiqueta = `Agregar: ${producto.nombre}`

  const alPulsar = () => {
    if (requiere && !variante) setDialogo(true)
    else agregar(producto, colorActivo, requiere ? variante : null)
  }

  return (
    <>
      {compacto ? (
        <Tooltip title="Agregar">
          <IconButton aria-label={etiqueta} onClick={alPulsar} sx={{ width: 48, height: 48, border: 1, borderColor: 'divider', ...sx }} {...props}>
            <AddShoppingCartIcon />
          </IconButton>
        </Tooltip>
      ) : (
        <Button variant="outlined" color="primary" startIcon={<AddShoppingCartIcon />} onClick={alPulsar} aria-label={etiqueta} sx={sx} {...props}>
          Agregar
        </Button>
      )}
      {requiere && dialogo && (
        <DialogoTalla
          producto={producto} color={colorActivo} abierto={dialogo} onCerrar={() => setDialogo(false)}
          onConfirmar={(v) => { agregar(producto, colorActivo, v); setDialogo(false) }}
        />
      )}
    </>
  )
}
