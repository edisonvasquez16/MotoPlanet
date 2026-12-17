import { useState } from 'react'
import {
  Box, Typography, FormGroup, FormControlLabel, Checkbox, Chip, Stack, Slider, TextField, InputAdornment, Button,
  RadioGroup, Radio, Divider,
} from '@mui/material'
import { formatearPrecio } from '../../shared/formato'
import FiltroCompatibilidad from './FiltroCompatibilidad'

const Grupo = ({ titulo, children }) => (
  <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, mb: 2.5, minWidth: 0 }}>
    <Typography component="legend" variant="subtitle1" sx={{ fontWeight: 700, mb: 1, p: 0 }}>{titulo}</Typography>
    {children}
  </Box>
)

const alternar = (lista, valor) => (lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor])

// Rango de precio con estado local; se aplica al soltar el slider o al salir del campo / Enter
function RangoPrecio({ rango, minimo, maximo, alAplicar }) {
  const tope = rango ? [rango.min, rango.max] : null
  const [valor, setValor] = useState([minimo ?? tope?.[0] ?? 0, maximo ?? tope?.[1] ?? 0])
  const confirmar = (v) => {
    const [a, b] = v
    alAplicar({
      precioMin: tope && a <= tope[0] ? null : (a || null),
      precioMax: tope && b >= tope[1] ? null : (b || null),
    })
  }
  const campo = (indice, etiqueta) => (
    <TextField
      label={etiqueta} size="small" type="number" value={valor[indice] || ''}
      onChange={(e) => setValor((v) => (indice === 0 ? [Number(e.target.value), v[1]] : [v[0], Number(e.target.value)]))}
      onBlur={() => confirmar(valor)} onKeyDown={(e) => { if (e.key === 'Enter') confirmar(valor) }}
      slotProps={{ input: { startAdornment: <InputAdornment position="start">$</InputAdornment> }, htmlInput: { min: 0, step: 1000, inputMode: 'numeric' } }}
    />
  )
  return (
    <>
      {tope && tope[1] > tope[0] && (
        <Box sx={{ px: 1.5 }}>
          <Slider
            value={[Math.max(valor[0], tope[0]), Math.min(valor[1] || tope[1], tope[1])]} min={tope[0]} max={tope[1]} step={1000}
            onChange={(_, v) => setValor(v)} onChangeCommitted={(_, v) => confirmar(v)}
            valueLabelDisplay="auto" valueLabelFormat={formatearPrecio} getAriaLabel={(i) => (i === 0 ? 'Precio mínimo' : 'Precio máximo')}
          />
        </Box>
      )}
      <Stack direction="row" spacing={1} sx={{ mt: 1 }}>{campo(0, 'Mínimo (COP)')}{campo(1, 'Máximo (COP)')}</Stack>
    </>
  )
}

// Contenido de filtros: se usa en sidebar (≥md) y dentro del Drawer (móvil)
export default function PanelFiltros({ filtros, facetas, cambiar, limpiar, hayFiltros, total, alCerrar, mostrarCompatibilidad }) {
  const marcas = facetas?.marcas ?? []
  const tallas = facetas?.tallas ?? []
  const disp = facetas?.disponibilidad
  const claveRango = `${filtros.precioMin}-${filtros.precioMax}-${facetas?.precio?.min}-${facetas?.precio?.max}`
  return (
    <Box>
      {mostrarCompatibilidad && (
        <Grupo titulo="Compatibilidad">
          <FiltroCompatibilidad filtros={filtros} cambiar={cambiar} />
        </Grupo>
      )}
      {marcas.length > 0 && (
        <Grupo titulo="Marca">
          <FormGroup sx={{ maxHeight: 240, overflowY: 'auto', flexWrap: 'nowrap' }}>
            {marcas.map((m) => (
              <FormControlLabel
                key={m.slug} sx={{ mr: 0 }}
                control={<Checkbox checked={filtros.marca.includes(m.slug)} onChange={() => cambiar({ marca: alternar(filtros.marca, m.slug) })} />}
                label={<Typography variant="body1">{m.nombre} <Typography component="span" variant="body2" color="text.secondary">({m.total})</Typography></Typography>}
              />
            ))}
          </FormGroup>
        </Grupo>
      )}
      {tallas.length > 0 && (
        <Grupo titulo="Talla">
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
            {tallas.map((t) => {
              const activa = filtros.talla.includes(t.talla)
              return (
                <Chip
                  key={t.talla} label={`${t.talla} (${t.total})`} clickable onClick={() => cambiar({ talla: alternar(filtros.talla, t.talla) })}
                  color={activa ? 'primary' : 'default'} variant={activa ? 'filled' : 'outlined'} aria-pressed={activa} sx={{ minHeight: 36 }}
                />
              )
            })}
          </Stack>
        </Grupo>
      )}
      <Grupo titulo="Disponibilidad">
        <RadioGroup value={filtros.disponible} onChange={(e) => cambiar({ disponible: e.target.value })} aria-label="Disponibilidad">
          <FormControlLabel value="" control={<Radio />} label="Todos" />
          <FormControlLabel value="true" control={<Radio />} label={`Disponibles${disp ? ` (${disp.disponibles})` : ''}`} />
          <FormControlLabel value="false" control={<Radio />} label={`Agotados${disp ? ` (${disp.agotados})` : ''}`} />
        </RadioGroup>
      </Grupo>
      <Grupo titulo="Precio">
        <RangoPrecio key={claveRango} rango={facetas?.precio} minimo={filtros.precioMin} maximo={filtros.precioMax} alAplicar={cambiar} />
      </Grupo>
      {alCerrar && (
        <>
          <Divider sx={{ my: 2 }} />
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" color="primary" onClick={limpiar} disabled={!hayFiltros} sx={{ flex: 1 }}>Limpiar</Button>
            <Button variant="contained" onClick={alCerrar} sx={{ flex: 2 }}>
              Ver {total != null ? `${total} ` : ''}resultado{total === 1 ? '' : 's'}
            </Button>
          </Stack>
        </>
      )}
    </Box>
  )
}
