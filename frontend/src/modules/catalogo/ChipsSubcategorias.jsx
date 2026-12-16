import { Link } from 'react-router-dom'
import { Stack, Chip } from '@mui/material'

// Acceso rápido a las subcategorías activas de la categoría actual
export default function ChipsSubcategorias({ seccion, activa }) {
  const subs = seccion?.subcategorias ?? []
  if (!subs.length) return null
  return (
    <Stack component="nav" aria-label={`Subcategorías de ${seccion.nombre}`} direction="row" sx={{ gap: 1, flexWrap: 'wrap', mb: 2 }}>
      <Chip component={Link} to={`/${seccion.slug}`} clickable label="Todas" color={activa ? 'default' : 'primary'} sx={{ minHeight: 40 }} />
      {subs.map((s) => (
        <Chip
          key={s.slug} component={Link} to={`/${seccion.slug}/${s.slug}`} clickable label={s.nombre}
          color={activa === s.slug ? 'primary' : 'default'} sx={{ minHeight: 40 }}
        />
      ))}
    </Stack>
  )
}
