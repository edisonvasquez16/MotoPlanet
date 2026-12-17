import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

const lista = (v) => (v ? v.split(',').filter(Boolean) : [])

// Estado de filtros en la URL (query params): q, marca, talla, disponible, precioMin, precioMax, orden, pagina
export default function useFiltrosUrl() {
  const [params, setParams] = useSearchParams()
  const clave = params.toString()

  const filtros = useMemo(() => {
    const p = new URLSearchParams(clave)
    return {
      q: p.get('q') ?? '',
      marca: lista(p.get('marca')),
      talla: lista(p.get('talla')),
      disponible: p.get('disponible') === 'true' || p.get('disponible') === 'false' ? p.get('disponible') : '',
      precioMin: p.get('precioMin') ? Number(p.get('precioMin')) : null,
      precioMax: p.get('precioMax') ? Number(p.get('precioMax')) : null,
      modeloMoto: p.get('modeloMoto') ?? '',
      modeloCasco: p.get('modeloCasco') ?? '',
      orden: p.get('orden') ?? 'nombre',
      pagina: Math.max(1, Math.floor(Number(p.get('pagina'))) || 1),
      // La URL contradice a la UI: `limite` no soportado o `pagina` inválida/redundante
      sucia: p.has('limite') || (p.has('pagina') && p.get('pagina') !== String(Math.max(1, Math.floor(Number(p.get('pagina'))) || 1))) || p.get('pagina') === '1',
    }
  }, [clave])

  // `cambios` admite arreglos (se unen con coma); vacío/null elimina el parámetro. Reinicia la página salvo que se cambie.
  const cambiar = useCallback((cambios, opciones = {}) => {
    setParams((previo) => {
      const nuevo = new URLSearchParams(previo)
      Object.entries(cambios).forEach(([k, v]) => {
        const valor = Array.isArray(v) ? v.join(',') : v
        if (valor === '' || valor == null || (k === 'orden' && valor === 'nombre') || (k === 'pagina' && Number(valor) === 1)) nuevo.delete(k)
        else nuevo.set(k, String(valor))
      })
      if (!('pagina' in cambios)) nuevo.delete('pagina')
      return nuevo
    }, opciones)
  }, [setParams])

  const limpiar = useCallback(() => cambiar({ marca: [], talla: [], disponible: '', precioMin: null, precioMax: null, modeloMoto: '', modeloCasco: '' }), [cambiar])

  const hayFiltros = filtros.marca.length > 0 || filtros.talla.length > 0 || filtros.disponible !== '' ||
    filtros.precioMin != null || filtros.precioMax != null || filtros.modeloMoto !== '' || filtros.modeloCasco !== ''

  return { filtros, cambiar, limpiar, hayFiltros }
}
