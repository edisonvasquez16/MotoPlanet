-- Esquema completo de la base de datos de MotoPlanet (catálogo sin ventas en línea).
--
-- Este archivo define el estado final y único del esquema (la aplicación inicia siempre
-- desde una base de datos nueva, sin historial de migraciones que aplicar): jerarquía
-- Producto → Color → Talla (variantes), guías de tallas por categoría, modelos de
-- moto/casco con compatibilidad, inventario por sede, contactos de WhatsApp y registro
-- administrativo retroactivo de ventas. No hay carritos, pagos ni checkout en línea.
--
-- Todas las sentencias usan CREATE TABLE/INDEX IF NOT EXISTS e INSERT OR IGNORE, por lo que
-- este archivo es idempotente y se puede (y debe) ejecutar en cada arranque del servidor.

-- Catálogo de categorías principales (Cascos, Indumentaria, Accesorios, etc.)
CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  orden INTEGER NOT NULL DEFAULT 0,
  admite_subcategorias INTEGER NOT NULL DEFAULT 0 CHECK (admite_subcategorias IN (0, 1)),
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);

-- Subcategorías anidadas bajo una categoría (opcional; solo si admite_subcategorias = 1)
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

-- Marcas comerciales, de motos y/o de cascos. `tipos` es texto separado por comas con los
-- usos aplicables: 'producto' (marca vendida en tienda), 'moto', 'casco'. Una marca puede
-- tener varios tipos a la vez (filtrable con LIKE en el admin).
CREATE TABLE IF NOT EXISTS marcas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  logo_ruta TEXT,
  descripcion TEXT,
  tipos TEXT NOT NULL DEFAULT 'producto',
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);

-- Guías de tallas por marca, ligadas opcionalmente a una categoría del catálogo (select en el
-- admin; NULL = guía genérica no ligada a una categoría concreta). Filas flexibles
-- (talla/medida_1/medida_2/equivalencia) para distintos tipos de medición.
CREATE TABLE IF NOT EXISTS guias_tallas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  marca_id INTEGER NOT NULL REFERENCES marcas(id),
  nombre TEXT NOT NULL,
  categoria_id INTEGER REFERENCES categorias(id),
  unidad TEXT,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);
CREATE INDEX IF NOT EXISTS idx_guias_tallas_marca ON guias_tallas(marca_id, activa);
CREATE INDEX IF NOT EXISTS idx_guias_tallas_categoria ON guias_tallas(categoria_id);

CREATE TABLE IF NOT EXISTS guia_tallas_filas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guia_id INTEGER NOT NULL REFERENCES guias_tallas(id) ON DELETE CASCADE,
  talla TEXT NOT NULL,
  medida_1 TEXT,
  medida_2 TEXT,
  equivalencia TEXT,
  orden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_guia_tallas_filas_guia ON guia_tallas_filas(guia_id, orden);

-- Productos del catálogo (sin stock/carrito; el detalle de disponibilidad vive en inventario).
CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  subcategoria_id INTEGER REFERENCES subcategorias(id),
  marca_id INTEGER REFERENCES marcas(id),
  guia_tallas_id INTEGER REFERENCES guias_tallas(id),
  nombre TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  referencia TEXT UNIQUE,
  descripcion TEXT,
  precio INTEGER CHECK (precio IS NULL OR precio >= 0),
  -- En desuso: la disponibilidad ya no se edita manualmente, se deriva de `inventario` (ver catalogo.repositorio.js).
  -- Se conserva la columna para no requerir migración destructiva.
  disponible INTEGER CHECK (disponible IS NULL OR disponible IN (0, 1)),
  destacado INTEGER NOT NULL DEFAULT 0 CHECK (destacado IN (0, 1)),
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria_id, activo);
CREATE INDEX IF NOT EXISTS idx_productos_nombre ON productos(nombre);
CREATE INDEX IF NOT EXISTS idx_productos_destacado ON productos(destacado);
CREATE INDEX IF NOT EXISTS idx_productos_marca ON productos(marca_id);
CREATE INDEX IF NOT EXISTS idx_productos_subcategoria ON productos(subcategoria_id);
CREATE INDEX IF NOT EXISTS idx_productos_guia_tallas ON productos(guia_tallas_id);

-- Catálogo reutilizable de colores (no por marca; evita duplicar "Negro" N veces).
-- 'Único' es el color implícito para productos que no varían de color.
CREATE TABLE IF NOT EXISTS colores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  hex_referencia TEXT
);

-- Jerarquía Producto → Color → Talla. Nivel intermedio: una fila por color de un producto.
-- Los productos que no varían de color usan el color implícito "Único".
CREATE TABLE IF NOT EXISTS producto_colores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  color_id INTEGER NOT NULL REFERENCES colores(id),
  referencia TEXT,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  orden INTEGER NOT NULL DEFAULT 0,
  UNIQUE (producto_id, color_id)
);
CREATE INDEX IF NOT EXISTS idx_producto_colores_producto ON producto_colores(producto_id, activo, orden);
CREATE INDEX IF NOT EXISTS idx_producto_colores_color ON producto_colores(color_id);

