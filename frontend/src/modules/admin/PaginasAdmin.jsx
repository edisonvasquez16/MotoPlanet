import { useState } from 'react'
import {
  Box, Button, TextField, Alert, Autocomplete, Paper, Chip, Checkbox, FormControlLabel,
  Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material'
import GavelIcon from '@mui/icons-material/Gavel'
import TablaCrud from './TablaCrud'
import GaleriaImagenes from './GaleriaImagenes'
import LogoMarca from './LogoMarca'
import EditorColores from './EditorColores'
import EditorFilasGuia from './EditorFilasGuia'
import useDatos from '../../shared/useDatos'
import { Estado } from '../../shared/Estados'
import EncabezadoModulo from './ui/EncabezadoModulo'
import SeccionFormulario from './ui/SeccionFormulario'
import { useAviso } from './ui/useAviso'
import { moduloPorRuta } from './metadatosModulos'
import { construirEnlaceWhatsApp } from '../whatsapp/whatsapp'
import { listarRecurso, obtenerTiendaAdmin, guardarTienda, autorizarPromocion, obtenerSedesUsuario, guardarSedesUsuario } from './servicioAdmin'
import { formatearPrecio } from '../../shared/formato'
import { useSesion } from './useSesion'
import ConfirmarDialogo from './ui/ConfirmarDialogo'

export function AdminCategorias() {
  return (
    <TablaCrud recurso="categorias" titulo="Categorías" valoresIniciales={{ activa: 1, orden: 0 }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'slug', etiqueta: 'Slug (URL)', enTabla: true },
        { nombre: 'orden', etiqueta: 'Orden', tipo: 'numero', enTabla: true },
        { nombre: 'admite_subcategorias', etiqueta: 'Admite subcategorías', tipo: 'booleano', enTabla: true },
        { nombre: 'activa', etiqueta: 'Activa', tipo: 'booleano', enTabla: true },
      ]} />
  )
}

const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

export function AdminSubcategorias() {
  const { datos } = useDatos((s) => listarRecurso('categorias', s), [])
  const padres = (datos?.datos ?? []).filter((c) => c.admite_subcategorias).map((c) => ({ valor: c.id, texto: c.nombre }))
  return (
    <TablaCrud recurso="subcategorias" titulo="Subcategorías" valoresIniciales={{ activa: 1, orden: 0 }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'categoria_id', etiqueta: 'Categoría principal', tipo: 'select', opciones: padres, requerido: true},
        { nombre: 'categoria_nombre', etiqueta: 'Categoría', enTabla: true, soloLectura: true },
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'multilinea' },
        { nombre: 'slug', etiqueta: 'Slug (URL)', enTabla: true},
        { nombre: 'orden', etiqueta: 'Orden', tipo: 'numero', enTabla: true},
        { nombre: 'activa', etiqueta: 'Activa', tipo: 'booleano', enTabla: true},
      ]}
      validar={(f, filas, editando) => (filas.some((x) => x.id !== editando?.id && Number(x.categoria_id) === Number(f.categoria_id) && normalizar(x.nombre) === normalizar(f.nombre))
        ? 'Ya existe una subcategoría con ese nombre en la categoría principal.' : '')}
      confirmarGuardar={(f, editando) => (editando?.id && editando.activa && !f.activa
        ? 'Al desactivar la subcategoría dejará de mostrarse al cliente. Sus productos no se eliminan. ¿Continuar?' : '')} />
  )
}

export function AdminMarcas() {
  return (
    <TablaCrud recurso="marcas" titulo="Marcas" valoresIniciales={{ activa: 1, tipos: 'producto' }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'slug', etiqueta: 'Slug (URL)', enTabla: true},
        { nombre: 'tipos', etiqueta: 'Tipos (separados por coma)', enTabla: true},
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'multilinea' },
      ]}
      extra={({ editando, formulario, setFormulario }) => (
        editando?.id
          ? <LogoMarca marcaId={editando.id} formulario={formulario} setFormulario={setFormulario} />
          : <Alert severity="info" sx={{ mt: 2 }}>Guarda la marca para poder subir el logo.</Alert>
      )} />
  )
}

export function AdminColores() {
  return (
    <TablaCrud recurso="colores" titulo="Colores" valoresIniciales={{}}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'slug', etiqueta: 'Slug (URL)', enTabla: true},
        { nombre: 'hex_referencia', etiqueta: 'Color (hex)', enTabla: true},
      ]} />
  )
}

