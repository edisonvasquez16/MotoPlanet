CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  orden INTEGER NOT NULL DEFAULT 0,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);

CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  nombre TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  referencia TEXT UNIQUE,
  descripcion TEXT,
  precio INTEGER CHECK (precio IS NULL OR precio >= 0),
  disponible INTEGER CHECK (disponible IS NULL OR disponible IN (0, 1)),
  destacado INTEGER NOT NULL DEFAULT 0 CHECK (destacado IN (0, 1)),
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria_id, activo);
CREATE INDEX IF NOT EXISTS idx_productos_nombre ON productos(nombre);
CREATE INDEX IF NOT EXISTS idx_productos_destacado ON productos(destacado);

CREATE TABLE IF NOT EXISTS producto_imagenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  ruta TEXT NOT NULL,
  texto_alt TEXT,
  orden INTEGER NOT NULL DEFAULT 0,
  principal INTEGER NOT NULL DEFAULT 0 CHECK (principal IN (0, 1)),
  UNIQUE (producto_id, ruta)
);
CREATE INDEX IF NOT EXISTS idx_imagenes_producto ON producto_imagenes(producto_id, orden);

CREATE TABLE IF NOT EXISTS promociones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL UNIQUE,
  descripcion TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('porcentaje', 'precio_fijo')),
  valor INTEGER NOT NULL CHECK (valor >= 0),
  condiciones TEXT,
  fecha_inicio TEXT NOT NULL,
  fecha_fin TEXT NOT NULL,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1)),
  destacada INTEGER NOT NULL DEFAULT 0 CHECK (destacada IN (0, 1)),
  CHECK (fecha_fin >= fecha_inicio),
  CHECK (tipo <> 'porcentaje' OR valor <= 100)
);
CREATE INDEX IF NOT EXISTS idx_promociones_vigencia ON promociones(fecha_inicio, fecha_fin);

CREATE TABLE IF NOT EXISTS producto_promocion (
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  promocion_id INTEGER NOT NULL REFERENCES promociones(id) ON DELETE CASCADE,
  PRIMARY KEY (producto_id, promocion_id)
);
CREATE INDEX IF NOT EXISTS idx_producto_promocion_promo ON producto_promocion(promocion_id);

CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  fecha_inicio TEXT NOT NULL,
  fecha_fin TEXT,
  lugar TEXT,
  imagen_url TEXT,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  UNIQUE (titulo, fecha_inicio)
);
CREATE INDEX IF NOT EXISTS idx_eventos_fecha ON eventos(fecha_inicio);

CREATE TABLE IF NOT EXISTS tienda (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nombre TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  telefono TEXT,
  direccion TEXT,
  ciudad TEXT,
  horarios TEXT,
  mapa_url TEXT,
  descripcion TEXT
);

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS usuarios_admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  rol_id INTEGER NOT NULL REFERENCES roles(id),
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
