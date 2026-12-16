CREATE TABLE IF NOT EXISTS marcas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);

ALTER TABLE productos ADD COLUMN marca_id INTEGER REFERENCES marcas(id);
CREATE INDEX IF NOT EXISTS idx_productos_marca ON productos(marca_id);

CREATE TABLE IF NOT EXISTS producto_tallas (
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  talla TEXT NOT NULL,
  PRIMARY KEY (producto_id, talla)
);
CREATE INDEX IF NOT EXISTS idx_producto_tallas_talla ON producto_tallas(talla);
