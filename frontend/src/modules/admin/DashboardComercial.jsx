import { useState } from 'react'
import { Box, Paper, Typography, Table, TableHead, TableRow, TableCell, TableBody, TableContainer, TextField, MenuItem, Stack, Grid } from '@mui/material'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import EncabezadoModulo from './ui/EncabezadoModulo'
import { useSesion } from './useSesion'
import { moduloPorRuta } from './metadatosModulos'
import { listarRecurso, dashboardComercial } from './servicioAdmin'
import { formatearPrecio } from '../../shared/formato'

function TablaResumen({ titulo, filas, columnas }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>{titulo}</Typography>
      <Estado cargando={false} error={null} vacio={!filas.length} textoVacio="Sin datos en el periodo seleccionado.">
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>{columnas.map((c) => <TableCell key={c.clave} align={c.alinear ?? 'left'}>{c.titulo}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {filas.map((f, i) => (
                <TableRow key={i}>
                  {columnas.map((c) => <TableCell key={c.clave} align={c.alinear ?? 'left'}>{c.formato ? c.formato(f[c.clave]) : (f[c.clave] ?? '—')}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Estado>
    </Paper>
  )
}

export default function DashboardComercial() {
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const modulo = moduloPorRuta('/admin/dashboard-comercial')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [sedeId, setSedeId] = useState('')

  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedes = datosSedes?.datos ?? []
  const { datos, cargando, error, recargar } = useDatos(
    (s) => dashboardComercial({ desde: desde || undefined, hasta: hasta || undefined, sedeId: esAdmin ? (sedeId || undefined) : undefined }, s),
    [desde, hasta, sedeId],
  )
  const d = datos?.datos

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
        <TextField label="Desde" type="date" size="small" value={desde} onChange={(e) => setDesde(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 170 }} />
        <TextField label="Hasta" type="date" size="small" value={hasta} onChange={(e) => setHasta(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }} sx={{ minWidth: 170 }} />
        {esAdmin && (
          <TextField select label="Sede" size="small" sx={{ minWidth: 200 }} value={sedeId} onChange={(e) => setSedeId(e.target.value)}>
            <MenuItem value="">Todas</MenuItem>
            {sedes.map((s) => <MenuItem key={s.id} value={s.id}>{s.nombre}</MenuItem>)}
          </TextField>
        )}
      </Stack>
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!d} textoVacio="Sin información para mostrar.">
        {d && (
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <TablaResumen titulo="Ventas por sede" filas={d.ventasPorSede} columnas={[
                { clave: 'sedeNombre', titulo: 'Sede' },
                { clave: 'totalVentas', titulo: 'Ventas', alinear: 'right' },
                { clave: 'totalIngresos', titulo: 'Ingresos', alinear: 'right', formato: formatearPrecio },
              ]} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TablaResumen titulo="Ventas por vendedor" filas={d.ventasPorVendedor} columnas={[
                { clave: 'vendedorNombre', titulo: 'Vendedor' },
                { clave: 'totalVentas', titulo: 'Ventas', alinear: 'right' },
                { clave: 'totalIngresos', titulo: 'Ingresos', alinear: 'right', formato: formatearPrecio },
              ]} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TablaResumen titulo="Ventas por canal" filas={d.ventasPorCanal} columnas={[
                { clave: 'canal', titulo: 'Canal' },
                { clave: 'totalVentas', titulo: 'Ventas', alinear: 'right' },
                { clave: 'totalIngresos', titulo: 'Ingresos', alinear: 'right', formato: formatearPrecio },
              ]} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TablaResumen titulo="Recaudo por medio de pago" filas={d.ventasPorMedioPago} columnas={[
                { clave: 'medioPagoNombre', titulo: 'Medio de pago' },
                { clave: 'totalRecaudado', titulo: 'Recaudado', alinear: 'right', formato: formatearPrecio },
              ]} />
            </Grid>
            <Grid size={12}>
              <TablaResumen titulo="Serie temporal" filas={d.serieTemporal} columnas={[
                { clave: 'fecha', titulo: 'Fecha' },
                { clave: 'totalVentas', titulo: 'Ventas', alinear: 'right' },
                { clave: 'totalIngresos', titulo: 'Ingresos', alinear: 'right', formato: formatearPrecio },
              ]} />
            </Grid>
          </Grid>
        )}
      </Estado>
    </Box>
  )
}
