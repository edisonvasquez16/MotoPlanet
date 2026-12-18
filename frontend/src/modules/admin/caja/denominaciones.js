// Lista fija de denominaciones de pesos colombianos usada en el arqueo de caja. El backend no
// expone un endpoint para esta lista (no vive en una tabla de catálogo, ver
// backend/src/modules/caja/denominaciones.js); se replica aquí la misma lista literal para que
// el conteo por denominación arme el mismo total que el backend recalculará al validar.
export const DENOMINACIONES = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50]
