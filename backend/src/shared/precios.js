// Precio final según el tipo de promoción; null si el producto no tiene precio
const calcularPrecioConDescuento = (precio, promociones) => {
  if (precio == null || !promociones.length) return null;
  const candidatos = promociones.map((p) =>
    p.tipo === 'porcentaje' ? Math.round(precio * (1 - p.valor / 100)) : p.valor
  );
  return Math.max(0, Math.min(...candidatos));
};

module.exports = { calcularPrecioConDescuento };
