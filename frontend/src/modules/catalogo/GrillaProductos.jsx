import GrillaAdaptable from '../../shared/ui/GrillaAdaptable'
import TarjetaProducto from './TarjetaProducto'

// Grilla única de productos (Home, Catálogo y Relacionados); columnas según ancho disponible
export default function GrillaProductos({ productos, conPanel = false }) {
  return (
    <GrillaAdaptable conPanel={conPanel}>
      {productos.map((p) => <TarjetaProducto key={p.id} producto={p} />)}
    </GrillaAdaptable>
  )
}
