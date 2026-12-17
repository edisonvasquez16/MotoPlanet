import { Box, Stack, TextField, IconButton, Button, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import AddIcon from '@mui/icons-material/Add'

// Filas de una guía de tallas: talla/medida1/medida2/equivalencia/orden (todas libres, formato flexible).
export default function EditorFilasGuia({ filas = [], onCambiar }) {
  const actualizar = (i, cambio) => onCambiar(filas.map((f, j) => (j === i ? { ...f, ...cambio } : f)))
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2">Filas de la guía</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Ej. Talla "M", Medida 1 "91-95" (pecho), Medida 2 "75-79" (cintura), Equivalencia "EU 50".
      </Typography>
      {filas.map((f, i) => (
        <Stack key={i} direction="row" spacing={1} sx={{ mb: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField label="Talla" size="small" value={f.talla ?? ''} onChange={(e) => actualizar(i, { talla: e.target.value })} sx={{ width: 90 }} required />
          <TextField label="Medida 1" size="small" value={f.medida1 ?? ''} onChange={(e) => actualizar(i, { medida1: e.target.value })} sx={{ width: 130 }} />
          <TextField label="Medida 2" size="small" value={f.medida2 ?? ''} onChange={(e) => actualizar(i, { medida2: e.target.value })} sx={{ width: 130 }} />
          <TextField label="Equivalencia" size="small" value={f.equivalencia ?? ''} onChange={(e) => actualizar(i, { equivalencia: e.target.value })} sx={{ width: 130 }} />
          <IconButton aria-label={`Quitar fila ${i + 1}`} onClick={() => onCambiar(filas.filter((_, j) => j !== i))}><DeleteIcon /></IconButton>
        </Stack>
      ))}
      <Button size="small" startIcon={<AddIcon />} onClick={() => onCambiar([...filas, { talla: '', medida1: '', medida2: '', equivalencia: '', orden: filas.length }])} disabled={filas.length >= 30}>
        Agregar fila
      </Button>
    </Box>
  )
}
