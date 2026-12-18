import { useMemo, useState } from 'react'
import {
  Box, Button, Paper, Table, TableHead, TableRow, TableCell, TableBody, TableContainer,
  Typography, Divider, Stack,
} from '@mui/material'
import BackupIcon from '@mui/icons-material/Backup'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import useDatos from '../../shared/useDatos'
import { Estado, Cargando } from '../../shared/Estados'
import EncabezadoModulo from './ui/EncabezadoModulo'
import ConfirmarDialogo from './ui/ConfirmarDialogo'
import ConfirmarDialogoTexto from './ui/ConfirmarDialogoTexto'
import { useAviso } from './ui/useAviso'
import { moduloPorRuta } from './metadatosModulos'
import { listarBackups, crearBackup, restaurarBackup, purgarBaseDatos } from './servicioAdmin'

const TEXTO_PURGA = 'ELIMINAR TOTAL'

const formatearTamanio = (bytes) => {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  const kb = n / 1024
  if (kb < 1024) return `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(kb)} KB`
  const mb = kb / 1024
  return `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(mb)} MB`
}

const formatearFecha = (valor) => {
  if (!valor) return '—'
  try {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(valor))
  } catch {
    return valor
  }
}

export default function AdminBaseDatos() {
  const modulo = moduloPorRuta('/admin/bd')
  const { avisar } = useAviso()
  const { datos, cargando, error, recargar } = useDatos((s) => listarBackups(s), [])
  const backups = useMemo(() => datos?.datos ?? [], [datos])

  const [generando, setGenerando] = useState(false)
  const [archivoRestaurar, setArchivoRestaurar] = useState(null)
  const [restaurando, setRestaurando] = useState(false)

  const [dialogoPurga, setDialogoPurga] = useState(false)
  const [dialogoPurgaClave, setDialogoPurgaClave] = useState(0)
  const [purgando, setPurgando] = useState(false)
  const [errorPurga, setErrorPurga] = useState('')

  const generarBackup = async () => {
    setGenerando(true)
    try {
      await crearBackup()
      avisar('Copia de seguridad generada correctamente')
      recargar()
    } catch (err) {
      avisar(err.message, 'error')
    } finally {
      setGenerando(false)
    }
  }

  const confirmarRestaurar = async () => {
    const archivo = archivoRestaurar
    setArchivoRestaurar(null)
    setRestaurando(true)
    try {
      await restaurarBackup(archivo)
      avisar('Restaurando copia de seguridad. El panel estará disponible en unos segundos.')
    } catch (err) {
      setRestaurando(false)
      avisar(err.message, 'error')
    }
  }

  const confirmarPurga = async (confirmacion, password) => {
    setErrorPurga('')
    setPurgando(true)
    try {
      const respuesta = await purgarBaseDatos(confirmacion, password)
      avisar(respuesta?.mensaje || 'Se eliminaron los datos operativos correctamente.')
      setDialogoPurga(false)
      setTimeout(() => window.location.reload(), 1200)
    } catch (err) {
      if (err.codigo === 'CONFIRMACION_INVALIDA') setErrorPurga('El texto de confirmación no coincide. Debe escribir exactamente "ELIMINAR TOTAL".')
      else if (err.codigo === 'CONTRASENA_INVALIDA') setErrorPurga('La contraseña es incorrecta.')
      else setErrorPurga(err.message || 'No se pudo completar la eliminación.')
    } finally {
      setPurgando(false)
    }
  }

  if (restaurando) {
    return (
      <Box>
        <Cargando texto="Restaurando copia de seguridad. El panel se recargará en unos segundos…" />
      </Box>
    )
  }

  return (
    <Box>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />

      <Stack spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h6" component="h2">Copia de seguridad</Typography>
        <Box>
          <Button
            variant="contained"
            color="accent"
            startIcon={<BackupIcon />}
            onClick={generarBackup}
            disabled={generando}
            aria-label="Generar copia de seguridad ahora"
          >
            {generando ? 'Generando…' : 'Generar copia de seguridad ahora'}
          </Button>
        </Box>
      </Stack>

      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!backups.length} textoVacio="Todavía no se ha generado ninguna copia de seguridad.">
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Archivo</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Tamaño</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }}>Fecha de creación</TableCell>
                <TableCell sx={{ bgcolor: 'surfaceVariant.main', fontWeight: 700 }} align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {backups.map((b) => (
                <TableRow key={b.archivo} hover>
                  <TableCell>{b.archivo}</TableCell>
                  <TableCell>{formatearTamanio(b.tamanio)}</TableCell>
                  <TableCell>{formatearFecha(b.creadoEn)}</TableCell>
                  <TableCell align="right">
                    <Button size="small" color="error" onClick={() => setArchivoRestaurar(b.archivo)} aria-label={`Restaurar copia de seguridad ${b.archivo}`}>
                      Restaurar
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Estado>

      <Divider sx={{ my: 4 }} />

      <Stack spacing={1}>
        <Typography variant="h6" component="h2" color="error">Eliminar todos los datos</Typography>
        <Typography variant="body2" color="text.secondary">
          Esta acción borra permanentemente los datos operativos (productos, ventas, contactos, inventario, promociones, eventos, etc.). Se conservan las categorías, los usuarios del panel y los datos de la empresa (incluidas las sedes). No se puede deshacer.
        </Typography>
        <Box>
          <Button
            variant="contained"
            color="error"
            startIcon={<DeleteForeverIcon />}
            onClick={() => { setErrorPurga(''); setDialogoPurgaClave((k) => k + 1); setDialogoPurga(true) }}
            aria-label="Eliminar todos los datos"
          >
            Eliminar todos los datos
          </Button>
        </Box>
      </Stack>

      <ConfirmarDialogo
        abierto={!!archivoRestaurar}
        titulo="Restaurar copia de seguridad"
        mensaje="Esto reemplazará todos los datos actuales por los de esta copia de seguridad y reiniciará el panel. ¿Continuar?"
        textoConfirmar="Restaurar"
        destructivo
        onConfirmar={confirmarRestaurar}
        onCancelar={() => setArchivoRestaurar(null)}
      />

      <ConfirmarDialogoTexto
        key={dialogoPurgaClave}
        abierto={dialogoPurga}
        titulo="Eliminar todos los datos"
        mensaje='Esta acción es irreversible: se eliminarán permanentemente los datos operativos (productos, ventas, contactos, inventario, promociones, eventos, etc.). Se conservarán las categorías, los usuarios del panel y los datos de la empresa (incluidas las sedes). Para continuar, escribe el texto exacto y tu contraseña de administrador.'
        textoRequerido={TEXTO_PURGA}
        textoConfirmar="Eliminar todo"
        error={errorPurga}
        cargando={purgando}
        onConfirmar={confirmarPurga}
        onCancelar={() => { if (!purgando) setDialogoPurga(false) }}
      />
    </Box>
  )
}
