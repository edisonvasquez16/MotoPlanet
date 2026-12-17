import { useState } from 'react'
import { Box, TextField, MenuItem, Stack } from '@mui/material'
import useDatos from '../../shared/useDatos'
import { obtenerMarcas, obtenerMotosModelos, obtenerCascosModelos } from '../../services/publico'

// Filtro "Compatible con mi moto/casco" (Fase 2, §5 del plan). Solo debe montarse en categorías
// `accesorios`/`protecciones` (lo decide el padre, PanelFiltros). Selects dependientes marca -> modelo.
export default function FiltroCompatibilidad({ filtros, cambiar }) {
  const [marcaMoto, setMarcaMoto] = useState('')
  const [marcaCasco, setMarcaCasco] = useState('')
  const { datos: datosMarcas } = useDatos((s) => obtenerMarcas(s), [])
  const marcas = datosMarcas?.datos ?? []
  const marcasMoto = marcas.filter((m) => (m.tipos ?? '').split(',').map((t) => t.trim()).includes('moto'))
  const marcasCasco = marcas.filter((m) => (m.tipos ?? '').split(',').map((t) => t.trim()).includes('casco'))

  const { datos: datosModelosMoto } = useDatos((s) => (marcaMoto ? obtenerMotosModelos({ marca: marcaMoto }, s) : Promise.resolve({ datos: [] })), [marcaMoto])
  const { datos: datosModelosCasco } = useDatos((s) => (marcaCasco ? obtenerCascosModelos({ marca: marcaCasco }, s) : Promise.resolve({ datos: [] })), [marcaCasco])
  const modelosMoto = datosModelosMoto?.datos ?? []
  const modelosCasco = datosModelosCasco?.datos ?? []

  return (
    <Box sx={{ mb: 2.5 }}>
      <Stack spacing={1.5}>
        <Stack spacing={1}>
          <TextField select size="small" label="Marca de moto" value={marcaMoto} onChange={(e) => { setMarcaMoto(e.target.value); cambiar({ modeloMoto: '' }) }}>
            <MenuItem value="">Ninguna</MenuItem>
            {marcasMoto.map((m) => <MenuItem key={m.slug} value={m.slug}>{m.nombre}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Modelo de moto" value={filtros.modeloMoto} disabled={!marcaMoto}
            onChange={(e) => cambiar({ modeloMoto: e.target.value })}>
            <MenuItem value="">Ninguno</MenuItem>
            {modelosMoto.map((m) => <MenuItem key={m.slug} value={m.slug}>{m.nombre}</MenuItem>)}
          </TextField>
        </Stack>
        <Stack spacing={1}>
          <TextField select size="small" label="Marca de casco" value={marcaCasco} onChange={(e) => { setMarcaCasco(e.target.value); cambiar({ modeloCasco: '' }) }}>
            <MenuItem value="">Ninguna</MenuItem>
            {marcasCasco.map((m) => <MenuItem key={m.slug} value={m.slug}>{m.nombre}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Modelo de casco" value={filtros.modeloCasco} disabled={!marcaCasco}
            onChange={(e) => cambiar({ modeloCasco: e.target.value })}>
            <MenuItem value="">Ninguno</MenuItem>
            {modelosCasco.map((m) => <MenuItem key={m.slug} value={m.slug}>{m.nombre}</MenuItem>)}
          </TextField>
        </Stack>
      </Stack>
    </Box>
  )
}
