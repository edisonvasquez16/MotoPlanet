import { Stack, Chip } from '@mui/material'

// Chips de talla reutilizados en el detalle y en el diálogo de la consulta.
// `variantes` = [{ id, talla, disponible }]; las agotadas se muestran pero se pueden elegir (el cierre es por WhatsApp)
export default function SelectorTallas({ variantes, seleccion, onCambiar, etiquetaId, permitirQuitar = true }) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }} role="group" aria-labelledby={etiquetaId}>
      {variantes.map((v) => {
        const activa = seleccion?.id === v.id
        const agotada = v.disponible === false
        return (
          <Chip
            key={v.id} label={v.talla} clickable aria-pressed={activa}
            aria-label={`Talla ${v.talla}${agotada ? ', agotada (consultar)' : ''}`}
            onClick={() => onCambiar(activa && permitirQuitar ? null : v)}
            color={activa ? 'primary' : 'default'} variant={activa ? 'filled' : 'outlined'}
            sx={{ minWidth: 48, minHeight: 40, ...(agotada && !activa && { color: 'text.secondary', borderStyle: 'dashed' }) }}
          />
        )
      })}
    </Stack>
  )
}
