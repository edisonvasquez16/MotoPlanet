const repo = require('./hero.repositorio');
const catalogoRepo = require('../catalogo/catalogo.repositorio');
const { armarProductos } = require('../catalogo/catalogo.servicio');
const { validacion, hoyIso } = require('../../shared/validacion');
const { noEncontrado } = require('../../shared/errores');
const { borrarArchivo } = require('../admin/imagenes.rutas');

const TIPOS = ['promocion', 'producto', 'evento', 'personalizado'];
const COLUMNA_REFERENCIA = { promocion: 'promocion_id', producto: 'producto_id', evento: 'evento_id' };
const DURACION_MIN = 3;
const DURACION_MAX = 30;
const DURACION_DEFECTO = 6;
const MAX = { titulo: 120, descripcion: 300, cta_texto: 40, cta_url: 300 };

const CTA_DEFECTO = {
  promocion: () => ({ texto: 'Ver descuentos', url: '/descuentos' }),
  producto: (p) => ({ texto: 'Ver producto', url: `/producto/${p.slug}` }),
  evento: () => ({ texto: 'Conocer eventos', url: '/#eventos' }),
};

/* ---------------------------- Vigencia ---------------------------- */

const promocionVigente = (p, hoy) => p.activa === 1 && p.fecha_inicio <= hoy && hoy <= p.fecha_fin;
const eventoVigente = (e, hoy) => e.activo === 1 && (e.fecha_fin ?? e.fecha_inicio) >= hoy;
const productoVigente = (p) => p.activo === 1 && p.categoria_activa === 1;

// Carga por lote las entidades referenciadas por los slides (3 consultas como máximo)
const cargarReferencias = async (slides) => {
  const ids = (col) => [...new Set(slides.map((s) => s[col]).filter((x) => x != null))];
  const [promos, eventos, productos] = await Promise.all([
    repo.promocionesPorIds(ids('promocion_id')),
    repo.eventosPorIds(ids('evento_id')),
    repo.productosEstadoPorIds(ids('producto_id')),
  ]);
  const mapa = (filas) => new Map(filas.map((f) => [f.id, f]));
  return { promocion: mapa(promos), evento: mapa(eventos), producto: mapa(productos) };
};

// 'ok' | 'sin_referencia' | 'no_vigente' (personalizado siempre 'ok')
const estadoDe = (slide, refs, hoy) => {
  if (slide.tipo === 'personalizado') return { estado: 'ok', entidad: null };
  const id = slide[COLUMNA_REFERENCIA[slide.tipo]];
  const entidad = id == null ? undefined : refs[slide.tipo].get(id);
  if (!entidad) return { estado: 'sin_referencia', entidad: null };
  const vigente = slide.tipo === 'promocion' ? promocionVigente(entidad, hoy)
    : slide.tipo === 'evento' ? eventoVigente(entidad, hoy) : productoVigente(entidad);
  return { estado: vigente ? 'ok' : 'no_vigente', entidad };
};

/* ---------------------------- Público ---------------------------- */

const imagenPrincipal = (producto) =>
  (producto.imagenes.find((i) => i.principal) || producto.imagenes[0])?.ruta ?? null;

const listarPublico = async () => {
  const hoy = hoyIso();
  const slides = await repo.listarSlides({ soloActivos: true });
  const refs = await cargarReferencias(slides);
  const visibles = slides.map((s) => ({ s, ...estadoDe(s, refs, hoy) })).filter((x) => x.estado === 'ok');

  // Productos armados igual que /api/productos, en lote
  const idsProd = [...new Set(visibles.filter((x) => x.s.tipo === 'producto').map((x) => x.s.producto_id))];
  const productos = new Map((await armarProductos(await catalogoRepo.listarPorIds(idsProd), hoy)).map((p) => [p.id, p]));

  const datos = visibles.map(({ s, entidad }) => {
    let referencia = null;
    let base = { titulo: null, descripcion: null, imagen: null };
    if (s.tipo === 'promocion') {
      referencia = {
        id: entidad.id, titulo: entidad.titulo, descripcion: entidad.descripcion, tipo: entidad.tipo, valor: entidad.valor,
        condiciones: entidad.condiciones, fechaInicio: entidad.fecha_inicio, fechaFin: entidad.fecha_fin,
      };
      base = { titulo: entidad.titulo, descripcion: entidad.descripcion, imagen: null };
    } else if (s.tipo === 'evento') {
      referencia = {
        id: entidad.id, titulo: entidad.titulo, descripcion: entidad.descripcion, fechaInicio: entidad.fecha_inicio,
        fechaFin: entidad.fecha_fin, lugar: entidad.lugar, imagen: entidad.imagen_url,
      };
      base = { titulo: entidad.titulo, descripcion: entidad.descripcion, imagen: entidad.imagen_url };
    } else if (s.tipo === 'producto') {
      referencia = productos.get(s.producto_id);
      base = { titulo: referencia.nombre, descripcion: referencia.descripcion, imagen: imagenPrincipal(referencia) };
    }
    const cta = s.tipo === 'personalizado' ? { texto: null, url: null } : CTA_DEFECTO[s.tipo](referencia);
    return {
      id: s.id,
      tipo: s.tipo,
      titulo: s.titulo ?? base.titulo,
      descripcion: s.descripcion ?? base.descripcion,
      imagen: s.imagen_ruta ?? base.imagen ?? null,
      ctaTexto: s.cta_texto ?? cta.texto,
      ctaUrl: s.cta_url ?? cta.url,
      duracionSegundos: s.duracion_segundos,
      posicion: s.posicion,
      referencia,
    };
  }).filter((x) => x.tipo !== 'producto' || x.referencia);
  return { datos };
};

