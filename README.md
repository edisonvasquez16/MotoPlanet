# MotoPlanet Popayán

Catálogo digital (vitrina) de la tienda física de motos y accesorios MotoPlanet en Popayán, Cauca. El sitio es **informativo**: muestra productos con precios en COP, promociones vigentes, eventos locales y datos de la tienda. **No hay checkout, pagos ni cuentas de cliente**; la única acción comercial es abrir WhatsApp con un mensaje prellenado, individual o consolidado desde la lista de consulta ("Mi consulta", guardada en el navegador).

## Stack

| Capa | Tecnología |
| --- | --- |
| Backend | Node.js + Express 5 (JavaScript, CommonJS), `sqlite3`, `bcrypt`, `multer`, `express-rate-limit`, `cookie-parser`, `cors`, `dotenv` |
| Base de datos | SQLite en `backend/data/motoplanet.db`, esquema único en `infra/db/esquema.sql` (aplicado en cada arranque) |
| Frontend | React 19 + Vite + Material UI + React Router (JavaScript, `.jsx`) |
| Imágenes | Archivos en `backend/uploads/`, servidos en `/uploads` |

## Puesta en marcha

```bash
cp .env.example .env            # completar SESSION_SECRET, ADMIN_EMAIL y ADMIN_PASSWORD
npm run install:todo            # instala raíz, backend y frontend
npm run seed                    # esquema + datos de ejemplo + primer administrador
npm run dev                     # API en :3001 y sitio en :5173 (concurrently)
```

Otros scripts: `npm run build` (build del frontend), `npm run lint` (ESLint frontend), `npm --prefix backend test` (pruebas `node --test`).

`npm run seed` es idempotente. Cambia el WhatsApp, dirección y horarios de ejemplo desde `/admin/tienda`.

### Variables de entorno (`.env` en la raíz, ver `.env.example`)

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto de la API (3001) |
| `DB_PATH` | Ruta del archivo SQLite (relativa a `backend/`) |
| `UPLOADS_DIR` | Carpeta de imágenes subidas |
| `CORS_ORIGIN` | Origen permitido del frontend (con credenciales) |
| `SESSION_SECRET` | Secreto HMAC para firmar la cookie de sesión del panel |
| `SESSION_HORAS` | Duración de la sesión |
| `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Primer administrador creado por el seed |
| `VITE_API_URL` | URL de la API usada por el frontend (Vite lee el `.env` de la raíz, `envDir: '..'`). **Vacío (recomendado)** = el frontend usa rutas relativas (`''`) y confía en el proxy inverso o en `server.proxy` de Vite en desarrollo. Solo se define con una URL absoluta (p. ej. `https://api.motoplanet.com.co`) si el frontend y el backend se sirven desde **dominios distintos** |
| `NODE_ENV` | `development` por defecto; en `production` el backend exige `CORS_ORIGIN` y `SESSION_SECRET` definidos (falla rápido si faltan) y endurece la cookie de sesión (`secure`) |

`CORS_ORIGIN` acepta una **lista separada por comas** de orígenes permitidos (por ejemplo `https://shop.motoplanet.com.co,https://admin.motoplanet.com.co`); cada uno se valida de forma exacta contra el encabezado `Origin`.

## Producción

`npm run prod` ejecuta, en secuencia:

1. `npm --prefix frontend run build` → genera los estáticos en `frontend/dist`.
2. `npm --prefix backend run start:prod` → arranca la API con `NODE_ENV=production` (queda en foreground).

**Importante:** este comando **no reemplaza un proxy inverso ni un servidor web**. Node solo sirve la API (`/api/*`, `/uploads/*`); no hay ningún servidor estático integrado que publique `frontend/dist`. En el servidor de producción es necesario configurar Nginx (u otro proxy/servidor web) para:

- Servir los archivos estáticos de `frontend/dist` en `/`.
- Enrutar `/api/*` y `/uploads/*` hacia `http://127.0.0.1:<PORT del backend>` (`proxy_pass`).
- Atender el dominio `https://shop.motoplanet.com.co` (TLS, cabeceras, etc.).

Ejemplo de referencia (no se ejecuta solo, ver `deploy/nginx.conf.example`):

```nginx
# Ejemplo ilustrativo — adaptar rutas, dominio y puerto reales antes de usar.
server {
    listen 443 ssl;
    server_name shop.motoplanet.com.co;

    root /var/www/motoplanet/frontend/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:3001;
    }

    location / {
        try_files $uri /index.html;
    }
}
```