export function AdminGuiasTallas() {
  const { datos } = useDatos((s) => listarRecurso('marcas', s), [])
  const marcas = (datos?.datos ?? []).map((m) => ({ valor: m.id, texto: m.nombre }))
  const { datos: datosCategorias } = useDatos((s) => listarRecurso('categorias', s), [])
  const categoriasOpciones = (datosCategorias?.datos ?? []).map((c) => ({ valor: c.id, texto: c.nombre }))
  return (
    <TablaCrud recurso="guias-tallas" titulo="Guías de tallas" valoresIniciales={{ activa: 1, filas: [] }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'marca_id', etiqueta: 'Marca', tipo: 'select', opciones: marcas, requerido: true, enTabla: true, valorTabla: (f) => marcas.find((m) => m.valor === f.marca_id)?.texto },
        { nombre: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', opciones: categoriasOpciones, enTabla: true, valorTabla: (f) => categoriasOpciones.find((c) => c.valor === f.categoria_id)?.texto},
        { nombre: 'unidad', etiqueta: 'Unidad', enTabla: true},
        { nombre: 'activa', etiqueta: 'Activa', tipo: 'booleano', enTabla: true },
      ]}
      extra={({ formulario, setFormulario }) => (
        <EditorFilasGuia filas={formulario.filas ?? []} onCambiar={(filas) => setFormulario((f) => ({ ...f, filas }))} />
      )} />
  )
}

export function AdminProductos() {
  const { datos } = useDatos((s) => listarRecurso('categorias', s), [])
  const categorias = (datos?.datos ?? []).map((c) => ({ valor: c.id, texto: c.nombre }))
  const { datos: datosMarcas } = useDatos((s) => listarRecurso('marcas', s), [])
  const marcas = (datosMarcas?.datos ?? []).map((m) => ({ valor: m.id, texto: m.nombre }))
  const { datos: datosSubs } = useDatos((s) => listarRecurso('subcategorias', s), [])
  const subcategorias = datosSubs?.datos ?? []
  const { datos: datosColores } = useDatos((s) => listarRecurso('colores', s), [])
  const coloresDisponibles = datosColores?.datos ?? []
  const { datos: datosGuias } = useDatos((s) => listarRecurso('guias-tallas', s), [])
  const guias = (datosGuias?.datos ?? []).map((g) => ({ valor: g.id, texto: g.nombre }))
  const categoriasLista = datos?.datos ?? []
  const admiteSubs = (f) => categoriasLista.find((c) => c.id === f.categoria_id)?.admite_subcategorias
  return (
    <TablaCrud recurso="productos" titulo="Productos" valoresIniciales={{ activo: 1, destacado: 0, es_servicio: 0, colores: [] }}
      campos={[
        { nombre: 'id', etiqueta: 'ID', soloLectura: true, enTabla: true, anchoTabla: 60 },
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        // Al cambiar de categoría se limpia la subcategoría para no dejar un cruce padre/subcategoría
        {
          nombre: 'categoria_tabla', etiqueta: 'Categoría', soloLectura: true, enTabla: true, filtroSelect: true,
          valorTabla: (f) => {
            const cat = categoriasLista.find((c) => c.id === f.categoria_id)?.nombre
            const sub = subcategorias.find((x) => x.id === f.subcategoria_id)?.nombre
            return sub ? `${cat ?? '—'} › ${sub}` : (cat ?? '')
          },
        },
        { nombre: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', opciones: categorias, requerido: true, alCambiar: (f, v) => ({ ...f, categoria_id: v, subcategoria_id: '' }) },
        {
          nombre: 'subcategoria_id', etiqueta: 'Subcategoría', tipo: 'select',
          opcionesDe: (f) => subcategorias.filter((x) => x.categoria_id === f.categoria_id).map((x) => ({ valor: x.id, texto: x.activa ? x.nombre : `${x.nombre} (inactiva)` })),
          deshabilitadoSi: (f) => !f.categoria_id || !admiteSubs(f),
        },
        { nombre: 'marca_id', etiqueta: 'Marca', tipo: 'select', opciones: marcas },
        {
          nombre: 'guia_tallas_id', etiqueta: 'Guía de tallas', tipo: 'select', opciones: guias,
          deshabilitadoSi: (f) => !!f.es_servicio,
          ayuda: 'No aplica para servicios',
        },
        { nombre: 'referencia', etiqueta: 'Referencia', enTabla: true },
        {
          nombre: 'precio_costo', etiqueta: 'Precio de costo', tipo: 'numero', enTabla: true,
          valorTabla: (f) => (f.precio_costo == null ? '—' : formatearPrecio(f.precio_costo)),
        },
        {
          nombre: 'precio_venta', etiqueta: 'Precio de venta', tipo: 'numero', enTabla: true,
          valorTabla: (f) => (f.precio_venta == null ? '—' : formatearPrecio(f.precio_venta)),
        },
        {
          nombre: 'utilidad', etiqueta: 'Utilidad', soloLectura: true, enTabla: true,
          valorTabla: (f) => (f.utilidad == null ? '—' : formatearPrecio(f.utilidad)),
        },
        {
          nombre: 'margen', etiqueta: 'Margen', soloLectura: true, enTabla: true,
          valorTabla: (f) => {
            if (f.margen == null) return '—'
            const texto = `${f.margen}%`
            return f.alertaMargenBajo
              ? <Chip size="small" label={`⚠️ ${texto}`} color={f.margen < 0 ? 'error' : 'warning'} />
              : texto
          },
        },
        {
          nombre: 'existencias', etiqueta: 'Existencias', soloLectura: true, enTabla: true,
          ayuda: 'Total consolidado entre sedes; se calcula desde el módulo Inventario',
          valorTabla: (f) => f.es_servicio ? 'Servicio' : (f.existencias > 0 ? f.existencias : 'Agotado'),
        },
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'multilinea' },
        { nombre: 'destacado', etiqueta: 'Destacado', tipo: 'booleano' },
        {
          nombre: 'es_servicio', etiqueta: 'Es un servicio', tipo: 'booleano',
          ayuda: 'Sin colores, tallas ni inventario; se presta en sede',
        },
        { nombre: 'activo', etiqueta: 'Visible', tipo: 'booleano', enTabla: true },
      ]}
      extra={({ editando, formulario, setFormulario, soloLectura }) => (
        <>
          {formulario.es_servicio
            ? <Alert severity="info" sx={{ mt: 2 }}>Los servicios no manejan colores, tallas ni inventario.</Alert>
            : <EditorColores colores={formulario.colores ?? []} coloresDisponibles={coloresDisponibles} soloLectura={soloLectura} onCambiar={(colores) => setFormulario((f) => ({ ...f, colores }))} />}
          {editando?.id
            ? <GaleriaImagenes productoId={editando.id} soloLectura={soloLectura} />
            : !soloLectura && <Alert severity="info" sx={{ mt: 2 }}>Guarda el producto para poder subir imágenes.</Alert>}
        </>
      )} />
  )
}

