import { createContext, useContext } from 'react'

export const ConsultaContext = createContext(null)

export const useConsulta = () => {
  const ctx = useContext(ConsultaContext)
  if (!ctx) throw new Error('useConsulta debe usarse dentro de ConsultaProvider')
  return ctx
}
