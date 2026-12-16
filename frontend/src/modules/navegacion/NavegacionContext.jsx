import { useMemo } from 'react'
import useDatos from '../../shared/useDatos'
import { obtenerCategorias } from '../../services/publico'
import { SECCIONES, DESCUENTOS } from './secciones'
import { NavegacionContext } from './useNavegacion'

// Carga una sola vez las categorías con sus subcategorías activas y arma el menú público
export function NavegacionProvider({ children }) {
  const { datos, cargando } = useDatos(
    (signal) => obtenerCategorias({ incluirSubcategorias: true }, signal).catch((e) => { if (e.name === 'AbortError') throw e; return null }),
    [],
  )
  const valor = useMemo(() => {
    const lista = Array.isArray(datos?.datos) ? datos.datos : null
    const secciones = lista
      ? [...lista.map((c) => ({
        slug: c.slug, nombre: c.nombre, tipo: 'categoria',
        subcategorias: (c.subcategorias ?? []).map((s) => ({ slug: s.slug, nombre: s.nombre, descripcion: s.descripcion })),
      })), DESCUENTOS]
      : SECCIONES
    return { secciones, cargando, buscarSeccion: (slug) => secciones.find((s) => s.slug === slug) }
  }, [datos, cargando])
  return <NavegacionContext.Provider value={valor}>{children}</NavegacionContext.Provider>
}
