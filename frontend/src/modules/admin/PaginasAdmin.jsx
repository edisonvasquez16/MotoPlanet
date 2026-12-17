import { useState } from 'react'
import { Box, Button, TextField, Alert, Autocomplete, Paper } from '@mui/material'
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
import { MODULOS } from './metadatosModulos'
import { construirEnlaceWhatsApp } from '../whatsapp/whatsapp'
import { listarRecurso, obtenerTiendaAdmin, guardarTienda } from './servicioAdmin'
import { solicitar } from '../../services/apiClient'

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

export function AdminMotosModelos() {
  const { datos } = useDatos((s) => listarRecurso('marcas', s), [])
  const marcas = (datos?.datos ?? []).filter((m) => (m.tipos ?? '').split(',').map((t) => t.trim()).includes('moto')).map((m) => ({ valor: m.id, texto: m.nombre }))
  return (
    <TablaCrud recurso="motos-modelos" titulo="Modelos de moto" valoresIniciales={{ activo: 1 }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'marca_id', etiqueta: 'Marca', tipo: 'select', opciones: marcas, requerido: true, enTabla: true, valorTabla: (f) => marcas.find((m) => m.valor === f.marca_id)?.texto},
        { nombre: 'slug', etiqueta: 'Slug (URL)', enTabla: true},
        { nombre: 'anio_inicio', etiqueta: 'Año inicio', tipo: 'numero', enTabla: true },
        { nombre: 'anio_fin', etiqueta: 'Año fin', tipo: 'numero', enTabla: true },
        { nombre: 'activo', etiqueta: 'Activo', tipo: 'booleano', enTabla: true },
      ]} />
  )
}

export function AdminCascosModelos() {
  const { datos } = useDatos((s) => listarRecurso('marcas', s), [])
  const marcas = (datos?.datos ?? []).filter((m) => (m.tipos ?? '').split(',').map((t) => t.trim()).includes('casco')).map((m) => ({ valor: m.id, texto: m.nombre }))
  return (
    <TablaCrud recurso="cascos-modelos" titulo="Modelos de casco" valoresIniciales={{ activo: 1 }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'marca_id', etiqueta: 'Marca', tipo: 'select', opciones: marcas, requerido: true, enTabla: true, valorTabla: (f) => marcas.find((m) => m.valor === f.marca_id)?.texto},
        { nombre: 'slug', etiqueta: 'Slug (URL)', enTabla: true},
        { nombre: 'activo', etiqueta: 'Activo', tipo: 'booleano', enTabla: true },
      ]} />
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
    <TablaCrud recurso="productos" titulo="Productos" valoresIniciales={{ activo: 1, destacado: 0, colores: [] }}
      campos={[
        { nombre: 'id', etiqueta: 'ID', soloLectura: true, enTabla: true },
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
        { nombre: 'guia_tallas_id', etiqueta: 'Guía de tallas', tipo: 'select', opciones: guias},
        { nombre: 'referencia', etiqueta: 'Referencia', enTabla: true },
        { nombre: 'precio', etiqueta: 'Precio (COP)', tipo: 'numero', enTabla: true, ayuda: 'Déjalo vacío para mostrar "Consultar precio"' },
        {
          nombre: 'existencias', etiqueta: 'Existencias', soloLectura: true, enTabla: true,
          ayuda: 'Total consolidado entre sedes; se calcula desde el módulo Inventario',
          valorTabla: (f) => f.existencias > 0 ? f.existencias : 'Agotado',
        },
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'multilinea' },
        { nombre: 'destacado', etiqueta: 'Destacado', tipo: 'booleano' },
        { nombre: 'activo', etiqueta: 'Visible', tipo: 'booleano', enTabla: true },
      ]}
      extra={({ editando, formulario, setFormulario }) => (
        <>
          <EditorColores colores={formulario.colores ?? []} coloresDisponibles={coloresDisponibles} onCambiar={(colores) => setFormulario((f) => ({ ...f, colores }))} />
          {/* Compatibilidad con modelos de moto/casco (Fase 2, §6 del plan): pendiente por prioridad de tiempo
              en favor de colores + guía de tallas, que son los cambios más críticos de este alcance.
              Puede agregarse luego un Autocomplete multi-select sobre /api/motos-modelos y /api/cascos-modelos,
              enviando `modelosMoto`/`modelosCasco` en el cuerpo (el backend ya expone `guardarCompatibilidad`). */}
          {editando?.id
            ? <GaleriaImagenes productoId={editando.id} />
            : <Alert severity="info" sx={{ mt: 2 }}>Guarda el producto para poder subir imágenes.</Alert>}
        </>
      )} />
  )
}

