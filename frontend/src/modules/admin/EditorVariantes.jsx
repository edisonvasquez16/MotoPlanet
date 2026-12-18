import { Box, Stack, TextField, IconButton, Button, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import AddIcon from '@mui/icons-material/Add'

// Tallas del producto: precio vacío hereda el del producto. La disponibilidad ya no se edita aquí:
// se deriva del inventario real por sede (módulo Inventario), no es una marca manual del admin.
export default function EditorVariantes({ variantes = [], soloLectura = false, onCambiar }) {
  const actualizar = (i, cambio) => onCambiar(variantes.map((v, j) => (j === i ? { ...v, ...cambio } : v)))
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2">Tallas (opcional)</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Sin tallas, el producto se agrega a la consulta directamente. Cualquier formato: S, M, 40, 58…
        La disponibilidad se calcula automáticamente según las existencias registradas en Inventario.
      </Typography>
      {variantes.map((v, i) => (
        <Stack key={i} direction="row" spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
          <TextField label="Talla" size="small" value={v.talla ?? ''} onChange={(e) => actualizar(i, { talla: e.target.value })} sx={{ width: 90 }} slotProps={{ htmlInput: { maxLength: 10 } }} required disabled={soloLectura} />
          <TextField label="Costo" size="small" type="number" value={v.precioCosto ?? ''} onChange={(e) => actualizar(i, { precioCosto: e.target.value === '' ? null : Number(e.target.value) })} sx={{ flex: 1 }} placeholder="Igual al producto" disabled={soloLectura} />
          <TextField label="Venta" size="small" type="number" value={v.precioVenta ?? ''} onChange={(e) => actualizar(i, { precioVenta: e.target.value === '' ? null : Number(e.target.value) })} sx={{ flex: 1 }} placeholder="Igual al producto" disabled={soloLectura} />
          {!soloLectura && <IconButton aria-label={`Quitar talla ${v.talla ?? ''}`} onClick={() => onCambiar(variantes.filter((_, j) => j !== i))}><DeleteIcon /></IconButton>}
        </Stack>
      ))}
      {!soloLectura && (
        <Button size="small" startIcon={<AddIcon />} onClick={() => onCambiar([...variantes, { talla: '', precioCosto: null, precioVenta: null }])} disabled={variantes.length >= 20}>
          Agregar talla
        </Button>
      )}
    </Box>
  )
}
