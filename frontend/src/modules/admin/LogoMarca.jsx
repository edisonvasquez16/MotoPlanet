import { useRef, useState } from 'react'
import { Box, Button, Stack, Typography, Alert, CircularProgress } from '@mui/material'
import UploadIcon from '@mui/icons-material/Upload'
import { urlImagen } from '../../services/apiClient'
import { subirLogoMarca } from './servicioAdmin'

// Subida del logo de una marca ya existente (requiere id). Reutiliza el patrón de GaleriaImagenes/Hero:
// sube el archivo a una ruta aislada y refresca `logo_ruta` en el formulario para previsualizarlo al instante.
export default function LogoMarca({ marcaId, formulario, setFormulario }) {
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState('')
  const entrada = useRef(null)

  const alElegirArchivo = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setSubiendo(true)
    setError('')
    try {
      const r = await subirLogoMarca(marcaId, archivo)
      setFormulario((f) => ({ ...f, logo_ruta: r.datos.logo_ruta }))
    } catch (err) {
      setError(err.message)
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Logo</Typography>
      {error && <Alert severity="error" sx={{ my: 1 }}>{error}</Alert>}
      {formulario.logo_ruta && (
        <Box component="img" src={urlImagen(formulario.logo_ruta)} alt="Logo de la marca"
          sx={{ width: 110, height: 110, objectFit: 'contain', borderRadius: 1, bgcolor: 'grey.100', my: 1, display: 'block' }} />
      )}
      <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={alElegirArchivo} />
      <Stack direction="row" spacing={1}>
        <Button
          variant="outlined" startIcon={subiendo ? <CircularProgress size={16} /> : <UploadIcon />} disabled={subiendo}
          onClick={() => entrada.current?.click()}
        >
          {formulario.logo_ruta ? 'Cambiar logo' : 'Subir logo'} (JPG, PNG o WebP, máx. 3 MB)
        </Button>
        {formulario.logo_ruta && <Button color="inherit" disabled={subiendo} onClick={() => setFormulario((f) => ({ ...f, logo_ruta: '' }))}>Quitar</Button>}
      </Stack>
    </Box>
  )
}
