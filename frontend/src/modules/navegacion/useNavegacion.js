import { createContext, useContext } from 'react'
import { SECCIONES } from './secciones'

export const NavegacionContext = createContext({
  secciones: SECCIONES, cargando: false, buscarSeccion: (slug) => SECCIONES.find((s) => s.slug === slug),
})

export const useNavegacion = () => useContext(NavegacionContext)