**Windows:** el script `start:prod` del backend usa la sintaxis `NODE_ENV=production node src/server.js`, que **no funciona en `cmd.exe`**. En Windows usa PowerShell (`$env:NODE_ENV='production'; node src/server.js`) o ejecuta el proyecto desde WSL/bash.

## Arquitectura

```mermaid
flowchart LR
  U[Visitante] -->|navega| F[Frontend React + MUI :5173]
  A[Administrador / Vendedor] -->|/admin| F
  F -->|GET /api/*| B[API Express :3001]
  F -->|/api/admin/* + cookie mp_sesion| B
  B --> DB[(SQLite backend/data)]
  B --> UP[/uploads imágenes/]
  F -->|Consultar por WhatsApp| W[wa.me/numero?text=...]
```

### Backend (`backend/src`)

```
config/entorno.js        Lectura y validación de variables de entorno
infra/db/                conexion.js (helpers promisificados), iniciar.js (aplica esquema.sql),
                         seed.js, datos-semilla.js, esquema.sql
shared/                  errores (ErrorApi), middleware (404 y manejador JSON),
                         validacion, precios (precio efectivo), tallas
modules/
  catalogo/              /api/productos: rutas → servicio → repositorio (filtros, facetas, detalle)
  categorias/            /api/categorias
  marcas/                /api/marcas
  promociones/           /api/promociones (solo vigentes)
  eventos/               /api/eventos
  tienda/                /api/tienda (fila única)
  admin/                 auth (login/logout/yo), sesion (cookie firmada, roles),
                         crud.js + recursos.js (CRUD genérico), imagenes.rutas.js
app.js                   Composición de Express; server.js arranca el servidor
```

Flujo de una petición: `app.js` (CORS con credenciales, JSON ≤100 kB, cookies) → router del módulo → servicio → repositorio con **SQL parametrizado** → respuesta `{ datos }`. Cualquier `ErrorApi` termina en el manejador central con formato `{ "error": "mensaje", "codigo": "CODIGO" }`.

**Modelo de datos** (ver `infra/db/esquema.sql`): `categorias`, `marcas`, `productos`, `producto_imagenes`, `producto_variantes` (una fila por talla, con `precio` y `disponible` opcionales que, si son `NULL`, toman el valor del producto; un producto sin variantes no maneja talla), `promociones`, `producto_promocion` (N:M), `eventos`, `tienda` (una sola fila con WhatsApp, dirección, horarios y contacto), `roles`, `usuarios_admin`. Los precios se guardan como enteros en COP. `contactos.estado` es un enum de 6 valores: `NUEVA`, `EN_ATENCION` (transición manual libre entre ambas), `COTIZADA` (automático al agregar el primer producto cotizado), `VENTA_CONCRETADA` (automático al confirmarse una venta asociada), `NO_CONCRETADA` y `CANCELADA` (cierre manual desde `NUEVA`/`EN_ATENCION`/`COTIZADA`); `COTIZADA` y `VENTA_CONCRETADA` nunca se alcanzan por transición manual. `contacto_productos` (ítems cotizados de un contacto) agrega `cantidad` (entero, default 1) y `precio_unitario` (entero en COP, nullable; solo lo fija el vendedor/administrador desde el panel, nunca el público).

**Precio efectivo**: si un producto tiene promociones vigentes se calcula el menor precio entre ellas (`porcentaje` o `precio fijo`), ver `shared/precios.js`. Los filtros `precioMin`/`precioMax` y el orden por precio usan este valor. `Descuentos` = productos con promoción vigente (no es categoría).

**Seguridad del panel**:
- Cookie `mp_sesion` `httpOnly`, `sameSite=lax`, `secure` en producción, firmada con HMAC-SHA256 y comparada en tiempo constante.
- En cada petición se revalida el usuario en BD (respeta desactivaciones y cambios de rol).
- Roles: `administrador` tiene acceso completo (catálogo, contenido, tienda, usuarios y BD); `vendedor` solo consulta el catálogo (categorías, subcategorías, marcas, colores, guías de tallas, productos) y opera el área comercial (inventario, contactos, ventas, medios de pago, dashboard comercial, caja y créditos), con las acciones sensibles (ajustes de stock, anulaciones, devoluciones, estado de contactos) restringidas dentro de cada módulo.
- Desde `AdminContactos` (panel), el botón "Convertir en venta" navega a `/admin/ventas/nueva?contactoId=<id>`; `NuevaVenta` detecta ese parámetro y precarga el cliente y el carrito con la cotización del contacto (productos, cantidades y precios ya fijados), reutilizando el flujo completo de venta (inventario, IVA, pagos, créditos) sin lógica duplicada. Un contacto puede tener varias ventas/cotizaciones a lo largo del tiempo.
- Login con límite de intentos (`express-rate-limit`), contraseñas con `bcrypt`.
- Subida de imágenes con `multer`: solo JPG/PNG/WebP, tamaño máximo, nombre aleatorio (UUID) y verificación de la firma binaria del archivo.

