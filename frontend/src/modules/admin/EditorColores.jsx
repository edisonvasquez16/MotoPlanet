import { Box, Stack, TextField, MenuItem, IconButton, Button, Typography, Paper } from '@mui/material'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import AddIcon from '@mui/icons-material/Add'
import EditorVariantes from './EditorVariantes'

// Colores del producto (jerarquía Producto -> Color -> Tallas, ver plan §4/§9 punto 2).
// Cada color tiene su propio conjunto de tallas (EditorVariantes anidado).
export default function EditorColores({ colores = [], coloresDisponibles = [], soloLectura = false, onCambiar }) {
  const actualizar = (i, cambio) => onCambiar(colores.map((c, j) => (j === i ? { ...c, ...cambio } : c)))
  const agregar = () => onCambiar([...colores, { colorId: '', referencia: '', orden: colores.length, activo: 1, variantes: [] }])
  const quitar = (i) => onCambiar(colores.filter((_, j) => j !== i))

  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2">Colores</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Sin colores (o con solo "Único"), el producto no muestra selector de color en la vitrina.
      </Typography>
      {colores.map((c, i) => (
        <Paper key={i} variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
            <TextField
              select label="Color" size="small" value={c.colorId ?? ''} onChange={(e) => actualizar(i, { colorId: e.target.value })}
              sx={{ minWidth: 160 }} required disabled={soloLectura}
            >
              <MenuItem value=""><em>Selecciona…</em></MenuItem>
              {coloresDisponibles.map((co) => <MenuItem key={co.id} value={co.id}>{co.nombre}</MenuItem>)}
            </TextField>
            <TextField label="Referencia" size="small" value={c.referencia ?? ''} onChange={(e) => actualizar(i, { referencia: e.target.value })} sx={{ flex: 1 }} disabled={soloLectura} />
            {!soloLectura && <IconButton aria-label={`Quitar color ${i + 1}`} onClick={() => quitar(i)}><DeleteIcon /></IconButton>}
          </Stack>
          <EditorVariantes variantes={c.variantes ?? []} soloLectura={soloLectura} onCambiar={(variantes) => actualizar(i, { variantes })} />
        </Paper>
      ))}
      {!soloLectura && (
        <Button size="small" startIcon={<AddIcon />} onClick={agregar} disabled={colores.length >= 10}>
          Agregar color
        </Button>
      )}
    </Box>
  )
}