const ETIQUETA_ESTADO = {
  BORRADOR: { texto: 'Borrador', color: 'default' },
  PENDIENTE_APROBACION: { texto: 'Pendiente de aprobación', color: 'warning' },
  APROBADA: { texto: 'Aprobada', color: 'info' },
  RECHAZADA: { texto: 'Rechazada', color: 'error' },
  ACTIVA: { texto: 'Activa', color: 'success' },
  FINALIZADA: { texto: 'Finalizada', color: 'default' },
}

function AutorizarPromocion({ promocionId, onCambio }) {
  const { usuario } = useSesion() ?? {}
  const [motivo, setMotivo] = useState('')
  const [confirmacion, setConfirmacion] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const { avisar } = useAviso()

  if (usuario?.rol !== 'administrador') return null

  const ejecutar = async (aprobar) => {
    setGuardando(true)
    try {
      const r = await autorizarPromocion(promocionId, { aprobar, motivo })
      avisar(aprobar ? 'Promoción aprobada' : 'Promoción rechazada')
      onCambio?.(r.datos)
      setMotivo('')
    } catch (err) {
      avisar(err.message, 'error')
    } finally {
      setGuardando(false)
      setConfirmacion(null)
    }
  }

  return (
    <>
      <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Esta promoción requiere autorización de un administrador: genera pérdida estimada en uno o más productos.
        </Alert>
        <TextField label="Motivo" fullWidth multiline minRows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} sx={{ mb: 2 }} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" color="success" disabled={guardando}
            onClick={() => setConfirmacion({ aprobar: true })}>Aprobar</Button>
          <Button variant="outlined" color="error" disabled={guardando}
            onClick={() => setConfirmacion({ aprobar: false })}>Rechazar</Button>
        </Box>
      </Paper>
      <ConfirmarDialogo
        abierto={!!confirmacion} titulo={confirmacion?.aprobar ? 'Aprobar promoción' : 'Rechazar promoción'}
        mensaje={confirmacion?.aprobar ? '¿Confirmas aprobar esta promoción?' : '¿Confirmas rechazar esta promoción?'}
        textoConfirmar={confirmacion?.aprobar ? 'Aprobar' : 'Rechazar'} destructivo={!confirmacion?.aprobar}
        onCancelar={() => setConfirmacion(null)} onConfirmar={() => ejecutar(confirmacion.aprobar)} />
    </>
  )
}