### Frontend (`frontend/src`)

```
app/            router.jsx (rutas), Layout.jsx (cabecera + menú + pie), Pie.jsx
theme/tema.js   Tema MUI de la marca
services/       apiClient.js (fetch con credenciales y errores), publico.js (endpoints públicos)
shared/         useDatos (carga con estados), Estados (cargando/vacío/error), formato (COP es-CO),
                producto.js, ui/ (Insignia, SeccionTitulo, ImagenProducto, Esqueletos, BloqueDatos, GrillaAdaptable)
modules/
  navegacion/   secciones.js (las 9 secciones), MenuPrincipal, BuscadorCabecera
  home/         PaginaHome, HeroSlider, BloqueProductos
  catalogo/     PaginaCatalogo (único módulo parametrizado), PanelFiltros, ChipsFiltros,
                useFiltrosUrl, GrillaProductos, TarjetaProducto, PaginaProducto, Galería, Relacionados
  promociones/  BannerPromociones
  eventos/      ListaEventos
  tienda/       TiendaContext + useTienda (datos de /api/tienda para toda la app), InfoTienda
  whatsapp/     whatsapp.js (enlaces y mensajes, incluido el consolidado mensajeConsulta), BotonWhatsApp
  consulta/     Lista de consulta: consultaEstado.js (lógica pura), ConsultaContext + useConsulta (localStorage),
                BotonAgregarConsulta, DialogoTalla, PanelConsulta (Drawer), PaginaConsulta (/consulta), IndicadorConsulta
  admin/        rutasAdmin (lazy), login, layout, TablaCrud genérica, GaleriaImagenes, sesión
```

## Funcionamiento del sitio público

- **Menú** (exactamente 9 secciones, en orden): Cascos, Chaquetas, Guantes, Botas, Intercom, Monotrajes, Accesorios, Protecciones, Descuentos (`/cascos` … `/descuentos`). Todas renderizan `PaginaCatalogo` mediante la ruta dinámica `/:seccion`; `/descuentos` consulta `enPromocion=true`.
- **Rutas fijas**: `/` (home con hero, destacados, promociones y eventos), `/producto/:slug` (detalle con galería, tallas, precio y relacionados), `/buscar?q=…` (mismo catálogo sin categoría), `/consulta` (lista de consulta), `/admin/*`. Rutas desconocidas redirigen a `/`.
- **Filtros en la URL** (compartibles): `q`, `marca` (slugs), `talla`, `disponible=true|false`, `precioMin`, `precioMax`, `orden=nombre|precio_asc|precio_desc|recientes`, `pagina`. Panel lateral en escritorio y Drawer inferior en móvil, chips de filtros activos y paginación. Las facetas salen de `/api/productos/filtros`.
- **WhatsApp**: el número se toma de la tabla `tienda` (nunca hardcodeado), se normaliza con prefijo `57` y se genera `https://wa.me/<numero>?text=<mensaje>` con `encodeURIComponent`. Hay mensajes para producto (nombre, marca, referencia, talla, precio COP y URL), promoción y evento.
- **Lista de consulta ("Mi consulta")**: cada tarjeta tiene dos íconos, WhatsApp (consulta individual) y carrito (agregar a la consulta). Si el producto tiene variantes, se abre un diálogo que obliga a elegir talla. Misma talla suma cantidad y talla distinta crea otra línea; al cambiar a una talla ya presente, las líneas se fusionan (1–20 unidades por línea, máximo 30 líneas). La lista vive solo en el navegador (`localStorage`, clave `motoplanet.consulta.v1`): guarda solo `slug`, `varianteId`, `talla` y `cantidad`, y precios, nombres e imágenes se vuelven a pedir con `GET /api/productos?slugs=…`, así que un cambio de precio o una promoción vencida se reflejan al abrir el panel. Los productos sin precio no suman al total (se muestra "Precio a consultar" y una nota). El total es un **valor estimado de referencia**. "Enviar consulta por WhatsApp" arma un único mensaje; si la URL supera ~1800 caracteres codificados, se trunca con "… y N productos más". Después de enviar se pregunta si se quiere vaciar la lista. No hay backend de carrito, pagos ni órdenes.
- **Sistema visual**: rojo MotoPlanet como único color de acción, carbón/blanco como neutros, ámbar solo para "Nuevo", verde solo para WhatsApp; escala de 8px, foco visible y respeto de `prefers-reduced-motion`. Precios con `Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })`.

