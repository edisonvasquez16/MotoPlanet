// Si VITE_API_URL no está definida, se usan rutas relativas ('') para que
// funcionen tanto con el proxy de Vite en desarrollo como con un proxy
// inverso (Nginx/Apache) en producción cuando frontend y backend comparten dominio.
const URL_BASE = import.meta.env.VITE_API_URL || ''

export class ErrorApi extends Error {
  constructor(mensaje, estado, codigo) {
    super(mensaje)
    this.estado = estado
    this.codigo = codigo
  }
}

export const urlImagen = (ruta) => (ruta ? (ruta.startsWith('http') ? ruta : `${URL_BASE}${ruta}`) : null)

export async function solicitar(ruta, { metodo = 'GET', cuerpo, formData, signal } = {}) {
  const opciones = { method: metodo, credentials: 'include', signal, headers: {} }
  if (formData) opciones.body = formData
  else if (cuerpo !== undefined) {
    opciones.headers['Content-Type'] = 'application/json'
    opciones.body = JSON.stringify(cuerpo)
  }
  let respuesta
  try {
    respuesta = await fetch(`${URL_BASE}/api${ruta}`, opciones)
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ErrorApi('No se pudo conectar con el servidor', 0, 'SIN_CONEXION')
  }
  if (respuesta.status === 204) return null
  const json = await respuesta.json().catch(() => null)
  if (!respuesta.ok) {
    throw new ErrorApi(json?.error || 'Error inesperado del servidor', respuesta.status, json?.codigo)
  }
  return json
}

export const armarQuery = (params) => {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, v)
  })
  const s = q.toString()
  return s ? `?${s}` : ''
}
