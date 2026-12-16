// Orden lógico de tallas: letras (XS<S<M<L<XL<XXL), luego numéricas ascendentes
const ORDEN_LETRAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const clavTalla = (t) => {
  const i = ORDEN_LETRAS.indexOf(t.toUpperCase());
  if (i >= 0) return [0, i, t];
  if (/^\d+(\.\d+)?$/.test(t)) return [1, Number(t), t];
  return [2, 0, t];
};
const compararTallas = (a, b) => {
  const x = clavTalla(a); const y = clavTalla(b);
  return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]);
};
module.exports = { compararTallas };
