-- Esquema completo de la base de datos de MotoPlanet (catálogo sin ventas en línea).
--
-- Este archivo define el estado final y único del esquema (la aplicación inicia siempre
-- desde una base de datos nueva, sin historial de migraciones que aplicar): jerarquía
-- Producto → Color → Talla (variantes), guías de tallas por categoría,
-- inventario por sede, contactos de WhatsApp y registro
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
  precio_venta INTEGER CHECK (precio_venta IS NULL OR precio_venta >= 0),
  -- Costo de adquisición/producción. NUNCA se expone en endpoints públicos (solo panel admin).
  precio_costo INTEGER CHECK (precio_costo IS NULL OR precio_costo >= 0),
  -- En desuso: la disponibilidad ya no se edita manualmente, se deriva de `inventario` (ver catalogo.repositorio.js).
  -- Se conserva la columna para no requerir migración destructiva.
  disponible INTEGER CHECK (disponible IS NULL OR disponible IN (0, 1)),
  destacado INTEGER NOT NULL DEFAULT 0 CHECK (destacado IN (0, 1)),
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  -- Un producto "servicio" (ej. instalación, mantenimiento) no maneja colores, tallas ni inventario: siempre disponible.
  es_servicio INTEGER NOT NULL DEFAULT 0 CHECK (es_servicio IN (0, 1)),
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
  precio_venta INTEGER CHECK (precio_venta IS NULL OR precio_venta >= 0),
  -- Costo de adquisición de esta variante. NULL = hereda el precio_costo del producto.
  precio_costo INTEGER CHECK (precio_costo IS NULL OR precio_costo >= 0),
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
  estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('BORRADOR', 'PENDIENTE_APROBACION', 'APROBADA', 'RECHAZADA', 'ACTIVA', 'FINALIZADA')),
  requiere_autorizacion INTEGER NOT NULL DEFAULT 0 CHECK (requiere_autorizacion IN (0, 1)),
  usuario_creador_id INTEGER REFERENCES usuarios_admin(id),
  CHECK (fecha_fin >= fecha_inicio),
  CHECK (tipo <> 'porcentaje' OR valor <= 100)
);
CREATE INDEX IF NOT EXISTS idx_promociones_vigencia ON promociones(fecha_inicio, fecha_fin);

-- Solicitudes/registros de autorización para promociones que implican vender por debajo del
-- costo (o que requieren aprobación por política de la tienda).
CREATE TABLE IF NOT EXISTS autorizaciones_promocion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  promocion_id INTEGER NOT NULL REFERENCES promociones(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  producto_variante_id INTEGER REFERENCES producto_variantes(id),
  precio_costo_considerado INTEGER NOT NULL CHECK (precio_costo_considerado >= 0),
  precio_venta_habitual INTEGER NOT NULL CHECK (precio_venta_habitual >= 0),
  precio_promocional INTEGER NOT NULL CHECK (precio_promocional >= 0),
  perdida_estimada_unidad INTEGER NOT NULL, -- costo - promocional (positivo = pérdida)
  estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
  usuario_solicitante_id INTEGER REFERENCES usuarios_admin(id),
  usuario_autorizador_id INTEGER REFERENCES usuarios_admin(id),
  motivo TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  resuelto_en TEXT
);
CREATE INDEX IF NOT EXISTS idx_autorizaciones_promocion ON autorizaciones_promocion(promocion_id, estado);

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
-- Columnas nit, razon_social y logo_ruta se agregan de forma idempotente vía ALTER TABLE
-- (ver iniciar.js, SQLite no soporta "ADD COLUMN IF NOT EXISTS"), usadas en comprobantes de venta.
-- Columnas nuevas agregadas de forma idempotente en iniciar.js (ver agregarColumnaSiNoExiste):
--   calcula_iva INTEGER NOT NULL DEFAULT 0 CHECK (calcula_iva IN (0,1)) — activa el cálculo de
--   IVA en la facturación de ventas (desactivado por defecto, no rompe el comportamiento actual).
--   iva_porcentaje_general REAL CHECK (... 0-100) — tarifa general heredable por cada ítem de
--   venta (editable individualmente al confirmar la venta).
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
  ('Sede Calle 4ta', 'Calle 4 # 18-52 - La Esmeralda', 'https://maps.app.goo.gl/JWoXkJSf2LKQ8C9S6', 1),
  ('Sede Autopista', 'Transversal 9 # 1N-223 Local 1 - Autopista', 'https://maps.app.goo.gl/FPMsAMLnWRCko1wz9', 2);

