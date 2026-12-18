import { Link as RouterLink } from 'react-router-dom'
import { Box, Card, CardActionArea, CardContent, Stack, Typography, Button, Skeleton, Alert } from '@mui/material'
import DashboardIcon from '@mui/icons-material/Dashboard'
import AddIcon from '@mui/icons-material/Add'
import InventoryIcon from '@mui/icons-material/Inventory2'
import CategoryIcon from '@mui/icons-material/Category'
import LocalOfferIcon from '@mui/icons-material/LocalOffer'
import EventIcon from '@mui/icons-material/Event'
import useDatos from '../../shared/useDatos'
import { useSesion } from './useSesion'
import { listarRecurso } from './servicioAdmin'
import EncabezadoModulo from './ui/EncabezadoModulo'

const RESUMENES = [
  { recurso: 'productos', texto: 'Productos', a: '/admin/productos', icono: InventoryIcon },
  { recurso: 'categorias', texto: 'Categorías', a: '/admin/categorias', icono: CategoryIcon },
  { recurso: 'promociones', texto: 'Promociones', a: '/admin/promociones', icono: LocalOfferIcon },
  { recurso: 'eventos', texto: 'Eventos', a: '/admin/eventos', icono: EventIcon },
]

function TarjetaResumen({ recurso, texto, a, icono: Icono }) {
  const { datos, cargando, error, recargar } = useDatos((s) => listarRecurso(recurso, s), [recurso])
  return (
    <Card sx={{ transition: 'box-shadow .15s, transform .15s', '&:hover': { boxShadow: 3, transform: 'translateY(-2px)' } }}>
      <CardActionArea component={RouterLink} to={a} sx={{ height: '100%' }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
            <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: 'primary.light', color: 'secondary.main' }}><Icono /></Box>
            <Box>
              {cargando ? <Skeleton width={48} height={40} /> : error ? (
                <Typography variant="body2" color="error">No se pudo cargar</Typography>
              ) : (
                <Typography variant="h4" component="p" sx={{ lineHeight: 1 }}>{datos?.datos?.length ?? 0}</Typography>
              )}
              <Typography variant="body2" color="text.secondary">{texto}</Typography>
            </Box>
          </Stack>
        </CardContent>
      </CardActionArea>
      {error && <Button size="small" onClick={recargar} sx={{ m: 1 }}>Reintentar</Button>}
    </Card>
  )
}

export default function PaginaInicioAdmin() {
  const { usuario } = useSesion()
  return (
    <Box>
      <EncabezadoModulo
        icono={DashboardIcon}
        titulo={`Hola, ${usuario.nombre}`}
        descripcion="Resumen de la vitrina de MotoPlanet Popayán."
      />
      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            lg: "repeat(4, 1fr)",
          },
        }}
      >
        {RESUMENES.map((r) => (
          <TarjetaResumen key={r.recurso} {...r} />
        ))}
      </Box>
      <Typography variant="h6" component="h2" sx={{ mt: 4, mb: 2 }}>
        Accesos rápidos
      </Typography>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1.5 }}>
        <Button
          component={RouterLink}
          to="/admin/productos"
          variant="outlined"
          startIcon={<AddIcon />}
        >
          Productos
        </Button>
        <Button
          component={RouterLink}
          to="/admin/promociones"
          variant="outlined"
          startIcon={<LocalOfferIcon />}
        >
          Promociones
        </Button>
        <Button
          component={RouterLink}
          to="/admin/eventos"
          variant="outlined"
          startIcon={<EventIcon />}
        >
          Eventos
        </Button>
      </Stack>
      {usuario.rol !== 'administrador' && (
        <Alert severity="info" sx={{ mt: 3 }}>
          Tu rol de vendedor gestiona ventas, inventario y caja; los datos de
          catálogo, tienda y usuarios los administra el administrador.
        </Alert>
      )}
    </Box>
  );
}
