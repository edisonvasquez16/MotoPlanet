ALTER TABLE categorias ADD COLUMN admite_subcategorias INTEGER NOT NULL DEFAULT 0 CHECK (admite_subcategorias IN (0, 1));

CREATE TABLE IF NOT EXISTS subcategorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  nombre TEXT NOT NULL,
  slug TEXT NOT NULL,
  descripcion TEXT,
  orden INTEGER NOT NULL DEFAULT 0,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_subcategorias_nombre ON subcategorias(categoria_id, nombre COLLATE NOCASE);
CREATE UNIQUE INDEX IF NOT EXISTS idx_subcategorias_slug ON subcategorias(categoria_id, slug);

ALTER TABLE productos ADD COLUMN subcategoria_id INTEGER REFERENCES subcategorias(id);
CREATE INDEX IF NOT EXISTS idx_productos_subcategoria ON productos(subcategoria_id);
