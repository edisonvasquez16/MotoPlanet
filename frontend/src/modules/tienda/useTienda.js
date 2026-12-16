import { createContext, useContext } from 'react'

export const TiendaContext = createContext({ tienda: null, cargando: true, error: null })

export const useTienda = () => useContext(TiendaContext)
