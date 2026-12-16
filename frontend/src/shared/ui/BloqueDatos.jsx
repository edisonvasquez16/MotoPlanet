import { Box } from '@mui/material'
import { ErrorCarga } from '../Estados'
import SeccionTitulo from './SeccionTitulo'
import { EsqueletoBloque } from './Esqueletos'

// Bloque de página con título; si no hay datos (y no hay error) se oculta limpiamente
export default function BloqueDatos({ titulo, subtitulo, enlace, textoEnlace, id, cargando, error, vacio, onReintentar, esqueleto, sx, children }) {
  if (!cargando && !error && vacio) return null
  return (
    <Box component="section" aria-labelledby={id} sx={{ py: { xs: 4, md: 6 }, ...sx }}>
      <SeccionTitulo id={id} titulo={titulo} subtitulo={subtitulo} enlace={enlace} textoEnlace={textoEnlace} />
      {cargando ? (esqueleto ?? <EsqueletoBloque />) : error ? <ErrorCarga error={error} onReintentar={onReintentar} /> : children}
    </Box>
  )
}