// Diálogo de aprobación: muestra la promoción en SOLO LECTURA (todos los campos deshabilitados)
// y únicamente habilita el motivo + los botones Aprobar/Rechazar de AutorizarPromocion.
function DialogoAprobarPromocion({ promocion, productos, cerrar, recargar }) {
  const info = ETIQUETA_ESTADO[promocion.estado] ?? { texto: promocion.estado ?? '—', color: 'default' }
  const productosIncluidos = productos.filter((p) => (promocion.productos ?? []).includes(p.id))
  return (
    <Dialog open fullWidth maxWidth="md" onClose={cerrar}>
      <DialogTitle>Aprobar o rechazar promoción</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <TextField label="Título" value={promocion.titulo ?? ''} disabled margin="dense" sx={{ flex: '1 1 260px' }} />
          <TextField label="Tipo" value={promocion.tipo === 'precio_fijo' ? 'Precio fijo' : 'Porcentaje (%)'} disabled margin="dense" sx={{ flex: '1 1 260px' }} />
          <TextField label="Valor" value={promocion.valor ?? ''} disabled margin="dense" sx={{ flex: '1 1 260px' }} />
          <TextField label="Inicio" value={promocion.fecha_inicio ?? ''} type="date" disabled margin="dense" slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: '1 1 260px' }} />
          <TextField label="Fin" value={promocion.fecha_fin ?? ''} type="date" disabled margin="dense" slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: '1 1 260px' }} />
          <Box sx={{ flex: '1 1 260px', display: 'flex', alignItems: 'center' }}>
            <Chip label={info.texto} color={info.color} />
          </Box>
          <TextField label="Descripción" value={promocion.descripcion ?? ''} disabled margin="dense" multiline minRows={2} sx={{ flex: '1 1 100%' }} />
          <TextField label="Condiciones" value={promocion.condiciones ?? ''} disabled margin="dense" multiline minRows={2} sx={{ flex: '1 1 100%' }} />
        </Box>
        <Autocomplete multiple disabled options={productos} getOptionLabel={(p) => p.nombre} sx={{ mt: 2 }}
          value={productosIncluidos}
          renderInput={(params) => <TextField {...params} label="Productos incluidos" />} />
        <AutorizarPromocion promocionId={promocion.id} onCambio={() => { recargar(); cerrar() }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={cerrar}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  )
}

export function AdminPromociones() {
  const { usuario } = useSesion() ?? {}
  const { datos } = useDatos((s) => listarRecurso('productos', s), [])
  const productos = datos?.datos ?? []
  return (
    <TablaCrud recurso="promociones" titulo="Promociones" valoresIniciales={{ activa: 1, tipo: 'porcentaje', destacada: 0, productos: [] }}
      preparar={async (base, fila) => {
        if (!fila) return base
        // El backend admin ya enriquece cada fila con `productos` (ids), sin depender del
        // estado de la promoción (la API pública solo expone promociones ACTIVAS y vigentes).
        return { ...base, productos: Array.isArray(fila.productos) ? fila.productos : [] }
      }}
      campos={[
        { nombre: 'titulo', etiqueta: 'Título', requerido: true, enTabla: true },
        { nombre: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, enTabla: true, opciones: [{ valor: 'porcentaje', texto: 'Porcentaje (%)' }, { valor: 'precio_fijo', texto: 'Precio fijo' }] },
        { nombre: 'valor', etiqueta: 'Valor', tipo: 'numero', requerido: true, enTabla: true },
        { nombre: 'fecha_inicio', etiqueta: 'Inicio', tipo: 'fecha', requerido: true, enTabla: true },
        { nombre: 'fecha_fin', etiqueta: 'Fin', tipo: 'fecha', requerido: true, enTabla: true },
        {
          nombre: 'estado', etiqueta: 'Estado', soloLectura: true, enTabla: true,
          valorTabla: (f) => {
            const info = ETIQUETA_ESTADO[f.estado] ?? { texto: f.estado ?? '—', color: 'default' }
            return f.estado ? <Chip size="small" label={info.texto} color={info.color} /> : '—'
          },
        },
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'multilinea' },
        { nombre: 'condiciones', etiqueta: 'Condiciones', tipo: 'multilinea' },
        { nombre: 'destacada', etiqueta: 'Destacada', tipo: 'booleano' },
        { nombre: 'activa', etiqueta: 'Activa', tipo: 'booleano', enTabla: true },
      ]}
      extra={({ formulario, setFormulario }) => (
        <Autocomplete multiple options={productos} getOptionLabel={(p) => p.nombre} sx={{ mt: 2 }}
          value={productos.filter((p) => (formulario.productos ?? []).includes(p.id))}
          onChange={(_, v) => setFormulario((f) => ({ ...f, productos: v.map((p) => p.id) }))}
          renderInput={(params) => <TextField {...params} label="Productos incluidos" />} />
      )}
      accionExtra={{
        icono: GavelIcon,
        titulo: 'Aprobar / Rechazar',
        mostrar: (fila) => usuario?.rol === 'administrador' && (fila.estado === 'PENDIENTE_APROBACION' || fila.estado === 'RECHAZADA'),
        contenido: (fila, { cerrar, recargar }) => (
          <DialogoAprobarPromocion promocion={fila} productos={productos} cerrar={cerrar} recargar={recargar} />
        ),
      }}
    />
  )
}

