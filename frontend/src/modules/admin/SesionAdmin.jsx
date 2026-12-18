import { useEffect, useState, useCallback } from 'react'
import { Contexto } from './useSesion'
import { sesionActual, login as apiLogin, logout as apiLogout } from './servicioAdmin'

export function SesionProvider({ children }) {
  const [estado, setEstado] = useState({ usuario: null, cargando: true })

  const recargarSesion = useCallback(() => (
    sesionActual()
      .then((r) => setEstado({ usuario: r.datos, cargando: false }))
      .catch(() => setEstado({ usuario: null, cargando: false }))
  ), [])

  useEffect(() => {
    const control = new AbortController()
    sesionActual(control.signal)
      .then((r) => setEstado({ usuario: r.datos, cargando: false }))
      .catch((e) => { if (e.name !== 'AbortError') setEstado({ usuario: null, cargando: false }) })
    return () => control.abort()
  }, [])

  const iniciar = useCallback(async (email, password) => {
    const r = await apiLogin(email, password)
    setEstado({ usuario: r.datos, cargando: false })
  }, [])

  const cerrar = useCallback(async () => {
    await apiLogout().catch(() => {})
    setEstado({ usuario: null, cargando: false })
  }, [])

  return <Contexto.Provider value={{ ...estado, iniciar, cerrar, recargarSesion }}>{children}</Contexto.Provider>
}
