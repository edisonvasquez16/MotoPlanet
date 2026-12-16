import { Box, Stack, TextField, MenuItem, IconButton, Button, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import AddIcon from '@mui/icons-material/Add'

const DISPONIBILIDAD = [{ valor: '', texto: 'Igual al producto' }, { valor: 1, texto: 'Disponible' }, { valor: 0, texto: 'Agotada' }]

// Tallas del producto: precio y disponibilidad vacíos heredan los del producto
export default function EditorVariantes({ variantes = [], onCambiar }) {
  const actualizar = (i, cambio) => onCambiar(variantes.map((v, j) => (j === i ? { ...v, ...cambio } : v)))
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2">Tallas (opcional)</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Sin tallas, el producto se agrega a la consulta directamente. Cualquier formato: S, M, 40, 58…
      </Typography>
      {variantes.map((v, i) => (
        <Stack key={i} direction="row" spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
          <TextField label="Talla" size="small" value={v.talla ?? ''} onChange={(e) => actualizar(i, { talla: e.target.value })} sx={{ width: 90 }} slotProps={{ htmlInput: { maxLength: 10 } }} required />
          <TextField label="Precio (COP)" size="small" type="number" value={v.precio ?? ''} onChange={(e) => actualizar(i, { precio: e.target.value === '' ? null : Number(e.target.value) })} sx={{ flex: 1 }} placeholder="Igual al producto" />
          <TextField select label="Estado" size="small" value={v.disponible ?? ''} onChange={(e) => actualizar(i, { disponible: e.target.value === '' ? null : e.target.value })} sx={{ width: 160 }}>
            {DISPONIBILIDAD.map((d) => <MenuItem key={d.texto} value={d.valor}>{d.texto}</MenuItem>)}
          </TextField>
          <IconButton aria-label={`Quitar talla ${v.talla ?? ''}`} onClick={() => onCambiar(variantes.filter((_, j) => j !== i))}><DeleteIcon /></IconButton>
        </Stack>
      ))}
      <Button size="small" startIcon={<AddIcon />} onClick={() => onCambiar([...variantes, { talla: '', precio: null, disponible: null }])} disabled={variantes.length >= 20}>
        Agregar talla
      </Button>
    </Box>
  )
}
