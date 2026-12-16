import { createContext, useContext } from 'react'

export const ContextoAviso = createContext({ avisar: () => {} })
export const useAviso = () => useContext(ContextoAviso)
