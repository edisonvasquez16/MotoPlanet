import { useEffect, useState, useCallback } from 'react'

// Ejecuta una carga asíncrona y expone { datos, cargando, error, recargar }.
// `cargando` se deriva de la clave de la petición vigente, sin setState síncrono en el efecto.
export default function useDatos(cargar, dependencias) {
  const [version, setVersion] = useState(0)
  const [resultado, setResultado] = useState({ clave: null, datos: null, error: null })
  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  const clave = JSON.stringify([...dependencias, version])

  useEffect(() => {
    const control = new AbortController()
    cargar(control.signal)
      .then((datos) => setResultado({ clave, datos, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setResultado({ clave, datos: null, error })
      })
    return () => control.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])

  const vigente = resultado.clave === clave
  return {
    datos: vigente ? resultado.datos : null,
    error: vigente ? resultado.error : null,
    cargando: !vigente,
    recargar,
  }
}
