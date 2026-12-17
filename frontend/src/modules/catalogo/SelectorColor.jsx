import { Stack, Chip, Box, Tooltip } from '@mui/material'

// Swatches de color: con `hexReferencia` se muestra el color; sin ella, un chip con el nombre.
// Solo debe usarse cuando `producto.tieneColores === true`.
export default function SelectorColor({ colores, seleccion, onCambiar, etiquetaId, compacto = false }) {
  const tamano = compacto ? 28 : 36
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }} role="group" aria-labelledby={etiquetaId}>
      {colores.map((c) => {
        const activa = seleccion?.id === c.id
        if (c.hexReferencia) {
          return (
            <Tooltip key={c.id} title={c.nombre}>
              <Box
                component="button" type="button" onClick={() => onCambiar(c)}
                aria-label={`Color ${c.nombre}`} aria-pressed={activa}
                sx={{
                  width: tamano, height: tamano, borderRadius: '50%', p: 0, cursor: 'pointer',
                  bgcolor: c.hexReferencia, border: 2, borderColor: activa ? 'primary.main' : 'divider',
                  outlineOffset: 2, boxShadow: activa ? 2 : 0,
                }}
              />
            </Tooltip>
          )
        }
        return (
          <Chip
            key={c.id} label={c.nombre} clickable aria-pressed={activa}
            onClick={() => onCambiar(c)}
            color={activa ? 'primary' : 'default'} variant={activa ? 'filled' : 'outlined'}
            sx={{ minHeight: compacto ? 28 : 36 }}
          />
        )
      })}
    </Stack>
  )
}