export function AdminPromociones() {
  const { datos } = useDatos((s) => listarRecurso('productos', s), [])
  const productos = datos?.datos ?? []
  return (
    <TablaCrud recurso="promociones" titulo="Promociones" valoresIniciales={{ activa: 1, tipo: 'porcentaje', destacada: 0, productos: [] }}
      preparar={async (base, fila) => {
        if (!fila) return base
        // Los productos asociados no vienen en el listado; se consultan en la API pública
        const j = await solicitar('/promociones?limite=50').catch(() => ({ datos: [] }))
        const publica = j.datos.find((p) => p.id === fila.id)
        return { ...base, productos: publica ? publica.productos.map((p) => p.id) : [] }
      }}
      campos={[
        { nombre: 'titulo', etiqueta: 'Título', requerido: true, enTabla: true },
        { nombre: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, enTabla: true, opciones: [{ valor: 'porcentaje', texto: 'Porcentaje (%)' }, { valor: 'precio_fijo', texto: 'Precio fijo (COP)' }] },
        { nombre: 'valor', etiqueta: 'Valor', tipo: 'numero', requerido: true, enTabla: true },
        { nombre: 'fecha_inicio', etiqueta: 'Inicio', tipo: 'fecha', requerido: true, enTabla: true },
        { nombre: 'fecha_fin', etiqueta: 'Fin', tipo: 'fecha', requerido: true, enTabla: true },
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
      )} />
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

export function AdminUsuarios() {
  return (
    <TablaCrud recurso="usuarios" titulo="Usuarios del panel" valoresIniciales={{ activo: 1, rol: 'editor' }}
      campos={[
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, enTabla: true },
        { nombre: 'email', etiqueta: 'Correo', requerido: true, enTabla: true },
        { nombre: 'rol', etiqueta: 'Rol', tipo: 'select', requerido: true, enTabla: true, opciones: [{ valor: 'administrador', texto: 'Administrador' }, { valor: 'editor', texto: 'Editor' }] },
        { nombre: 'password', etiqueta: 'Contraseña', tipo: 'password', ayuda: 'Mínimo 10 caracteres. Vacía = no cambia (al editar)' },
        { nombre: 'activo', etiqueta: 'Activo', tipo: 'booleano', enTabla: true },
      ]} />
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
        <SeccionFormulario titulo="Ubicación y horarios">
          {campo('ciudad', 'Ciudad')}
          {campo('horarios', 'Horarios')}
          {campo('mapa_url', 'URL del mapa (https://)')}
        </SeccionFormulario>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <SeccionFormulario titulo="Descripción">
          {campo('descripcion', 'Descripción', { multiline: true, minRows: 3 })}
        </SeccionFormulario>
      </Paper>
      <Button type="submit" variant="contained" color="accent" sx={{ mt: 2 }}>Guardar</Button>
    </Box>
  )
}

export function AdminTienda() {
  const { datos, cargando, error, recargar } = useDatos((s) => obtenerTiendaAdmin(s), [])
  return (
    <Box sx={{ maxWidth: 600 }}>
      <EncabezadoModulo icono={MODULOS.find((m) => m.texto === 'Tienda').icono} titulo="Datos de la tienda" descripcion={MODULOS.find((m) => m.texto === 'Tienda').descripcion} />
      <Estado cargando={cargando} error={error} onReintentar={recargar} vacio={!datos?.datos} textoVacio="La tienda no está configurada.">
        {datos?.datos && <FormularioTienda inicial={datos.datos} alGuardar={recargar} />}
      </Estado>
    </Box>
  )
}
