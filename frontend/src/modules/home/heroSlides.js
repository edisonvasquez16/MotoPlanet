// Lógica pura del Hero Slider (sin React), probada en test/heroSlides.test.js

export const DURACION_MIN = 3
export const DURACION_MAX = 30
export const DURACION_DEFECTO = 6

// Segundos válidos 3..30; valores ausentes o no numéricos → 6
export const normalizarDuracion = (valor) => {
  const n = Number(valor)
  if (valor === null || valor === undefined || valor === '' || !Number.isFinite(n)) return DURACION_DEFECTO
  return Math.min(DURACION_MAX, Math.max(DURACION_MIN, Math.round(n)))
}

// Índice circular (paso +1 / -1 o salto)
export const siguienteIndice = (actual, total, paso = 1) => {
  if (!total || total < 1) return 0
  return (((actual + paso) % total) + total) % total
}

// Ajusta un índice cuando la lista cambia de tamaño
export const ajustarIndice = (indice, total) => (total > 0 && indice >= 0 && indice < total ? indice : 0)

export const esEnlaceExterno = (url) => /^https?:\/\//i.test(String(url ?? '').trim())

// Solo rutas internas que empiezan con '/' (no '//', que sería externo)
export const esRutaInterna = (url) => {
  const u = String(url ?? '').trim()
  return u.startsWith('/') && !u.startsWith('//')
}

// IDs de promociones presentes en el Hero (para no duplicarlas en el banner)
export const idsPromocionesEnSlides = (slides = []) =>
  slides.filter((s) => s?.tipo === 'promocion').map((s) => s.referencia?.id).filter((id) => id != null)

export const TAMANO_MAX_IMAGEN = 3 * 1024 * 1024
export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp']

// Valida un archivo antes de subirlo; devuelve mensaje de error o null
export const validarArchivoImagen = (archivo) => {
  if (!archivo) return 'Selecciona un archivo.'
  if (!TIPOS_IMAGEN.includes(archivo.type)) return 'Formato no permitido: usa JPG, PNG o WebP.'
  if (archivo.size > TAMANO_MAX_IMAGEN) return 'La imagen supera 3 MB.'
  return null
}

// Mueve un elemento de `desde` a `hasta` sin mutar
export const moverElemento = (lista, desde, hasta) => {
  if (desde === hasta || desde < 0 || hasta < 0 || desde >= lista.length || hasta >= lista.length) return lista
  const copia = [...lista]
  const [el] = copia.splice(desde, 1)
  copia.splice(hasta, 0, el)
  return copia
}
