import useDatos from '../../shared/useDatos'
import { obtenerTienda } from '../../services/publico'
import { TiendaContext } from './useTienda'

export function TiendaProvider({ children }) {
  const { datos, cargando, error } = useDatos((signal) => obtenerTienda(signal), [])
  return <TiendaContext.Provider value={{ tienda: datos?.datos ?? null, cargando, error }}>{children}</TiendaContext.Provider>
}
