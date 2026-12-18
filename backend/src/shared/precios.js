// Precio final según el tipo de promoción; null si el producto no tiene precio
const calcularPrecioConDescuento = (precio, promociones) => {
  if (precio == null || !promociones.length) return null;
  const candidatos = promociones.map((p) =>
    p.tipo === 'porcentaje' ? Math.round(precio * (1 - p.valor / 100)) : p.valor
  );
  return Math.max(0, Math.min(...candidatos));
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

module.exports = {
  calcularPrecioConDescuento, UMBRAL_MARGEN_BAJO, calcularUtilidad, calcularMargen, calcularPerdidaUnidad,
};
