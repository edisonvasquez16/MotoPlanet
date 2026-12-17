import { useCallback, useEffect, useMemo, useState } from 'react'
import { Snackbar, Button } from '@mui/material'
import { obtenerProductos } from '../../services/publico'
import { ConsultaContext } from './useConsulta'
import {
  CLAVE_ALMACEN, MAX_LINEAS, claveLinea, agregarLinea, cambiarCantidad, cambiarColorYVariante, eliminarLinea, deserializar,
  resolverLineas, calcularTotales, totalUnidades,
} from './consultaEstado'

const leer = () => {
  try { return deserializar(window.localStorage.getItem(CLAVE_ALMACEN) ?? '[]') } catch { return [] }
}

// Lista de consulta: vive solo en el navegador; los precios se consultan siempre frescos a la API
export function ConsultaProvider({ children }) {
  const [lineas, setLineas] = useState(leer)
  const [panelAbierto, setPanelAbierto] = useState(false)
  const [resultado, setResultado] = useState({ clave: null, productos: [], error: null })
  const [agregados, setAgregados] = useState([])
  const [aviso, setAviso] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    try { window.localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(lineas)) } catch { /* almacenamiento no disponible */ }
  }, [lineas])

  // Sincroniza entre pestañas abiertas
  useEffect(() => {
    const alCambiar = (e) => { if (e.key === CLAVE_ALMACEN) setLineas(deserializar(e.newValue ?? '[]')) }
    window.addEventListener('storage', alCambiar)
    return () => window.removeEventListener('storage', alCambiar)
  }, [])

  const slugs = useMemo(() => [...new Set(lineas.map((l) => l.slug))].sort().join(','), [lineas])

  // Igual que useDatos (cargando derivado de la clave), pero conserva los últimos productos durante el refresco
  const clave = `${slugs}|${version}`
  useEffect(() => {
    if (!slugs) return undefined
    const control = new AbortController()
    obtenerProductos({ slugs, limite: 50 }, control.signal)
      .then((r) => setResultado({ clave, productos: r.datos ?? [], error: null }))
      .catch((e) => { if (e.name !== 'AbortError') setResultado((prev) => ({ ...prev, clave, error: e })) })
    return () => control.abort()
  }, [clave, slugs])
  const cargando = !!slugs && resultado.clave !== clave
  const error = resultado.clave === clave ? resultado.error : null
  const productos = useMemo(() => {
    const frescos = resultado.productos
    return [...frescos, ...agregados.filter((p) => !frescos.some((f) => f.slug === p.slug))]
  }, [resultado.productos, agregados])

  const refrescar = useCallback(() => setVersion((v) => v + 1), [])
  const abrirPanel = useCallback(() => { setPanelAbierto(true); refrescar() }, [refrescar])

  const agregar = useCallback((producto, color = null, variante = null, cantidad = 1) => {
    const linea = { slug: producto.slug, colorId: color?.id ?? null, varianteId: variante?.id ?? null, talla: variante?.talla ?? null }
    const clave = claveLinea(linea)
    if (lineas.length >= MAX_LINEAS && !lineas.some((l) => claveLinea(l) === clave)) {
      setAviso({ texto: `Tu consulta admite máximo ${MAX_LINEAS} productos distintos.` })
      return
    }
    setLineas((ls) => agregarLinea(ls, linea, cantidad))
    setAgregados((ps) => [producto, ...ps.filter((p) => p.slug !== producto.slug)].slice(0, MAX_LINEAS))
    setAviso({ texto: `${producto.nombre}${variante ? ` (talla ${variante.talla})` : ''} agregado` })
  }, [lineas])

  const valor = useMemo(() => {
    const resueltas = resolverLineas(lineas, productos)
    return {
      lineas, resueltas, totales: calcularTotales(resueltas), unidades: totalUnidades(lineas),
      cargando, error,
      panelAbierto, abrirPanel, cerrarPanel: () => setPanelAbierto(false), refrescar,
      agregar,
      cambiarCantidad: (clave, n) => setLineas((ls) => cambiarCantidad(ls, clave, n)),
      cambiarVariante: (clave, color, variante) => setLineas((ls) => cambiarColorYVariante(ls, clave, { colorId: color?.id ?? null, varianteId: variante.id, talla: variante.talla })),
      eliminar: (clave) => setLineas((ls) => eliminarLinea(ls, clave)),
      vaciar: () => setLineas([]),
    }
  }, [lineas, productos, cargando, error, panelAbierto, abrirPanel, refrescar, agregar])

  return (
    <ConsultaContext.Provider value={valor}>
      {children}
      <Snackbar
        open={!!aviso} autoHideDuration={3500} onClose={(_, razon) => { if (razon !== 'clickaway') setAviso(null) }}
        message={aviso?.texto} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        action={aviso && <Button color="primary" size="small" onClick={() => { setAviso(null); abrirPanel() }}>Ver consulta</Button>}
      />
    </ConsultaContext.Provider>
  )
}
