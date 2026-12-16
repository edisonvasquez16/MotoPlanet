import { useState, useCallback, useMemo } from 'react'
import { Snackbar, Alert } from '@mui/material'
import { ContextoAviso } from './useAviso'

export function AvisoProvider({ children }) {
  const [aviso, setAviso] = useState(null)
  const avisar = useCallback((texto, tipo = 'success') => setAviso({ texto, tipo, clave: Date.now() }), [])
  const valor = useMemo(() => ({ avisar }), [avisar])
  return (
    <ContextoAviso.Provider value={valor}>
      {children}
      <Snackbar key={aviso?.clave} open={!!aviso} autoHideDuration={4000} onClose={(_, motivo) => motivo !== 'clickaway' && setAviso(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {aviso ? <Alert severity={aviso.tipo} variant="filled" onClose={() => setAviso(null)}>{aviso.texto}</Alert> : undefined}
      </Snackbar>
    </ContextoAviso.Provider>
  )
}
