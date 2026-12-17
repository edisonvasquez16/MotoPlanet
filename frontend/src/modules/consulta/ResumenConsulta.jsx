import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, Stack, Typography, Button, Divider, Alert, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Skeleton } from '@mui/material'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { useConsulta } from './useConsulta'
import { mensajeConsulta } from '../whatsapp/whatsapp'
import useFormularioWhatsApp from '../whatsapp/useFormularioWhatsApp'
import FormularioContacto from '../whatsapp/FormularioContacto'
import { formatearPrecio } from '../../shared/formato'
import LineaConsulta from './LineaConsulta'

// Contenido compartido por el panel lateral y la página /consulta
export default function ResumenConsulta({ alNavegar }) {
  const { lineas, resueltas, totales, cargando, error, refrescar, vaciar } = useConsulta()
  const [confirmarVaciar, setConfirmarVaciar] = useState(false)
  const [preguntarVaciar, setPreguntarVaciar] = useState(false)
  // Productos cotizados: se envían todos al crear el contacto (ver plan §4/§7)
  const productosContacto = resueltas.filter((l) => l.estado === 'ok').map((l) => ({
    productoId: l.producto.id, productoColorId: l.color?.productoColorId ?? null, productoVarianteId: l.variante?.id ?? null, nota: null,
  }))
  const { dialogoAbierto, cerrarDialogo, solicitar, confirmarDesdeFormulario, habilitado } = useFormularioWhatsApp()

  if (!lineas.length) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, px: 2 }}>
        <Typography variant="h6" component="p" sx={{ mb: 1 }}>Tu carrito está vacío</Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>Agrega productos desde el catálogo y envíanos una sola consulta por WhatsApp.</Typography>
        <Button variant="contained" component={Link} to="/" onClick={alNavegar}>Explorar el catálogo</Button>
      </Box>
    )
  }

  const sinDatos = cargando && resueltas.every((l) => !l.producto)
  const pendientesTalla = resueltas.filter((l) => l.estado === 'elegir_talla').length

  const alConsultar = () => {
    setPreguntarVaciar(true)
    solicitar((nombre) => mensajeConsulta(resueltas, totales, nombre)?.texto ?? '')
  }

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={refrescar}>Reintentar</Button>}>No pudimos actualizar los precios. {error.message}</Alert>}
      {sinDatos ? (
        <Stack spacing={1.5} role="status" aria-label="Cargando tu consulta">{lineas.map((l) => <Skeleton key={`${l.slug}${l.colorId}${l.varianteId}`} variant="rectangular" height={88} />)}</Stack>
      ) : (
        <Box component="ul" sx={{ p: 0, m: 0 }}>
          {resueltas.map((l) => <LineaConsulta key={l.clave} linea={l} alNavegar={alNavegar} />)}
        </Box>
      )}
      <Box sx={{ pt: 2 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          <Typography color="text.secondary">Unidades</Typography>
          <Typography sx={{ fontWeight: 700 }}>{totales.unidades}</Typography>
        </Stack>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mt: 0.5 }}>
          <Typography sx={{ fontWeight: 700 }}>Valor estimado de referencia</Typography>
          <Typography variant="h6" component="p" sx={{ fontWeight: 800 }}>{totales.total != null ? formatearPrecio(totales.total) : '—'}</Typography>
        </Stack>
        {totales.sinPrecio > 0 && (
          <Typography variant="body2" color="text.secondary">No incluye {totales.sinPrecio} producto{totales.sinPrecio > 1 ? 's' : ''} con precio a consultar.</Typography>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Precios de referencia sujetos a confirmación. El equipo de MotoPlanet te confirma disponibilidad y precio final.
        </Typography>
        {pendientesTalla > 0 && <Alert severity="warning" sx={{ mt: 2 }}>Hay {pendientesTalla} producto{pendientesTalla > 1 ? 's' : ''} sin talla válida; no se incluirá{pendientesTalla > 1 ? 'n' : ''} en el mensaje.</Alert>}
        {!habilitado && <Alert severity="info" sx={{ mt: 2 }}>El WhatsApp de la tienda no está disponible en este momento.</Alert>}
        <Button
          fullWidth size="large" variant="contained" color="whatsapp" startIcon={<WhatsAppIcon />} sx={{ mt: 2, minHeight: 52 }}
          disabled={!habilitado} onClick={alConsultar}
        >
          Consultar
        </Button>
        <Divider sx={{ my: 2 }} />
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          <Button color="inherit" onClick={() => setConfirmarVaciar(true)}>Vaciar</Button>
        </Stack>
      </Box>
      <Dialog open={confirmarVaciar} onClose={() => setConfirmarVaciar(false)}>
        <DialogTitle>¿Vaciar carrito?</DialogTitle>
        <DialogContent><DialogContentText>Se quitarán todos los productos del carrito.</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmarVaciar(false)}>Cancelar</Button>
          <Button color="primary" variant="contained" onClick={() => { vaciar(); setConfirmarVaciar(false) }}>Vaciar</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={preguntarVaciar} onClose={() => setPreguntarVaciar(false)}>
        <DialogContent><DialogContentText>Puedes conservar el carrito para ajustarlo o vaciarlo.</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setPreguntarVaciar(false)}>Conservar</Button>
          <Button variant="contained" onClick={() => { vaciar(); setPreguntarVaciar(false) }}>Vaciar lista</Button>
        </DialogActions>
      </Dialog>
      <FormularioContacto
        abierto={dialogoAbierto} onCerrar={cerrarDialogo} onConfirmar={confirmarDesdeFormulario}
        origen="consulta" productos={productosContacto}
      />
    </Box>
  )
}
