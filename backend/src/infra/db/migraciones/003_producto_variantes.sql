-- Variantes por talla: precio y disponibilidad opcionales (NULL = hereda del producto).
-- Un producto sin variantes no maneja talla. Reemplaza a producto_tallas conservando sus datos.
CREATE TABLE IF NOT EXISTS producto_variantes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  talla TEXT NOT NULL CHECK (length(trim(talla)) BETWEEN 1 AND 10),
  precio INTEGER CHECK (precio IS NULL OR precio >= 0),
  disponible INTEGER CHECK (disponible IS NULL OR disponible IN (0, 1)),
  orden INTEGER NOT NULL DEFAULT 0,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1)),
  UNIQUE (producto_id, talla)
);
CREATE INDEX IF NOT EXISTS idx_variantes_producto ON producto_variantes(producto_id, activa, orden);
CREATE INDEX IF NOT EXISTS idx_variantes_talla ON producto_variantes(talla);

INSERT OR IGNORE INTO producto_variantes (producto_id, talla)
  SELECT producto_id, UPPER(TRIM(talla)) FROM producto_tallas ORDER BY producto_id, rowid;

DROP TABLE IF EXISTS producto_tallas;