export function AdminEventos() {
  return (
    <TablaCrud recurso="eventos" titulo="Eventos" valoresIniciales={{ activo: 1 }}
      campos={[
        { nombre: 'titulo', etiqueta: 'Título', requerido: true, enTabla: true },
        { nombre: 'fecha_inicio', etiqueta: 'Inicio', tipo: 'fecha', requerido: true, enTabla: true },
        { nombre: 'fecha_fin', etiqueta: 'Fin', tipo: 'fecha', enTabla: true },
        { nombre: 'lugar', etiqueta: 'Lugar', enTabla: true },
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'multilinea' },
        { nombre: 'activo', etiqueta: 'Visible', tipo: 'booleano', enTabla: true },
      ]} />
  )
}

function SelectorSedesUsuario({ usuarioId }) {
  const { datos, recargar } = useDatos((s) => (usuarioId ? obtenerSedesUsuario(usuarioId, s) : Promise.resolve({ datos: [] })), [usuarioId])
  const { datos: datosSedes } = useDatos((s) => listarRecurso('sedes', s), [])
  const sedesDisponibles = datosSedes?.datos ?? []
  const [seleccion, setSeleccion] = useState(() => (datos?.datos ?? []).map((s) => s.sedeId))
  const [guardando, setGuardando] = useState(false)
  const { avisar } = useAviso()

  if (!usuarioId) {
    return <Alert severity="info" sx={{ mt: 2 }}>Guarda el usuario para poder asignarle sedes.</Alert>
  }

  const guardar = async () => {
    setGuardando(true)
    try {
      await guardarSedesUsuario(usuarioId, seleccion)
      avisar('Sedes asignadas actualizadas')
      recargar()
    } catch (err) {
      avisar(err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
      <Autocomplete multiple options={sedesDisponibles} getOptionLabel={(s) => s.nombre}
        value={sedesDisponibles.filter((s) => seleccion.includes(s.id))}
        onChange={(_, v) => setSeleccion(v.map((s) => s.id))}
        renderInput={(params) => <TextField {...params} label="Sedes asignadas" />} />
      <Button sx={{ mt: 2 }} variant="contained" disabled={guardando} onClick={guardar}>
        {guardando ? 'Guardando…' : 'Guardar sedes'}
      </Button>
    </Paper>
  )
}

export function AdminUsuarios() {
  return (
    <TablaCrud recurso="usuarios" titulo="Usuarios del panel" valoresIniciales={{ activo: 1, rol: 'vendedor' }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'email', etiqueta: 'Usuario', placeholder: 'nombre.apellido', requerido: true, enTabla: true },
        { nombre: 'rol', etiqueta: 'Rol', tipo: 'select', requerido: true, enTabla: true, opciones: [{ valor: 'administrador', texto: 'Administrador' }, { valor: 'vendedor', texto: 'Vendedor' }] },
        { nombre: 'password', etiqueta: 'Contraseña', tipo: 'password', ayuda: 'Mínimo 10 caracteres. Vacía = no cambia (al editar)' },
        { nombre: 'activo', etiqueta: 'Activo', tipo: 'booleano', enTabla: true },
      ]}
      extra={({ editando, formulario }) => (
        formulario.rol === 'vendedor' ? <SelectorSedesUsuario key={editando?.id ?? 'nuevo'} usuarioId={editando?.id} /> : null
      )} />
  )
}

