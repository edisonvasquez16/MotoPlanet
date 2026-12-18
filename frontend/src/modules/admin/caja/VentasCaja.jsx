import { useState, useEffect, useRef, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Box, Paper, Table, TableHead, TableRow, TableCell, TableBody, TableContainer, Chip, Stack,
} from '@mui/material'
import useDatos from '../../../shared/useDatos'
import { Estado } from '../../../shared/Estados'
import EncabezadoModulo from '../ui/EncabezadoModulo'
import { moduloPorRuta } from '../metadatosModulos'
import { ventasCaja, listarRecurso } from '../servicioAdmin'
import { formatearPrecio } from '../../../shared/formato'
import { useSesion } from '../useSesion'

const COLOR_ESTADO = { CONFIRMADA: 'success', ANULADA: 'error' }

// Ventas asociadas a la sesión de caja actual (o a una sesión histórica si se navega con
// ?sesionId=... desde el detalle de un cierre).
export default function VentasCaja() {
  const { usuario } = useSesion()
  const esAdmin = usuario?.rol === 'administrador'
  const [params] = useSearchParams()
  const sesionId = params.get('sesionId') || undefined
  const [sedeId, setSedeId] = useState(params.get('sedeId') || undefined)
  const { datos: datosSedes } = useDatos((s) => (esAdmin && !sedeId && !sesionId ? listarRecurso('sedes', s) : Promise.resolve(null)), [esAdmin, sedeId, sesionId])
  const sedes = useMemo(() => datosSedes?.datos ?? [], [datosSedes])

  // Si es administrador, no vino `sedeId` por query param (y no se consulta por sesión) y aún no
  // se ha resuelto ninguna, preselecciona la primera sede de la lista en cuanto llegue.
  const sedePreseleccionada = useRef(false)
  useEffect(() => {
    if (esAdmin && !sedePreseleccionada.current && !sedeId && !sesionId && sedes.length > 0) {
      sedePreseleccionada.current = true
      setSedeId(sedes[0].id)
    }
  }, [esAdmin, sedeId, sesionId, sedes])

  const { datos, cargando, error, recargar } = useDatos((s) => ventasCaja({ sesionId, sedeId }, s), [sesionId, sedeId])
  const filas = datos?.datos ?? []
  const modulo = moduloPorRuta('/admin/caja/ventas')

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!filas.length} textoVacio="Sin ventas registradas en esta sesión.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Comprobante</TableCell>
                <TableCell>Fecha</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Medios de pago</TableCell>
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.ventaId} hover>
                  <TableCell>{f.numeroComprobante}</TableCell>
                  <TableCell>{(f.creadoEn ?? '').slice(0, 16).replace('T', ' ')}</TableCell>
                  <TableCell><Chip size="small" label={f.estado} color={COLOR_ESTADO[f.estado]} /></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }}>
                      {f.pagos.map((p, i) => (
                        <Chip key={i} size="small" variant="outlined" label={`${p.medioPagoNombre}: ${formatearPrecio(p.valor)}`} />
                      ))}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">{formatearPrecio(f.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Estado>
    </Box>
  )
}