-- Variantes por color+talla: precio opcional (NULL = hereda del producto). La disponibilidad ya no
-- se edita manualmente (columna en desuso, se conserva por compatibilidad): se deriva de `inventario`.
CREATE TABLE IF NOT EXISTS producto_variantes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_color_id INTEGER NOT NULL REFERENCES producto_colores(id) ON DELETE CASCADE,
  talla TEXT NOT NULL CHECK (length(trim(talla)) BETWEEN 1 AND 10),
  precio INTEGER CHECK (precio IS NULL OR precio >= 0),
  disponible INTEGER CHECK (disponible IS NULL OR disponible IN (0, 1)),
  orden INTEGER NOT NULL DEFAULT 0,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1)),
  UNIQUE (producto_color_id, talla)
);
CREATE INDEX IF NOT EXISTS idx_variantes_producto ON producto_variantes(producto_color_id, activa, orden);
CREATE INDEX IF NOT EXISTS idx_variantes_talla ON producto_variantes(talla);

-- Imágenes por producto o por color: NULL en producto_color_id = imagen general del producto;
-- con valor = imagen específica del color.
CREATE TABLE IF NOT EXISTS producto_imagenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  producto_color_id INTEGER REFERENCES producto_colores(id) ON DELETE CASCADE,
  ruta TEXT NOT NULL,
  texto_alt TEXT,
  orden INTEGER NOT NULL DEFAULT 0,
  principal INTEGER NOT NULL DEFAULT 0 CHECK (principal IN (0, 1)),
  UNIQUE (producto_id, ruta)
);
CREATE INDEX IF NOT EXISTS idx_imagenes_producto ON producto_imagenes(producto_id, orden);
CREATE INDEX IF NOT EXISTS idx_imagenes_color ON producto_imagenes(producto_color_id);

-- Promociones y su relación con productos específicos.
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

-- Eventos de la tienda en Popayán (lanzamientos, ferias, etc.)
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

-- Datos generales de la tienda (fila única: id = 1).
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

-- Sedes físicas de la tienda en Popayán.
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

-- Roles y usuarios del panel administrativo (no hay cuentas de clientes/compradores).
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

-- Hero Slider administrable de la portada.
--
-- Cada slide tiene un `tipo` y, como máximo, UNA referencia: la columna del propio tipo
-- (promocion_id, producto_id o evento_id). Las FK usan ON DELETE SET NULL: si se borra la
-- entidad, el slide se conserva como "huérfano" (referencia NULL); la API pública lo omite.
-- El tipo 'personalizado' no admite referencias y exige `titulo`.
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

-- Modelos de moto/casco y compatibilidad de accesorios/repuestos. Se reutiliza la tabla
-- `marcas` genérica (campo `tipos`) en vez de tablas de marcas separadas por tipo; el admin
-- filtra por `tipos LIKE '%moto%'`/`'%casco%'`.
CREATE TABLE IF NOT EXISTS modelos_moto (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  marca_id INTEGER NOT NULL REFERENCES marcas(id),
  nombre TEXT NOT NULL,
  slug TEXT NOT NULL,
  anio_inicio INTEGER,
  anio_fin INTEGER,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  UNIQUE (marca_id, nombre)
);
CREATE INDEX IF NOT EXISTS idx_modelos_moto_marca ON modelos_moto(marca_id, activo);

CREATE TABLE IF NOT EXISTS modelos_casco (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  marca_id INTEGER NOT NULL REFERENCES marcas(id),
  nombre TEXT NOT NULL,
  slug TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  UNIQUE (marca_id, nombre)
);
CREATE INDEX IF NOT EXISTS idx_modelos_casco_marca ON modelos_casco(marca_id, activo);

CREATE TABLE IF NOT EXISTS producto_compatibilidad_moto (
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  modelo_moto_id INTEGER NOT NULL REFERENCES modelos_moto(id) ON DELETE CASCADE,
  PRIMARY KEY (producto_id, modelo_moto_id)
);
CREATE INDEX IF NOT EXISTS idx_compat_moto_modelo ON producto_compatibilidad_moto(modelo_moto_id);

CREATE TABLE IF NOT EXISTS producto_compatibilidad_casco (
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
  modelo_casco_id INTEGER NOT NULL REFERENCES modelos_casco(id) ON DELETE CASCADE,
  PRIMARY KEY (producto_id, modelo_casco_id)
);
CREATE INDEX IF NOT EXISTS idx_compat_casco_modelo ON producto_compatibilidad_casco(modelo_casco_id);