/* ---------------------------- Validación ---------------------------- */

const vacio = (v) => v === undefined || v === null || v === '';

const texto = (valor, nombre) => {
  if (vacio(valor)) return null;
  if (typeof valor !== 'string') throw validacion(`El campo ${nombre} debe ser texto`);
  const t = valor.trim();
  if (!t) return null;
  if (t.length > MAX[nombre]) throw validacion(`El campo ${nombre} supera ${MAX[nombre]} caracteres`);
  return t;
};

const esHttps = (valor) => {
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' && Boolean(u.hostname);
  } catch { return false; }
};

// Ruta interna ('/...' pero no '//') o URL https://. Rechaza javascript:, http:, data:, etc.
const validarCtaUrl = (valor) => {
  const t = texto(valor, 'cta_url');
  if (t === null) return null;
  if (/\s/.test(t)) throw validacion('El campo cta_url no puede contener espacios');
  if (t.startsWith('/') && !t.startsWith('//') && !t.startsWith('/\\')) return t;
  if (/^https:\/\//i.test(t) && esHttps(t)) return t;
  throw validacion('El campo cta_url debe ser una ruta interna que empiece por "/" o una URL https://');
};

const RUTA_UPLOAD = /^\/uploads\/[A-Za-z0-9][A-Za-z0-9_-]*\.(jpg|jpeg|png|webp)$/i;
const validarImagen = (valor) => {
  if (vacio(valor)) return null;
  if (typeof valor !== 'string' || valor.length > 500) throw validacion('El campo imagen_ruta no es válido');
  const t = valor.trim();
  if (RUTA_UPLOAD.test(t) || (/^https:\/\//i.test(t) && !/\s/.test(t) && esHttps(t))) return t;
  throw validacion('El campo imagen_ruta debe ser /uploads/<archivo> o una URL https://');
};

const entero = (valor, nombre, min, max) => {
  if (!Number.isInteger(valor) || valor < min || valor > max) {
    throw validacion(`El campo ${nombre} debe ser un entero entre ${min} y ${max}`);
  }
  return valor;
};

const activoEstricto = (valor) => {
  if (valor === true || valor === 1) return 1;
  if (valor === false || valor === 0) return 0;
  throw validacion('El campo activo debe ser true o false');
};

// Normaliza el cuerpo; en PUT los campos ausentes conservan el valor actual
const normalizar = async (cuerpo, actual) => {
  const c = cuerpo || {};
  const tomar = (k) => (c[k] !== undefined ? c[k] : actual?.[k]);
  const tipo = tomar('tipo');
  if (!TIPOS.includes(tipo)) throw validacion(`El campo tipo debe ser uno de: ${TIPOS.join(', ')}`);

  const datos = {
    tipo, promocion_id: null, producto_id: null, evento_id: null,
    titulo: texto(tomar('titulo'), 'titulo'),
    descripcion: texto(tomar('descripcion'), 'descripcion'),
    imagen_ruta: validarImagen(tomar('imagen_ruta')),
    cta_texto: texto(tomar('cta_texto'), 'cta_texto'),
    cta_url: validarCtaUrl(tomar('cta_url')),
  };

  if (tipo === 'personalizado') {
    if (!datos.titulo) throw validacion('El campo titulo es obligatorio para un slide personalizado');
    if (!datos.imagen_ruta) throw validacion('El campo imagen_ruta es obligatorio para un slide personalizado');
    if (Boolean(datos.cta_url) !== Boolean(datos.cta_texto)) {
      throw validacion('cta_texto y cta_url deben enviarse juntos');
    }
  } else {
    const col = COLUMNA_REFERENCIA[tipo];
    // Si cambia el tipo, la referencia anterior no aplica
    const ref = c[col] !== undefined ? c[col] : (actual?.tipo === tipo ? actual[col] : undefined);
    if (vacio(ref)) throw validacion(`El campo ${col} es obligatorio para un slide de tipo ${tipo}`);
    if (!Number.isInteger(ref) || ref < 1) throw validacion(`El campo ${col} debe ser un id válido`);
    if (!(await repo.existeReferencia(tipo, ref))) throw validacion(`La referencia ${col}=${ref} no existe`);
    datos[col] = ref;
    if (datos.cta_url && !datos.cta_texto) throw validacion('Si envías cta_url también debes enviar cta_texto');
  }

  const duracion = tomar('duracion_segundos');
  datos.duracion_segundos = vacio(duracion) ? DURACION_DEFECTO : entero(duracion, 'duracion_segundos', DURACION_MIN, DURACION_MAX);
  const posicion = tomar('posicion');
  datos.posicion = vacio(posicion) ? null : entero(posicion, 'posicion', 0, Number.MAX_SAFE_INTEGER);
  const activo = tomar('activo');
  datos.activo = activo === undefined ? 1 : activoEstricto(activo);
  return datos;
};

/* ---------------------------- Admin ---------------------------- */

const enriquecerAdmin = async (slides) => {
  const hoy = hoyIso();
  const refs = await cargarReferencias(slides);
  return slides.map((s) => {
    const { estado, entidad } = estadoDe(s, refs, hoy);
    return { ...s, estadoReferencia: estado, nombreReferencia: entidad ? (entidad.titulo ?? entidad.nombre) : null };
  });
};

const listarAdmin = async () => ({ datos: await enriquecerAdmin(await repo.listarSlides()) });

const obtenerAdmin = async (id) => {
  const fila = await repo.obtenerSlide(id);
  if (!fila) throw noEncontrado('El slide no existe', 'SLIDE_NO_ENCONTRADO');
  const [datos] = await enriquecerAdmin([fila]);
  return { datos };
};

const crear = async (cuerpo) => {
  const datos = await normalizar(cuerpo, null);
  if (datos.posicion === null) datos.posicion = await repo.siguientePosicion();
  return obtenerAdmin(await repo.insertar(datos));
};

const actualizar = async (id, cuerpo) => {
  const actual = await repo.obtenerSlide(id);
  if (!actual) throw noEncontrado('El slide no existe', 'SLIDE_NO_ENCONTRADO');
  const datos = await normalizar(cuerpo, actual);
  if (datos.posicion === null) datos.posicion = actual.posicion;
  await repo.actualizar(id, datos);
  if (actual.imagen_ruta && actual.imagen_ruta !== datos.imagen_ruta) await liberarImagen(actual.imagen_ruta);
  return obtenerAdmin(id);
};

const cambiarEstado = async (id, cuerpo) => {
  if (typeof cuerpo?.activo !== 'boolean') throw validacion('El campo activo debe ser true o false');
  const r = await repo.cambiarEstado(id, cuerpo.activo ? 1 : 0);
  if (!r.cambios) throw noEncontrado('El slide no existe', 'SLIDE_NO_ENCONTRADO');
  return obtenerAdmin(id);
};

const reordenar = async (cuerpo) => {
  const ids = cuerpo?.ids;
  if (!Array.isArray(ids) || ids.some((x) => !Number.isInteger(x) || x < 1)) {
    throw validacion('El campo ids debe ser una lista de ids enteros');
  }
  if (new Set(ids).size !== ids.length) throw validacion('La lista ids no puede tener repetidos');
  const existentes = new Set(await repo.idsExistentes());
  if (ids.length !== existentes.size || ids.some((x) => !existentes.has(x))) {
    throw validacion('La lista ids debe incluir exactamente todos los slides existentes');
  }
  await repo.reordenar(ids);
  return listarAdmin();
};

// Borra el archivo subido solo si ninguna otra fila (slide o imagen de producto) lo usa
const liberarImagen = async (ruta) => {
  if (ruta?.startsWith('/uploads/') && (await repo.usosDeImagen(ruta)) === 0) await borrarArchivo(ruta);
};

const eliminar = async (id) => {
  const actual = await repo.obtenerSlide(id);
  if (!actual) throw noEncontrado('El slide no existe', 'SLIDE_NO_ENCONTRADO');
  await repo.eliminar(id);
  await liberarImagen(actual.imagen_ruta);
};

module.exports = {
  TIPOS, DURACION_MIN, DURACION_MAX, DURACION_DEFECTO,
  listarPublico, listarAdmin, obtenerAdmin, crear, actualizar, cambiarEstado, reordenar, eliminar,
  normalizar, validarCtaUrl,
};
