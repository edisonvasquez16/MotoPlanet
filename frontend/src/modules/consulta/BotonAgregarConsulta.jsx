import { useState } from 'react'
import { IconButton, Tooltip, Button } from '@mui/material'
import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCartOutlined'
import { useConsulta } from './useConsulta'
import DialogoTalla from './DialogoTalla'
import { colorPorDefecto, variantesDeColor } from '../../shared/producto'

// Agrega a la lista de consulta. Si el producto tiene más de un color y/o requiere talla y no vienen
// ya indicados (`color`/`variante`), abre el diálogo para que el usuario los elija antes de agregar.
// `color`: color activo (de PaginaProducto); si no se indica, se pregunta (si hay 2+) o se usa el color por defecto.
export default function BotonAgregarConsulta({ producto, color, variante, compacto = false, sx, ...props }) {
  const { agregar } = useConsulta()
  const [dialogo, setDialogo] = useState(false)
  const multiColor = !color && producto.tieneColores && (producto.colores?.length ?? 0) > 1
  const colorActivo = color ?? colorPorDefecto(producto)
  const requiere = producto.requiereTalla ?? variantesDeColor(producto, colorActivo).length > 0
  const etiqueta = `Agregar: ${producto.nombre}`

  const alPulsar = () => {
    if (multiColor || (requiere && !variante)) setDialogo(true)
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
      {(multiColor || requiere) && dialogo && (
        <DialogoTalla
          producto={producto} color={multiColor ? null : colorActivo} colores={multiColor ? producto.colores : undefined}
          abierto={dialogo} onCerrar={() => setDialogo(false)}
          onConfirmar={(c, v) => { agregar(producto, c, v); setDialogo(false) }}
        />
      )}
    </>
  )
}
