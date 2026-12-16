import { useRef, useState } from 'react'
import { Box, Stack, IconButton } from '@mui/material'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ImagenProducto from '../../shared/ui/ImagenProducto'
import { urlImagen } from '../../services/apiClient'
import { alfa } from '../../theme/tokens'

// Galería con miniaturas, flechas y deslizamiento táctil
export default function GaleriaProducto({ imagenes, nombre }) {
  const [indice, setIndice] = useState(0)
  const inicioX = useRef(null)
  const total = imagenes.length
  const ir = (i) => setIndice(((i % total) + total) % total)
  const actual = imagenes[indice]

  return (
    <Box>
      <Box
        sx={{ position: 'relative', borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: 'divider', touchAction: 'pan-y' }}
        onTouchStart={(e) => { inicioX.current = e.touches[0].clientX }}
        onTouchEnd={(e) => {
          if (inicioX.current == null || total < 2) return
          const dx = e.changedTouches[0].clientX - inicioX.current
          if (Math.abs(dx) > 40) ir(indice + (dx < 0 ? 1 : -1))
          inicioX.current = null
        }}
      >
        <ImagenProducto imagen={actual} alt={nombre} proporcion="1 / 1" ajuste="contain" prioridad sx={{ bgcolor: 'common.white' }} />
        {total > 1 && (
          <>
            <IconButton aria-label="Imagen anterior" onClick={() => ir(indice - 1)} sx={{ position: 'absolute', left: 8, top: '50%', mt: -3, width: 48, height: 48, bgcolor: alfa.blanco90, '&:hover': { bgcolor: 'common.white' } }}><ChevronLeftIcon /></IconButton>
            <IconButton aria-label="Imagen siguiente" onClick={() => ir(indice + 1)} sx={{ position: 'absolute', right: 8, top: '50%', mt: -3, width: 48, height: 48, bgcolor: alfa.blanco90, '&:hover': { bgcolor: 'common.white' } }}><ChevronRightIcon /></IconButton>
          </>
        )}
      </Box>
      {total > 1 && (
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, overflowX: 'auto', pb: 0.5 }}>
          {imagenes.map((img, i) => (
            <Box
              key={img.ruta} component="button" type="button" onClick={() => setIndice(i)} aria-label={`Ver imagen ${i + 1} de ${total}`} aria-current={i === indice}
              sx={{ p: 0, flexShrink: 0, width: 72, height: 72, borderRadius: 1, overflow: 'hidden', cursor: 'pointer', bgcolor: 'common.white', border: 2, borderColor: i === indice ? 'primary.main' : 'divider' }}
            >
              <Box component="img" src={urlImagen(img.ruta)} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  )
}