-- Roles y usuarios del panel administrativo (no hay cuentas de clientes/compradores).
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS usuarios_admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  -- "email" es el identificador/nombre de usuario de acceso al panel (texto libre,
  -- ej. "nombre.apellido"); ya no se exige que sea un correo electrónico real.
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  rol_id INTEGER NOT NULL REFERENCES roles(id),
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Asignación de sedes a usuarios del panel (un usuario -vendedor- puede quedar
-- restringido a una o varias sedes; un usuario sin filas aquí no tiene restricción de sede).
CREATE TABLE IF NOT EXISTS usuario_sedes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_admin_id INTEGER NOT NULL REFERENCES usuarios_admin(id) ON DELETE CASCADE,
  sede_id INTEGER NOT NULL REFERENCES sedes(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_sedes_unico ON usuario_sedes(usuario_admin_id, sede_id);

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
-- NOTA (migración de estados, ver plan .specs/plan.contactos-cotizacion-venta.md):
-- el CHECK de `estado` quedó fijado en la definición de columna con los valores históricos
-- ('ABIERTO', 'INCONCLUSO', 'CERRADO') porque SQLite no soporta modificar un CHECK de columna
-- sin recrear la tabla completa. El enum vigente del negocio es ahora:
--   'NUEVA', 'EN_ATENCION', 'COTIZADA', 'VENTA_CONCRETADA', 'NO_CONCRETADA'
-- Esa validación real vive en la capa de aplicación (array `ESTADOS` en
-- `contactos.admin.rutas.js`), igual que ya ocurría con el enum anterior; el CHECK de esta
-- columna queda obsoleto/no restrictivo para los valores nuevos y se mantiene documentado aquí
-- en vez de recrear la tabla. La migración de datos de los valores viejos a los nuevos ocurre
-- de forma idempotente en `iniciar.js` (agregarColumnasNuevas).
CREATE TABLE IF NOT EXISTS contactos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'NUEVA',
  origen TEXT,
  sede_id INTEGER REFERENCES sedes(id),
  observaciones TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_contactos_estado ON contactos(estado, creado_en);
CREATE INDEX IF NOT EXISTS idx_contactos_telefono ON contactos(telefono);

-- Productos/variantes consultados por el contacto.
-- `cantidad`/`precio_unitario` (agregadas vía agregarColumnaSiNoExiste en iniciar.js): permiten
-- tratar el contacto como una cotización real (subtotal/total por ítem). `precio_unitario` es
-- nullable porque el público nunca lo fija; solo el vendedor lo completa durante la atención.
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
-- Nota: `contacto_id` se reutiliza conceptualmente como "cliente_id" (el contacto de WhatsApp
-- asociado a la venta); no se duplica una columna nueva para ese propósito.
-- Columnas de canal/estado/comprobante/anulación/cliente ocasional/snapshots de tienda se
-- agregan de forma idempotente vía ALTER TABLE (ver iniciar.js, SQLite no soporta
-- "ADD COLUMN IF NOT EXISTS"): canal, estado, numero_comprobante, total,
-- cliente_ocasional_nombre, cliente_ocasional_telefono, motivo_anulacion, anulado_por,
-- anulado_en, tienda_nombre_snapshot, tienda_nit_snapshot, tienda_razon_social_snapshot,
-- tienda_direccion_snapshot.
-- Columna `atendido_por_id` (ver iniciar.js, agregada de forma idempotente): usuario que
-- ATENDIÓ comercialmente al cliente en tienda física, que puede ser distinto de
-- `usuario_admin_id` (quien confirma/registra la venta en el sistema, trazabilidad de
-- auditoría que NUNCA cambia). Es opcional/nullable: si no se especifica al confirmar la
-- venta, el frontend puede preseleccionar al usuario actual, pero se permite cambiarla porque
-- en tienda física es común que un vendedor registre una venta atendida por otro compañero.
-- Útil para reportes de comisiones y seguimiento comercial por vendedor.
-- Columna `sesion_caja_id` (ver iniciar.js, agregada de forma idempotente): sesión de caja
-- (jornada abierta) bajo la cual se registró la venta, usada para el arqueo de cierre.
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

-- Columnas nuevas agregadas de forma idempotente vía ALTER TABLE (ver iniciar.js):
--   descuento_unitario INTEGER NOT NULL DEFAULT 0 CHECK (descuento_unitario >= 0)
--   iva_porcentaje REAL CHECK (... 0-100) — tarifa de IVA aplicada a este ítem (hereda la
--   general de tienda al confirmar la venta, editable individualmente); snapshot histórico.
--   base_gravable INTEGER CHECK (base_gravable IS NULL OR base_gravable >= 0) — parte del
--   precio final que no corresponde a IVA (precio_final - iva_valor).
--   iva_valor INTEGER CHECK (iva_valor IS NULL OR iva_valor >= 0) — IVA incluido en el precio
--   final del ítem (no se suma al total; el total de la venta no cambia).
CREATE TABLE IF NOT EXISTS venta_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  producto_color_id INTEGER REFERENCES producto_colores(id),
  producto_variante_id INTEGER REFERENCES producto_variantes(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario INTEGER NOT NULL CHECK (precio_unitario >= 0),
  -- Costo histórico vigente al momento de la venta (inmutable; no se recalcula si cambia precio_costo luego).
  costo_unitario INTEGER CHECK (costo_unitario IS NULL OR costo_unitario >= 0)
);
CREATE INDEX IF NOT EXISTS idx_venta_items_venta ON venta_items(venta_id);

-- Medios de pago aceptados por la tienda (efectivo, transferencia, tarjeta, etc.).
-- Columnas nuevas agregadas de forma idempotente en iniciar.js (ver agregarColumnaSiNoExiste):
--   requiere_referencia INTEGER NOT NULL DEFAULT 0 CHECK (requiere_referencia IN (0, 1))
--   afecta_efectivo INTEGER NOT NULL DEFAULT 1 CHECK (afecta_efectivo IN (0, 1)) — indica si
--   este medio de pago suma/resta al efectivo físico de caja (Efectivo = 1; Transferencia y
--   Tarjeta = 0), usado para calcular el efectivo esperado en el arqueo de caja.
CREATE TABLE IF NOT EXISTS medios_pago (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1))
);

