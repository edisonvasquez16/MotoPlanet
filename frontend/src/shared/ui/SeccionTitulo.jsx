import { Link } from 'react-router-dom'
import { Box, Typography, Button } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'

// Título de bloque con acento rojo y enlace opcional "Ver todo"
export default function SeccionTitulo({ titulo, subtitulo, enlace, textoEnlace = 'Ver todo', id, component = 'h2' }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, mb: 3 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography id={id} variant="h2" component={component} sx={{ position: 'relative', pl: 2, '&::before': { content: '""', position: 'absolute', left: 0, top: '0.15em', bottom: '0.15em', width: 5, borderRadius: 1, bgcolor: 'primary.main' } }}>
          {titulo}
        </Typography>
        {subtitulo && <Typography color="text.secondary" sx={{ pl: 2, mt: 0.5 }}>{subtitulo}</Typography>}
      </Box>
      {enlace && (
        <Button component={Link} to={enlace} endIcon={<ArrowForwardIcon />} sx={{ flexShrink: 0 }}>{textoEnlace}</Button>
      )}
    </Box>
  )
}
