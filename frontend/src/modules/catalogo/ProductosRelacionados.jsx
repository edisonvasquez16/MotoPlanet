import useDatos from '../../shared/useDatos'
import BloqueDatos from '../../shared/ui/BloqueDatos'
import { EsqueletoGrilla } from '../../shared/ui/Esqueletos'
import { obtenerProductos } from '../../services/publico'
import GrillaProductos from './GrillaProductos'

export default function ProductosRelacionados({ producto }) {
  const categoria = producto.categoria.slug
  const subcategoria = producto.subcategoria?.slug
  const { datos, cargando, error, recargar } = useDatos((signal) => obtenerProductos({ categoria, subcategoria, limite: 5 }, signal), [categoria, subcategoria])
  const lista = (datos?.datos ?? []).filter((p) => p.id !== producto.id).slice(0, 4)
  return (
    <BloqueDatos
      id="relacionados" titulo="También te puede interesar" enlace={subcategoria ? `/${categoria}/${subcategoria}` : `/${categoria}`} textoEnlace={`Ver ${producto.subcategoria?.nombre ?? producto.categoria.nombre}`}
      cargando={cargando} error={error} vacio={!lista.length} onReintentar={recargar} esqueleto={<EsqueletoGrilla cantidad={4} />}
    >
      <GrillaProductos productos={lista} />
    </BloqueDatos>
  )
}