-- Desglose de pago de una venta: una venta puede pagarse con varios medios combinados.
-- Columna nueva agregada de forma idempotente en iniciar.js (ver agregarColumnaSiNoExiste):
--   referencia TEXT (número/código del comprobante bancario; obligatoria cuando el medio
--   de pago tiene requiere_referencia = 1, validado en el servicio, no con CHECK por depender
--   de otra tabla)
CREATE TABLE IF NOT EXISTS venta_pagos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  medio_pago_id INTEGER NOT NULL REFERENCES medios_pago(id),
  valor INTEGER NOT NULL CHECK (valor > 0)
);
CREATE INDEX IF NOT EXISTS idx_venta_pagos_venta ON venta_pagos(venta_id);

-- Contador de consecutivo de comprobante de venta por sede (un número por sede).
CREATE TABLE IF NOT EXISTS contadores_comprobante (
  sede_id INTEGER PRIMARY KEY REFERENCES sedes(id),
  ultimo_numero INTEGER NOT NULL DEFAULT 0
);

-- Devoluciones administrativas sobre una venta ya registrada (no implica reembolso en línea).
CREATE TABLE IF NOT EXISTS devoluciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas(id),
  usuario_admin_id INTEGER NOT NULL REFERENCES usuarios_admin(id),
  motivo TEXT NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Ítems devueltos de una venta, referenciando el ítem original.
