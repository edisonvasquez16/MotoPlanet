import { createElement, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { ListItemButton, ListItemIcon, ListItemText, IconButton, Collapse, List, Box } from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import { ICONOS_SECCION, ICONO_POR_DEFECTO } from './iconosSecciones'

const estiloActivo = { '&.active': { bgcolor: 'action.selected', borderLeft: '4px solid', borderColor: 'primary.main' } }

// Ítem del Drawer móvil; si tiene subcategorías, el chevron las despliega
export default function ItemDrawerCategoria({ seccion, alNavegar }) {
  const [abierto, setAbierto] = useState(false)
  const subs = seccion.subcategorias ?? []
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <ListItemButton component={NavLink} to={`/${seccion.slug}`} end={subs.length > 0} onClick={alNavegar} sx={{ minHeight: 48, flexGrow: 1, ...estiloActivo }}>
          <ListItemIcon sx={{ minWidth: 40 }}>{createElement(ICONOS_SECCION[seccion.slug] ?? ICONO_POR_DEFECTO)}</ListItemIcon>
          <ListItemText primary={seccion.nombre} />
        </ListItemButton>
        {subs.length > 0 && (
          <IconButton
            aria-label={`${abierto ? 'Ocultar' : 'Mostrar'} subcategorías de ${seccion.nombre}`} aria-expanded={abierto}
            onClick={() => setAbierto((a) => !a)} sx={{ width: 48, height: 48 }}
          >
            {abierto ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          </IconButton>
        )}
      </Box>
      {subs.length > 0 && (
        <Collapse in={abierto} unmountOnExit>
          <List component="div" disablePadding>
            {subs.map((s) => (
              <ListItemButton key={s.slug} component={NavLink} to={`/${seccion.slug}/${s.slug}`} onClick={alNavegar} sx={{ minHeight: 48, pl: 9, ...estiloActivo }}>
                <ListItemText primary={s.nombre} />
              </ListItemButton>
            ))}
          </List>
        </Collapse>
      )}
    </>
  )
}
