import { useState } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { Paper, InputBase, IconButton } from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import { alfa } from '../../theme/tokens'

function Formulario({ inicial, alBuscar, compacto }) {
  const alto = compacto ? 36 : 44
  const [texto, setTexto] = useState(inicial)
  const navegar = useNavigate()
  const enviar = (e) => {
    e.preventDefault()
    const t = texto.trim()
    if (!t) return
    navegar(`/buscar?q=${encodeURIComponent(t)}`)
    alBuscar?.()
  }
  return (
    <Paper
      component="form" role="search" aria-label="Buscar productos" onSubmit={enviar} elevation={0}
      sx={{ display: 'flex', alignItems: 'center', width: '100%', border: '1px solid', borderColor: 'divider', pl: 2, '&:focus-within': { borderColor: 'secondary.main', boxShadow: `0 0 0 3px ${alfa.focoBusqueda}` } }}
    >
      <InputBase
        value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar cascos, guantes, botas…"
        type="search" fullWidth slotProps={{ input: { 'aria-label': 'Buscar productos', maxLength: 80 } }}
        sx={{ fontSize: '1rem', minHeight: alto }}
      />
      <IconButton type="submit" aria-label="Buscar" sx={{ width: alto, height: alto, color: 'primary.main' }}><SearchIcon /></IconButton>
    </Paper>
  )
}

// Buscador de cabecera: envía a /buscar?q=…; se reinicia al cambiar la búsqueda de la URL
export default function BuscadorCabecera({ alBuscar, compacto = false }) {
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const q = pathname === '/buscar' ? (params.get('q') ?? '') : ''
  return <Formulario key={q} inicial={q} alBuscar={alBuscar} compacto={compacto} />
}