export function AdminSedes() {
  return (
    <TablaCrud recurso="sedes" titulo="Sedes" valoresIniciales={{ activa: 1, orden: 0 }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre de la sede', requerido: true, enTabla: true },
        { nombre: 'direccion', etiqueta: 'Dirección', requerido: true, enTabla: true },
        { nombre: 'mapa_url', etiqueta: 'URL de Google Maps (https://)', requerido: true, enTabla: true},
        { nombre: 'orden', etiqueta: 'Orden', tipo: 'numero', enTabla: true },
        { nombre: 'activa', etiqueta: 'Visible', tipo: 'booleano', enTabla: true },
      ]} />
  )
}

function FormularioTienda({ inicial, alGuardar }) {
  const [f, setF] = useState(inicial)
  const [mensaje, setMensaje] = useState(null)
  const { avisar } = useAviso()
  const campo = (nombre, etiqueta, extra = {}) => (
    <TextField label={etiqueta} value={f[nombre] ?? ''} onChange={(e) => setF((x) => ({ ...x, [nombre]: e.target.value }))} fullWidth margin="dense" {...extra} />
  )
  const guardar = async (e) => {
    e.preventDefault()
    setMensaje(null)
    try { await guardarTienda(f); avisar('Datos de la tienda guardados'); alGuardar() }
    catch (err) { setMensaje({ tipo: 'error', texto: err.message }) }
  }
  return (
    <Box component="form" onSubmit={guardar}>
      {mensaje && <Alert severity={mensaje.tipo} sx={{ mb: 2 }}>{mensaje.texto}</Alert>}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <SeccionFormulario titulo="Contacto y WhatsApp">
          {campo('nombre', 'Nombre', { required: true })}
          {campo('whatsapp', 'WhatsApp comercial', { required: true})}
          {construirEnlaceWhatsApp(f.whatsapp, 'Hola MotoPlanet') && (
            <Button size="small" href={construirEnlaceWhatsApp(f.whatsapp, 'Hola MotoPlanet')} target="_blank" rel="noopener noreferrer">Probar enlace de WhatsApp</Button>
          )}
          {campo('telefono', 'Teléfono')}
        </SeccionFormulario>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <SeccionFormulario titulo="Datos legales">
          {campo('razon_social', 'Razón social')}
          {campo('nit', 'NIT')}
          {campo('logo_ruta', 'Ruta del logo (URL)')}
        </SeccionFormulario>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <SeccionFormulario titulo="Ubicación y horarios">
          {campo('ciudad', 'Ciudad')}
          {campo('horarios', 'Horarios')}
          {campo('mapa_url', 'URL del mapa (https://)')}
        </SeccionFormulario>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <SeccionFormulario titulo="Descripción">
          {campo('descripcion', 'Descripción', { multiline: true, minRows: 3 })}
        </SeccionFormulario>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <SeccionFormulario titulo="Impuestos">
          <FormControlLabel
            label="Responsable de IVA"
            control={
              <Checkbox
                checked={Boolean(f.calcula_iva)}
                onChange={(e) => setF((x) => ({ ...x, calcula_iva: e.target.checked ? 1 : 0 }))}
              />
            }
          />
          <TextField
            label="Porcentaje general de IVA"
            type="number"
            placeholder="19"
            fullWidth
            margin="dense"
            disabled={!f.calcula_iva}
            value={f.iva_porcentaje_general ?? ''}
            onChange={(e) => setF((x) => ({ ...x, iva_porcentaje_general: e.target.value }))}
            slotProps={{ htmlInput: { min: 0, max: 100, step: 0.1 } }}
          />
        </SeccionFormulario>
      </Paper>
      <Button type="submit" variant="contained" color="accent" sx={{ mt: 2 }}>Guardar</Button>
    </Box>
  )
}

export function AdminTienda() {
  const { datos, cargando, error, recargar } = useDatos((s) => obtenerTiendaAdmin(s), [])
  const modulo = moduloPorRuta('/admin/tienda')
  return (
    <Box sx={{ maxWidth: 600 }}>
      <EncabezadoModulo icono={modulo?.icono} titulo={modulo?.texto} descripcion={modulo?.descripcion} />
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!datos?.datos} textoVacio="La tienda no está configurada.">
        {datos?.datos && <FormularioTienda inicial={datos.datos} alGuardar={recargar} />}
      </Estado>
    </Box>
  )
}