CREATE TABLE IF NOT EXISTS devolucion_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  devolucion_id INTEGER NOT NULL REFERENCES devoluciones(id) ON DELETE CASCADE,
  venta_item_id INTEGER NOT NULL REFERENCES venta_items(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0)
);

-- Caja física por sede (puede haber más de una, aunque solo se siembra "Caja principal").
CREATE TABLE IF NOT EXISTS cajas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sede_id INTEGER NOT NULL REFERENCES sedes(id),
  nombre TEXT NOT NULL,
  activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0,1)),
  UNIQUE (sede_id, nombre)
);

-- Jornada de apertura/cierre de una caja (sesión de trabajo donde se registran ventas y
-- movimientos manuales hasta que se cierra con un arqueo).
CREATE TABLE IF NOT EXISTS sesiones_caja (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  caja_id INTEGER NOT NULL REFERENCES cajas(id),
  sede_id INTEGER NOT NULL REFERENCES sedes(id),
  abierto_por_id INTEGER NOT NULL REFERENCES usuarios_admin(id),
  fondo_inicial INTEGER NOT NULL CHECK (fondo_inicial >= 0),
  observaciones_apertura TEXT,
  abierta_en TEXT NOT NULL DEFAULT (datetime('now')),
  estado TEXT NOT NULL CHECK (estado IN ('ABIERTA','CERRADA')) DEFAULT 'ABIERTA',
  cerrado_por_id INTEGER REFERENCES usuarios_admin(id),
  cerrada_en TEXT,
  total_ventas_snapshot INTEGER,
  total_efectivo_snapshot INTEGER,
  total_transferencia_snapshot INTEGER,
  total_tarjeta_snapshot INTEGER,
  total_ingresos_snapshot INTEGER,
  total_retiros_snapshot INTEGER,
  efectivo_esperado_snapshot INTEGER
);
-- `total_addi_snapshot`: columna agregada después del CREATE TABLE original, de forma
-- idempotente vía agregarColumnaSiNoExiste en iniciar.js. Congela al cierre el total pagado
-- con el medio "Addi/Esmiopción", igual que las demás columnas *_snapshot ya definidas arriba.
-- Índice único parcial: barrera real contra dos sesiones ABIERTA simultáneas de la misma caja.
CREATE UNIQUE INDEX IF NOT EXISTS ux_sesiones_caja_abierta ON sesiones_caja(caja_id) WHERE estado = 'ABIERTA';
CREATE INDEX IF NOT EXISTS idx_sesiones_caja_sede ON sesiones_caja(sede_id, estado);

