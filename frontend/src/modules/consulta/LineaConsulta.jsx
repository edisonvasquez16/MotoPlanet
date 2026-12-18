import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, Stack, Typography, IconButton, Button, Alert } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import RemoveIcon from '@mui/icons-material/Remove'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import ImagenProducto from '../../shared/ui/ImagenProducto'
import { imagenPrincipal, normalizarNombre } from '../../shared/producto'
import { formatearPrecio } from '../../shared/formato'
import { MAX_CANTIDAD } from './consultaEstado'
import { useConsulta } from './useConsulta'
import DialogoTalla from './DialogoTalla'

export default function LineaConsulta({ linea, alNavegar }) {
  const { cambiarCantidad, cambiarVariante, eliminar } = useConsulta()
  const [dialogo, setDialogo] = useState(false)
  const p = linea.producto
  const nombre = p ? normalizarNombre(p.nombre) : linea.slug
  const tieneTallas = p ? ((linea.color?.variantes ?? p.variantes ?? []).length > 0) : false

  if (linea.estado === 'no_disponible') {
    return (
      <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => eliminar(linea.clave)}>Quitar</Button>}>
        Un producto de tu consulta ya no está disponible en el catálogo{linea.talla ? ` (talla ${linea.talla})` : ''}.
      </Alert>
    )
  }

  return (
    <Box component="li" sx={{ display: 'flex', gap: 1.5, py: 1.5, listStyle: 'none', borderBottom: 1, borderColor: 'divider' }}>
      <Box component={Link} to={`/producto/${p.slug}`} onClick={alNavegar} sx={{ width: 72, flexShrink: 0 }} aria-label={`Ver ${nombre}`}>
        <ImagenProducto imagen={imagenPrincipal(p)} alt={nombre} proporcion="1 / 1" ajuste="contain" sx={{ bgcolor: 'surfaceVariant.main', borderRadius: 1 }} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {p.marca?.nombre && <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase' }}>{p.marca.nombre}</Typography>}
        <Typography sx={{ fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{nombre}</Typography>
        <Typography variant="body2" color="text.secondary">
          {[p.referencia && `Ref. ${p.referencia}`, linea.colorNombre && `Color ${linea.colorNombre}`, linea.talla && `Talla ${linea.talla}`].filter(Boolean).join(' · ')}
          {tieneTallas && (
            <Button size="small" onClick={() => setDialogo(true)} sx={{ ml: 0.5, minHeight: 32 }} aria-label={`Cambiar talla de ${nombre}`}>
              {linea.estado === 'elegir_talla' ? 'Elegir talla' : 'Cambiar'}
            </Button>
          )}
        </Typography>
        {linea.estado === 'elegir_talla' && <Typography variant="body2" color="error">La talla elegida ya no está disponible. Elige otra.</Typography>}
        {linea.estado === 'ok' && linea.disponible === false && <Typography variant="body2" color="text.secondary">Agotado: lo confirmamos por WhatsApp.</Typography>}
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mt: 0.5, flexWrap: 'wrap', gap: 1 }}>
          <Stack direction="row" sx={{ alignItems: 'center' }} role="group" aria-label={`Cantidad de ${nombre}`}>
            <IconButton size="small" aria-label="Disminuir cantidad" disabled={linea.cantidad <= 1} onClick={() => cambiarCantidad(linea.clave, linea.cantidad - 1)} sx={{ width: 40, height: 40 }}><RemoveIcon fontSize="small" /></IconButton>
            <Typography sx={{ minWidth: 28, textAlign: 'center', fontWeight: 700 }} aria-live="polite">{linea.cantidad}</Typography>
            <IconButton size="small" aria-label="Aumentar cantidad" disabled={linea.cantidad >= MAX_CANTIDAD} onClick={() => cambiarCantidad(linea.clave, linea.cantidad + 1)} sx={{ width: 40, height: 40 }}><AddIcon fontSize="small" /></IconButton>
          </Stack>
          <Box sx={{ textAlign: 'right' }}>
            {linea.precioUnitario != null ? (
              <>
                <Typography variant="body2" color="text.secondary">
                  {linea.precioOriginal != null && <Box component="span" sx={{ textDecoration: 'line-through', mr: 0.5 }}>{formatearPrecio(linea.precioOriginal)}</Box>}
                  {formatearPrecio(linea.precioUnitario)} c/u
                </Typography>
                <Typography sx={{ fontWeight: 800 }}>{formatearPrecio(linea.subtotal)}</Typography>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>{linea.estado === 'ok' ? 'Precio a consultar' : ''}</Typography>
            )}
          </Box>
        </Stack>
      </Box>
      <IconButton aria-label={`Quitar ${nombre} de la consulta`} onClick={() => eliminar(linea.clave)} sx={{ width: 40, height: 40, alignSelf: 'flex-start' }}>
        <DeleteIcon />
      </IconButton>
      {dialogo && (
        <DialogoTalla
          producto={p} color={linea.color} abierto={dialogo} inicial={linea.variante} textoConfirmar="Guardar talla" onCerrar={() => setDialogo(false)}
          onConfirmar={(_c, v) => { cambiarVariante(linea.clave, linea.color, v); setDialogo(false) }}
        />
      )}
    </Box>
  )
}
