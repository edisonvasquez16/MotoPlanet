// Precio final según el tipo de promoción; null si el producto no tiene precio
const calcularPrecioConDescuento = (precio, promociones) => {
  if (precio == null || !promociones.length) return null;
  const candidatos = promociones.map((p) =>
    p.tipo === 'porcentaje' ? Math.round(precio * (1 - p.valor / 100)) : p.valor
  );
  return Math.max(0, Math.min(...candidatos));
};

// Reparte el precio fijo de una promoción tipo "combo" (`precio_fijo`) entre los productos
// que la componen, de forma PROPORCIONAL al precio base (antes de descuento) de cada uno
// frente a la suma de precios base de todos los integrantes del combo.
//
// Regla de negocio: el precio total publicado del combo debe coincidir EXACTAMENTE con la
// suma de lo que se muestra por producto en la tienda (no se puede repetir el precio fijo
// completo en cada producto, ni dejar que el redondeo descuadre la suma).
//
// `productosDelCombo`: array de { id, precioBase } con TODOS los productos asociados a la
// promoción (no solo los de la página/listado actual ni los cotizados en un contacto puntual).
// `precioFijo`: el valor de la promoción (promociones.valor cuando tipo = 'precio_fijo').
//
// Decisión: los productos sin precioBase (null) no participan del reparto proporcional (no
// hay forma de calcular su proporción sin precio) y conservan su precio normal, sin descuento;
// el precio fijo se reparte íntegramente entre los productos restantes que sí tienen precio.
//
// Redondeo: se calcula el reparto proporcional de todos los productos salvo el último
// (ordenado de forma estable) con Math.round, y al último se le asigna el RESIDUO exacto
// (precioFijo - suma de los anteriores). Así la suma total siempre cuadra exactamente con
// precioFijo, sin arrastrar errores de redondeo acumulados.
const repartirPrecioFijoCombo = (productosDelCombo, precioFijo) => {
  const conPrecio = productosDelCombo.filter((p) => p.precioBase != null);
  const sinPrecio = productosDelCombo.filter((p) => p.precioBase == null);
  const sumaBase = conPrecio.reduce((acc, p) => acc + p.precioBase, 0);
  const reparto = new Map();
  sinPrecio.forEach((p) => reparto.set(p.id, null));
  if (!conPrecio.length || sumaBase <= 0) {
    // Sin información suficiente para repartir: nadie recibe el precio fijo.
    conPrecio.forEach((p) => reparto.set(p.id, null));
    return reparto;
  }
  let acumulado = 0;
  conPrecio.forEach((p, i) => {
    const esUltimo = i === conPrecio.length - 1;
    const valor = esUltimo
      ? precioFijo - acumulado
      : Math.round(precioFijo * (p.precioBase / sumaBase));
    acumulado += valor;
    reparto.set(p.id, valor);
  });
  return reparto;
};

// Umbral porcentual bajo el cual un margen se considera "bajo" y debe alertarse en el panel admin.
const UMBRAL_MARGEN_BAJO = 15;

// Utilidad bruta por unidad = venta - costo. null si falta alguno de los dos valores.
const calcularUtilidad = (costo, venta) => {
  if (costo == null || venta == null) return null;
  return venta - costo;
};

// Margen porcentual sobre el precio de venta = ((venta - costo) / venta) * 100, redondeado a 1 decimal.
// null si falta costo/venta o si venta es 0 (división por cero indefinida matemáticamente).
const calcularMargen = (costo, venta) => {
  if (costo == null || venta == null || venta === 0) return null;
  return Math.round(((venta - costo) / venta) * 1000) / 10;
};

// Pérdida por unidad al vender a un precio promocional = costo - precioPromocional.
// Positivo = pérdida (se vende por debajo del costo); negativo o cero = sigue siendo rentable.
// null si no se conoce el costo.
const calcularPerdidaUnidad = (costo, precioPromocional) => {
  if (costo == null) return null;
  return costo - precioPromocional;
};

// Desglosa el IVA incluido dentro de un precio final (el precio NUNCA se incrementa por IVA).
// IVA = round(precioFinal * (pct / (100 + pct))); base = precioFinal - IVA.
// Si no hay porcentaje de IVA aplicable (null/undefined/0) o no hay precioFinal, no hay IVA.
const calcularDesgloseIva = (precioFinal, porcentajeIva) => {
  if (precioFinal == null) return { iva: 0, base: 0 };
  if (!porcentajeIva) return { iva: 0, base: precioFinal };
  const iva = Math.round(precioFinal * (porcentajeIva / (100 + porcentajeIva)));
  return { iva, base: precioFinal - iva };
};

module.exports = {
  calcularPrecioConDescuento, repartirPrecioFijoCombo, UMBRAL_MARGEN_BAJO, calcularUtilidad, calcularMargen,
  calcularPerdidaUnidad, calcularDesgloseIva,
};
