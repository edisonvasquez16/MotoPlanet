import { IconButton, Badge, Tooltip } from '@mui/material'
import ShoppingCartIcon from '@mui/icons-material/ShoppingCartOutlined'
import { useConsulta } from './useConsulta'

export default function IndicadorConsulta() {
  const { unidades, abrirPanel, panelAbierto } = useConsulta()
  return (
    <Tooltip title="Mi consulta">
      <IconButton
        color="inherit" onClick={abrirPanel} sx={{ width: 48, height: 48 }}
        aria-label={unidades ? `Mi consulta, ${unidades} unidad${unidades > 1 ? 'es' : ''}` : 'Mi consulta, vacía'}
        aria-haspopup="dialog" aria-expanded={panelAbierto} aria-controls="panel-consulta"
      >
        <Badge badgeContent={unidades} color="accent" max={99}><ShoppingCartIcon /></Badge>
      </IconButton>
    </Tooltip>
  )
}