-- Ingresos/retiros manuales de caja (no ventas): inmutables, sin UPDATE/DELETE expuestos.
CREATE TABLE IF NOT EXISTS movimientos_caja (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sesion_caja_id INTEGER NOT NULL REFERENCES sesiones_caja(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('INGRESO','RETIRO')),
  categoria TEXT NOT NULL CHECK (categoria IN ('REINTEGRO','GASTO_OPERATIVO','RETIRO_ADMINISTRATIVO','OTRO')),
  valor INTEGER NOT NULL CHECK (valor > 0),
  descripcion TEXT NOT NULL,
  usuario_admin_id INTEGER NOT NULL REFERENCES usuarios_admin(id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_movimientos_caja_sesion ON movimientos_caja(sesion_caja_id, creado_en);

-- Un arqueo por sesión de caja (se puede recontar antes de cerrar -> UPDATE sobre la misma fila).
CREATE TABLE IF NOT EXISTS arqueos_caja (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sesion_caja_id INTEGER NOT NULL UNIQUE REFERENCES sesiones_caja(id),
  efectivo_esperado INTEGER NOT NULL,
  efectivo_contado INTEGER NOT NULL,
  diferencia INTEGER NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('CUADRADO','SOBRANTE','FALTANTE')),
  observaciones TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Detalle por denominación de un arqueo. La lista fija de denominaciones válidas la define
-- el backend (no SQL): [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50].
CREATE TABLE IF NOT EXISTS arqueo_denominaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  arqueo_id INTEGER NOT NULL REFERENCES arqueos_caja(id) ON DELETE CASCADE,
  denominacion INTEGER NOT NULL,
  cantidad INTEGER NOT NULL CHECK (cantidad >= 0),
  subtotal INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_arqueo_denominaciones_arqueo ON arqueo_denominaciones(arqueo_id);

-- Crédito para canje generado por una devolución (nunca reembolso de dinero en efectivo).
CREATE TABLE IF NOT EXISTS creditos_cliente (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  devolucion_id INTEGER NOT NULL REFERENCES devoluciones(id),
  venta_id INTEGER NOT NULL REFERENCES ventas(id),
  contacto_id INTEGER NOT NULL REFERENCES contactos(id),
  valor INTEGER NOT NULL CHECK (valor > 0),
  valor_disponible INTEGER NOT NULL CHECK (valor_disponible >= 0),
  estado TEXT NOT NULL CHECK (estado IN ('DISPONIBLE','USADO','ANULADO')) DEFAULT 'DISPONIBLE',
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_creditos_cliente_contacto ON creditos_cliente(contacto_id, estado);

-- Desglose de créditos usados como "pago" en una venta nueva.
CREATE TABLE IF NOT EXISTS venta_creditos_aplicados (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  credito_id INTEGER NOT NULL REFERENCES creditos_cliente(id),
  valor_aplicado INTEGER NOT NULL CHECK (valor_aplicado > 0)
);
CREATE INDEX IF NOT EXISTS idx_venta_creditos_aplicados_venta ON venta_creditos_aplicados(venta_id);

-- Borradores del formulario "Nueva venta" (POS interno admin), para que un vendedor pueda
-- guardar el avance, salir a otra sección y continuar luego. Es SOLO un snapshot JSON editable:
-- NUNCA afecta inventario, caja, cartera ni contabilidad, y es completamente independiente de
-- las tablas `ventas`/`venta_items` (el registro retroactivo real de una venta confirmada).
-- `usuario_admin_id`: dueño del borrador, evita que otro usuario lo sobrescriba sin querer.
-- `contacto_id`: trazabilidad opcional con la cotización/consulta de WhatsApp de origen.
-- `datos_json`: snapshot completo del formulario (carrito con producto/color/variante/
-- cantidad/precio/descuento/iva, cliente -contacto o ocasional-, pagos parciales, créditos
-- seleccionados, atendidoPorId, observaciones, etc.), tal como lo maneja NuevaVenta.jsx.
-- Convención al confirmar la venta: el borrador usado se marca `estado = 'DESCARTADO'` (no se
-- elimina, para trazabilidad); la creación de la venta real sigue pasando, sin cambios, por el
-- flujo transaccional existente de POST /api/admin/ventas.
CREATE TABLE IF NOT EXISTS venta_borradores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_admin_id INTEGER NOT NULL REFERENCES usuarios_admin(id),
  sede_id INTEGER REFERENCES sedes(id),
  contacto_id INTEGER REFERENCES contactos(id),
  canal TEXT,
  datos_json TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'BORRADOR' CHECK (estado IN ('BORRADOR', 'DESCARTADO')),
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_venta_borradores_usuario ON venta_borradores(usuario_admin_id);
CREATE INDEX IF NOT EXISTS idx_venta_borradores_sede ON venta_borradores(sede_id);
CREATE INDEX IF NOT EXISTS idx_venta_borradores_estado ON venta_borradores(estado);

-- Siembra base de colores reutilizables (independiente del seed de datos de ejemplo).
INSERT OR IGNORE INTO colores (nombre, slug, hex_referencia) VALUES
  ('Único', 'unico', NULL),
  ('Negro', 'negro', '#000000'),
  ('Blanco', 'blanco', '#FFFFFF'),
  ('Rojo', 'rojo', '#D32F2F'),
  ('Azul', 'azul', '#1565C0'),
  ('Gris', 'gris', '#757575');
