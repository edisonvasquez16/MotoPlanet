CREATE TABLE IF NOT EXISTS sedes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  direccion TEXT NOT NULL,
  mapa_url TEXT NOT NULL,
  orden INTEGER NOT NULL DEFAULT 0,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sedes_nombre ON sedes(nombre COLLATE NOCASE);

INSERT OR IGNORE INTO sedes (nombre, direccion, mapa_url, orden) VALUES
  ('Sede Calle 4ta', 'Calle 4 # 18-52 (Barrio La Esmeralda)', 'https://maps.app.goo.gl/JWoXkJSf2LKQ8C9S6', 1),
  ('Sede Autopista', 'Transversal 9 # 1N-223 Local 1 (Autopista, al lado del Comando de Policía)', 'https://share.google/ZMuXZJME3edfBDf3w', 2);
