import { Box } from '@mui/material'
import ImageNotSupportedIcon from '@mui/icons-material/ImageNotSupported'
import { urlImagen } from '../../services/apiClient'

// Imagen con proporción fija, carga diferida y marcador cuando no hay imagen
export default function ImagenProducto({ imagen, alt, proporcion = '4 / 5', ajuste = 'cover', prioridad = false, children, sx }) {
  return (
    <Box sx={{ position: 'relative', width: '100%', aspectRatio: proporcion, bgcolor: 'surfaceVariant.main', overflow: 'hidden', ...sx }}>
      {imagen ? (
        <Box
          component="img" src={urlImagen(imagen.ruta)} alt={imagen.textoAlt || alt}
          loading={prioridad ? 'eager' : 'lazy'} decoding="async"
          sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: ajuste }}
        />
      ) : (
        <Box role="img" aria-label="Sin imagen disponible" sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <ImageNotSupportedIcon sx={{ color: 'text.disabled', fontSize: 40 }} />
        </Box>
      )}
      {children}
    </Box>
  )
}
