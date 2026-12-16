import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Box, Button, Paper, MenuList, MenuItem } from '@mui/material'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'

// Desplegable de escritorio: abre con cursor o foco de teclado; Escape lo cierra
export default function SubmenuCategoria({ seccion, estiloEnlace }) {
  const [abierto, setAbierto] = useState(false)
  const id = `submenu-${seccion.slug}`
  return (
    <Box
      sx={{ position: 'relative', display: 'flex' }}
      onMouseEnter={() => setAbierto(true)} onMouseLeave={() => setAbierto(false)}
      onFocus={() => setAbierto(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false) }}
      onKeyDown={(e) => { if (e.key === 'Escape') setAbierto(false) }}
    >
      <Button
        component={NavLink} to={`/${seccion.slug}`} sx={estiloEnlace}
        aria-haspopup="true" aria-expanded={abierto} aria-controls={id} endIcon={<KeyboardArrowDownIcon />}
        onClick={() => setAbierto(false)}
      >
        {seccion.nombre}
      </Button>
      {abierto && (
        <Paper id={id} elevation={4} sx={{ position: 'absolute', top: '100%', left: 0, zIndex: 'modal', minWidth: 220, maxHeight: 360, overflowY: 'auto', py: 0.5 }}>
          <MenuList disablePadding>
          {seccion.subcategorias.map((s) => (
            <MenuItem key={s.slug} component={NavLink} to={`/${seccion.slug}/${s.slug}`} onClick={() => setAbierto(false)} sx={{ minHeight: 48 }}>
              {s.nombre}
            </MenuItem>
          ))}
          </MenuList>
        </Paper>
      )}
    </Box>
  )
}
