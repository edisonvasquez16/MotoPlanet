// Lista fija de denominaciones válidas en pesos colombianos (billetes y monedas), usada para
// validar el detalle de un arqueo de caja. No vive en una tabla de catálogo (ver esquema.sql).
const DENOMINACIONES = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50];

module.exports = { DENOMINACIONES };