-- Inventario por sede, ligado al nivel más específico disponible: variante (color+talla)
-- si existe; si no, color; si no, el producto directo (accesorios sin color/talla).
CREATE TABLE IF NOT EXISTS inventario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sede_id INTEGER NOT NULL REFERENCES sedes(id),
  producto_color_id INTEGER REFERENCES producto_colores(id) ON DELETE CASCADE,
  producto_variante_id INTEGER REFERENCES producto_variantes(id) ON DELETE CASCADE,
  producto_id INTEGER REFERENCES productos(id) ON DELETE CASCADE,
  cantidad INTEGER NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  -- Exactamente una de las 3 referencias debe estar presente (mismo patrón de hero_slides).
  CHECK (
    (producto_variante_id IS NOT NULL AND producto_color_id IS NULL AND producto_id IS NULL) OR
    (producto_color_id IS NOT NULL AND producto_variante_id IS NULL AND producto_id IS NULL) OR
    (producto_id IS NOT NULL AND producto_variante_id IS NULL AND producto_color_id IS NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventario_unico_variante ON inventario(sede_id, producto_variante_id) WHERE producto_variante_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventario_unico_color ON inventario(sede_id, producto_color_id) WHERE producto_color_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventario_unico_producto ON inventario(sede_id, producto_id) WHERE producto_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inventario_sede ON inventario(sede_id);

-- Movimientos: trazabilidad de entradas/salidas/ajustes de inventario.
CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inventario_id INTEGER NOT NULL REFERENCES inventario(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
  cantidad INTEGER NOT NULL,
  motivo TEXT,
  usuario_admin_id INTEGER REFERENCES usuarios_admin(id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_movimientos_inventario ON movimientos_inventario(inventario_id, creado_en);

-- CRM mínimo de contactos de WhatsApp. Registro informativo de consultas/seguimiento;
-- no implica ninguna venta en línea.
CREATE TABLE IF NOT EXISTS contactos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'ABIERTO' CHECK (estado IN ('ABIERTO', 'INCONCLUSO', 'CERRADO')),
  origen TEXT,
  sede_id INTEGER REFERENCES sedes(id),
  observaciones TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_contactos_estado ON contactos(estado, creado_en);
CREATE INDEX IF NOT EXISTS idx_contactos_telefono ON contactos(telefono);

-- Productos/variantes consultados por el contacto.
CREATE TABLE IF NOT EXISTS contacto_productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contacto_id INTEGER NOT NULL REFERENCES contactos(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  producto_color_id INTEGER REFERENCES producto_colores(id),
  producto_variante_id INTEGER REFERENCES producto_variantes(id),
  nota TEXT
);
CREATE INDEX IF NOT EXISTS idx_contacto_productos_contacto ON contacto_productos(contacto_id);

-- Trazabilidad de cambios de estado del contacto.
CREATE TABLE IF NOT EXISTS contacto_historial (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contacto_id INTEGER NOT NULL REFERENCES contactos(id) ON DELETE CASCADE,
  estado_anterior TEXT,
  estado_nuevo TEXT NOT NULL,
  comentario TEXT,
  usuario_admin_id INTEGER REFERENCES usuarios_admin(id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_contacto_historial_contacto ON contacto_historial(contacto_id, creado_en);

-- Registro administrativo retroactivo de ventas ya acordadas por fuera del sitio (tienda
-- física o WhatsApp). NO es un checkout en línea: se crea únicamente desde el panel admin
-- al "confirmar" una venta sobre los ítems ya cotizados en un contacto.
CREATE TABLE IF NOT EXISTS ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contacto_id INTEGER REFERENCES contactos(id),
  fecha TEXT NOT NULL DEFAULT (datetime('now')),
  sede_id INTEGER NOT NULL REFERENCES sedes(id),
  usuario_admin_id INTEGER REFERENCES usuarios_admin(id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ventas_sede ON ventas(sede_id, fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_contacto ON ventas(contacto_id);

CREATE TABLE IF NOT EXISTS venta_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  producto_color_id INTEGER REFERENCES producto_colores(id),
  producto_variante_id INTEGER REFERENCES producto_variantes(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario INTEGER NOT NULL CHECK (precio_unitario >= 0)
);
CREATE INDEX IF NOT EXISTS idx_venta_items_venta ON venta_items(venta_id);

-- Siembra base de colores reutilizables (independiente del seed de datos de ejemplo).
INSERT OR IGNORE INTO colores (nombre, slug, hex_referencia) VALUES
  ('Único', 'unico', NULL),
  ('Negro', 'negro', '#000000'),
  ('Blanco', 'blanco', '#FFFFFF'),
  ('Rojo', 'rojo', '#D32F2F'),
  ('Azul', 'azul', '#1565C0'),
  ('Gris', 'gris', '#757575');