## API

### Pública (solo `GET`)

| Endpoint | Descripción |
| --- | --- |
| `/api/categorias` | Categorías activas |
| `/api/productos` | Listado paginado. Filtros: `categoria`, `enPromocion`, `q`, `destacado`, `marca` (slugs por coma), `talla` (por coma), `disponible`, `precioMin`/`precioMax` (precio efectivo), `orden`, `pagina`, `limite`. `slugs` (por coma, máx. 50) para refrescar la lista de consulta. Cada producto incluye `marca`, `tallas`, `requiereTalla`, `variantes[]` (`id`, `talla`, `precio`, `precioConDescuento`, `disponible`), `esNuevo`, `precioConDescuento` |
| `/api/productos/filtros` | Facetas (marcas, tallas, disponibilidad, rango de precio) según `categoria`/`enPromocion`/`q` |
| `/api/productos/:slug` | Detalle con imágenes, tallas y promociones |
| `/api/marcas` | Marcas |
| `/api/promociones` | Promociones vigentes |
| `/api/eventos` | Eventos en Popayán |
| `/api/tienda` | Datos de la tienda (WhatsApp, dirección, horarios, contacto) |
| `/api/hero-slides` | Slides activos del Hero (orden `posicion, id`). Omite los de referencia nula, borrada o no vigente. Item: `{ id, tipo, titulo, descripcion, imagen, ctaTexto, ctaUrl, duracionSegundos, posicion, referencia }` |

### Administración (`/api/admin`)

| Ruta | Rol |
| --- | --- |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/yo` | público / sesión |
| `GET` `/categorias`, `/marcas`, `/productos` (consulta para el POS interno) | `administrador`, `vendedor` |
| Escritura (`POST`/`PUT`/`DELETE`) `/categorias`, `/marcas`, `/productos` (con `marca_id` y `variantes: [{talla, precio?, disponible?}]`; `tallas: string[]` se acepta por compatibilidad y no toca los precios por talla) | `administrador` |
| CRUD `/promociones`, `/eventos` | `administrador` |
| `GET/POST /productos/:id/imagenes`, `PUT/DELETE /imagenes/:id` | `administrador` |
| `/hero-slides`: `GET /` (con `estadoReferencia` `ok`/`sin_referencia`/`no_vigente` y `nombreReferencia`), `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/estado {activo}`, `PATCH /reordenar {ids}` (todos los ids, sin repetir), `DELETE /:id`, `POST /imagen` (multipart `imagen` → `{datos:{ruta}}`) | `administrador` |
| `POST /contactos/:id/productos` (agrega producto cotizado: `productoId`, `cantidad` opcional, `precioUnitario` opcional, `nota`; dispara el paso automático a `COTIZADA`), `PATCH /contactos/:id/productos/:itemId` (edita cantidad/precio/nota), `DELETE /contactos/:id/productos/:itemId` | `administrador`, `vendedor` |
| `/tienda`, `/usuarios` | `administrador` |
| `DELETE /bd/purgar` (borra datos operativos/transaccionales; conserva categorías/subcategorías, todos los usuarios y roles, y los datos de la empresa con sus sedes), `GET/POST /bd/backups`, `POST /bd/backups/:archivo/restaurar` | `administrador` |

Panel web en `/admin` (login en `/admin/login`); las páginas se cargan en diferido y `tienda`/`usuarios` están protegidas por `SoloAdministrador`.

## Reglas de negocio

- Un único módulo de catálogo para todas las secciones; no se crean módulos por categoría.
- Datos de contacto solo en la tabla `tienda`; secretos solo en `.env`.

## Calidad

- Pruebas backend en `backend/test` (`npm test`): precio efectivo, variantes, contrato de variantes y filtros.
- Pruebas frontend en `frontend/test` (`npm test`, `node --test`): agrupación, totales, rehidratación y mensaje consolidado de la lista de consulta.
- Lint del frontend con ESLint.
- Estándares, instrucciones y agentes de Copilot (`orquestador` → `arquitecto` → `dba` → `back` → `front` → `qa`) en `.github/`.
