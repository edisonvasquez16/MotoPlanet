-- 004: Hero Slider administrable de la portada.
--
-- Estrategia:
-- * Cada slide tiene un `tipo` y, como máximo, UNA referencia: la columna del propio tipo
--   (promocion_id, producto_id o evento_id). Las demás referencias deben ser NULL (CHECK).
-- * Las FK usan ON DELETE SET NULL: si se borra la entidad, el slide se CONSERVA como
--   "huérfano" (referencia NULL). La API pública lo omite y el panel lo marca como
--   estadoReferencia = 'sin_referencia' para que el editor lo corrija o elimine.
-- * El tipo 'personalizado' no admite referencias y exige `titulo`.
-- * titulo/descripcion/imagen_ruta/cta_* son opcionales en slides con referencia:
--   si son NULL se toman de la entidad (resuelto en el servicio, no aquí).
-- * La vigencia (promoción vencida, evento finalizado, producto inactivo) NO se guarda:
--   se calcula al consultar, igual que en el resto de la API.
-- * Orden público: activo = 1 ORDER BY posicion, id (índice compuesto).
CREATE TABLE IF NOT EXISTS hero_slides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK (tipo IN ('promocion', 'producto', 'evento', 'personalizado')),
  promocion_id INTEGER REFERENCES promociones(id) ON DELETE SET NULL,
  producto_id INTEGER REFERENCES productos(id) ON DELETE SET NULL,
  evento_id INTEGER REFERENCES eventos(id) ON DELETE SET NULL,
  titulo TEXT,
  descripcion TEXT,
  imagen_ruta TEXT,
  cta_texto TEXT,
  cta_url TEXT,
  posicion INTEGER NOT NULL DEFAULT 0 CHECK (posicion >= 0),
  duracion_segundos INTEGER NOT NULL DEFAULT 6 CHECK (duracion_segundos BETWEEN 3 AND 30),
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  -- Coherencia tipo/referencia: solo la columna del propio tipo puede ser no nula
  CHECK (
    (tipo = 'promocion' AND producto_id IS NULL AND evento_id IS NULL) OR
    (tipo = 'producto' AND promocion_id IS NULL AND evento_id IS NULL) OR
    (tipo = 'evento' AND promocion_id IS NULL AND producto_id IS NULL) OR
    (tipo = 'personalizado' AND promocion_id IS NULL AND producto_id IS NULL AND evento_id IS NULL AND titulo IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_hero_slides_orden ON hero_slides(activo, posicion, id);
CREATE INDEX IF NOT EXISTS idx_hero_slides_promocion ON hero_slides(promocion_id);
CREATE INDEX IF NOT EXISTS idx_hero_slides_producto ON hero_slides(producto_id);
CREATE INDEX IF NOT EXISTS idx_hero_slides_evento ON hero_slides(evento_id);

-- Mantiene actualizado_en en cualquier UPDATE que no lo asigne explícitamente
CREATE TRIGGER IF NOT EXISTS trg_hero_slides_actualizado
AFTER UPDATE ON hero_slides
FOR EACH ROW WHEN NEW.actualizado_en = OLD.actualizado_en
BEGIN
  UPDATE hero_slides SET actualizado_en = datetime('now') WHERE id = NEW.id;
END;
