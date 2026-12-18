import { formatearPrecio, formatearFecha } from '../../shared/formato.js'

const normalizarNumero = (numero) => {
  const digitos = String(numero ?? '').replace(/\D/g, '')
  if (!digitos) return null
  return digitos.startsWith('57') && digitos.length > 10 ? digitos : `57${digitos}`
}

export const construirEnlaceWhatsApp = (numero, mensaje) => {
  const n = normalizarNumero(numero)
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(mensaje)}` : null
}

export const mensajeProducto = ({ nombre, marca, referencia, precio, precioConDescuento }, urlProducto, talla, nombreCliente) => {
  const precioFinal = precioConDescuento ?? precio
  return (
    (nombreCliente ? `Hola MotoPlanet, soy ${nombreCliente}. ` : "Hola") +
    `${nombreCliente ? "" : " MotoPlanet"}, quiero consultar por: ${nombre}` +
    (marca?.nombre ? ` de ${marca.nombre}` : "") +
    (referencia ? ` (Ref. ${referencia})` : "") +
    (talla ? ` en talla ${talla}` : "") +
    (precioFinal != null ? ` - ${formatearPrecio(precioFinal)}` : "") +
    `. ¿Está disponible?` +
    (urlProducto ? `\n${urlProducto}` : "")
  );
}

export const mensajePromocion = ({ titulo, fechaFin }, nombreCliente) =>
  (nombreCliente
    ? `Hola MotoPlanet, soy ${nombreCliente}.`
    : "Hola MotoPlanet") +
  `, quiero aprovechar la promoción "${titulo}"` +
  (fechaFin ? ` (vigente hasta ${formatearFecha(fechaFin)})` : "") +
  ". ¿Cómo la puedo obtener?";

export const mensajeEvento = ({ titulo, fechaInicio, lugar }, nombreCliente) =>
  (nombreCliente
    ? `Hola MotoPlanet, soy ${nombreCliente}.`
    : "Hola MotoPlanet") +
  `, quiero confirmar mi asistencia al evento "${titulo}" del ${formatearFecha(fechaInicio)}` +
  (lugar ? ` en ${lugar}` : "") +
  ".";

export const mensajeGeneral = (nombreCliente) =>
  nombreCliente
    ? `Hola MotoPlanet, soy ${nombreCliente}, quiero hacer una consulta.`
    : "Hola MotoPlanet, quiero hacer una consulta.";


// Límite práctico del texto codificado en wa.me (algunos navegadores/apps fallan con URLs muy largas)
export const MAX_TEXTO_CODIFICADO = 1800

const bloqueLinea = (l, i) => {
  const p = l.producto
  const titulo = [p.marca?.nombre, p.nombre].filter(Boolean).join(' ')
  const partes = [`${i + 1}. ${titulo}`]
  if (p.referencia) partes.push(`- Ref.: ${p.referencia}`)
  if (l.colorNombre) partes.push(`- Color: ${l.colorNombre}`)
  if (l.talla) partes.push(`- Talla: ${l.talla}`)
  partes.push(`- Cantidad: ${l.cantidad}`)
  if (l.precioUnitario != null) {
    partes.push(`- Precio unitario de referencia: ${formatearPrecio(l.precioUnitario)}`)
    partes.push(`- Subtotal: ${formatearPrecio(l.subtotal)}`)
  } else {
    partes.push('- Precio: a consultar')
  }
  return partes.join('\n')
}

// Mensaje consolidado de la lista de consulta; si excede el límite, trunca con "… y N productos más"
export const mensajeConsulta = (resueltas, totales, nombreCliente) => {
  const lineas = resueltas.filter((l) => l.estado === 'ok')
  if (!lineas.length) return null
  const encabezado =
    (nombreCliente
      ? `Hola MotoPlanet, soy ${nombreCliente}.`
      : "Hola, MotoPlanet") +
    " Popayán. Quisiera consultar disponibilidad y condiciones comerciales de los siguientes productos:";
  const pie = [
    totales.total != null ? `*Total estimado de referencia: ${formatearPrecio(totales.total)} COP*` : null,
    totales.sinPrecio > 0 ? `(No incluye ${totales.sinPrecio} producto${totales.sinPrecio > 1 ? 's' : ''} con precio a consultar)` : null,
    'Quedo atento a confirmar disponibilidad, precio final y opciones de compra directamente con ustedes.',
    'Este mensaje es una solicitud de información comercial, no una orden de compra.',
  ].filter(Boolean).join('\n')
  const armar = (n) => {
    const restantes = lineas.length - n
    const cuerpo = lineas.slice(0, n).map(bloqueLinea)
    if (restantes > 0) cuerpo.push(`… y ${restantes} producto${restantes > 1 ? 's' : ''} más (se los detallo por este chat).`)
    return `${encabezado}\n\n${cuerpo.join('\n\n')}\n\n${pie}`
  }
  let n = lineas.length
  let texto = armar(n)
  while (n > 1 && encodeURIComponent(texto).length > MAX_TEXTO_CODIFICADO) texto = armar(--n)
  return { texto, incluidos: n, omitidos: lineas.length - n }
}
