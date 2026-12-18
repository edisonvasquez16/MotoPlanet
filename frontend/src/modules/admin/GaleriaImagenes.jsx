import { useRef, useState } from 'react'
import { Box, Button, Typography, Stack, IconButton, Alert, Chip } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import StarIcon from '@mui/icons-material/Star'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import { urlImagen } from '../../services/apiClient'
import ConfirmarDialogo from './ui/ConfirmarDialogo'
import { useAviso } from './ui/useAviso'
import { listarImagenes, subirImagen, eliminarImagen, actualizarImagen } from './servicioAdmin'

export default function GaleriaImagenes({ productoId, soloLectura = false }) {
  const { datos, cargando, error, recargar } = useDatos((s) => listarImagenes(productoId, s), [productoId])
  const [errorAccion, setErrorAccion] = useState('')
  const [porEliminar, setPorEliminar] = useState(null)
  const { avisar } = useAviso()
  const entrada = useRef(null)
  const imagenes = datos?.datos ?? []

  const ejecutar = async (accion) => {
    setErrorAccion('')
    try { await accion(); avisar('Imágenes actualizadas'); recargar() } catch (e) { setErrorAccion(e.message) }
  }

  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Imágenes</Typography>
      {errorAccion && <Alert severity="error" sx={{ my: 1 }}>{errorAccion}</Alert>}
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!imagenes.length} textoVacio="Sin imágenes todavía.">
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5, my: 1 }}>
          {imagenes.map((img) => (
            <Box key={img.id} sx={{ width: 110 }}>
              <Box component="img" src={urlImagen(img.ruta)} alt={img.texto_alt || 'Imagen del producto'} sx={{ width: 110, height: 110, objectFit: 'cover', borderRadius: 1 }} />
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                {img.principal ? <Chip size="small" label="Principal" color="primary" /> : (
                  !soloLectura && <IconButton size="small" aria-label="Marcar como principal" onClick={() => ejecutar(() => actualizarImagen(img.id, { principal: true }))}><StarIcon fontSize="small" /></IconButton>
                )}
                {!soloLectura && <IconButton size="small" aria-label="Eliminar imagen" onClick={() => setPorEliminar(img)}><DeleteIcon fontSize="small" /></IconButton>}
              </Stack>
            </Box>
          ))}
        </Stack>
      </Estado>
      {!soloLectura && (
        <>
          <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp" hidden
            onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) ejecutar(() => subirImagen(productoId, f)) }} />
          <Button variant="outlined" onClick={() => entrada.current.click()}>Subir imagen (JPG, PNG o WebP, máx. 3 MB)</Button>
        </>
      )}
      <ConfirmarDialogo abierto={!!porEliminar} titulo="Eliminar imagen" mensaje="¿Eliminar esta imagen? Esta acción no se puede deshacer." textoConfirmar="Eliminar" destructivo
        onCancelar={() => setPorEliminar(null)} onConfirmar={() => { const i = porEliminar; setPorEliminar(null); ejecutar(() => eliminarImagen(i.id)) }} />
    </Box>
  )
}
