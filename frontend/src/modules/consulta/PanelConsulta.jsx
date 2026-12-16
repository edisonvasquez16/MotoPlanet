import { Link } from 'react-router-dom'
import { Drawer, Box, Typography, IconButton, Button, Divider, useMediaQuery } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import { useConsulta } from './useConsulta'
import ResumenConsulta from './ResumenConsulta'

// Panel lateral (desde abajo en móvil) para revisar la consulta sin salir del catálogo
export default function PanelConsulta() {
  const { panelAbierto, cerrarPanel } = useConsulta()
  const movil = useMediaQuery((t) => t.breakpoints.down('sm'))
  return (
    <Drawer
      anchor={movil ? 'bottom' : 'right'} open={panelAbierto} onClose={cerrarPanel}
      slotProps={{ paper: { id: 'panel-consulta', 'aria-labelledby': 'titulo-panel-consulta', sx: { width: movil ? '100%' : 420, maxHeight: movil ? '92vh' : '100%', borderRadius: movil ? '16px 16px 0 0' : 0 } } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, pl: 2 }}>
        <Typography variant="h6" component="h2" id="titulo-panel-consulta">Carrito</Typography>
        <Box>
          <Button component={Link} to="/consulta" onClick={cerrarPanel} size="small">Página completa</Button>
          <IconButton aria-label="Cerrar" onClick={cerrarPanel} sx={{ width: 48, height: 48 }}><CloseIcon /></IconButton>
        </Box>
      </Box>
      <Divider />
      <Box sx={{ px: 2, pb: 2, overflowY: 'auto' }}>
        <ResumenConsulta alNavegar={cerrarPanel} />
      </Box>
    </Drawer>
  )
}
