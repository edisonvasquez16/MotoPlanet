const repo = require('./catalogo.repositorio');
const categorias = require('../categorias/categorias.repositorio');
const { aEnteroPositivo, aBooleano, hoyIso } = require('../../shared/validacion');
const { parametroInvalido, noEncontrado } = require('../../shared/errores');
const { compararTallas } = require('../../shared/tallas');
const { calcularPrecioConDescuento } = require('../../shared/precios');

const DIAS_NUEVO = 30;

const lista = (valor, nombre, { max = 20, largo = 10 } = {}) => {
  if (valor === undefined || valor === '') return undefined;
  if (typeof valor !== 'string') throw parametroInvalido(`El parámetro ${nombre} no es válido`);
  const items = [...new Set(valor.split(',').map((x) => x.trim()).filter(Boolean))];
  if (!items.length || items.length > max || items.some((x) => x.length > largo * 6)) {
    throw parametroInvalido(`El parámetro ${nombre} no es válido`);
  }
  return items;
};

const armarProductos = async (filas, hoy) => {
  const ids = filas.map((f) => f.id);
  const [imagenes, promos, variantes, colores] = await Promise.all([
    repo.imagenesDe(ids), repo.promocionesVigentesDe(ids, hoy), repo.variantesDe(ids), repo.coloresDe(ids),
  ]);
  const limiteNuevo = Date.now() - DIAS_NUEVO * 86400000;
  return filas.map((f) => {
    const promociones = promos.filter((p) => p.producto_id === f.id)
      .map((p) => ({ id: p.id, titulo: p.titulo, tipo: p.tipo, valor: p.valor, condiciones: p.condiciones, fechaFin: p.fecha_fin }));
    const imagenesProducto = imagenes.filter((i) => i.producto_id === f.id)
      .map((i) => ({ ruta: i.ruta, textoAlt: i.texto_alt, principal: Boolean(i.principal), colorId: i.producto_color_id ?? null }));
    const coloresProducto = colores.filter((c) => c.producto_id === f.id)
      .sort((a, b) => a.orden - b.orden)
      .map((c) => {
        const propias = variantes.filter((v) => v.producto_color_id === c.id)
          .sort((a, b) => a.orden - b.orden || compararTallas(a.talla, b.talla))
          .map((v) => armarVariante(v, f, promociones));
        return {
          id: c.color_id, productoColorId: c.id, slug: c.color_slug, nombre: c.color_nombre,
          hexReferencia: c.color_hex, referencia: c.referencia,
          variantes: propias,
        };
      });
    const tieneColores = coloresProducto.length > 1 || coloresProducto.some((c) => c.slug !== 'unico');
    // Aplanado de todas las variantes de todos los colores (compatibilidad retro para consumidores
    // que no distinguen color, ej. filtros de talla ya existentes).
    const todasVariantes = coloresProducto.flatMap((c) => c.variantes);
    return {
      id: f.id, slug: f.slug, nombre: f.nombre, referencia: f.referencia, descripcion: f.descripcion,
      marca: f.marca_slug ? { slug: f.marca_slug, nombre: f.marca_nombre } : null,
      tallas: [...new Set(todasVariantes.map((v) => v.talla))],
      requiereTalla: todasVariantes.length > 0,
      variantes: todasVariantes,
      colores: coloresProducto,
      tieneColores,
      esNuevo: Date.parse(`${f.creado_en.replace(' ', 'T')}Z`) >= limiteNuevo,
      categoria: { slug: f.categoria_slug, nombre: f.categoria_nombre },
      subcategoria: f.subcategoria_slug ? { slug: f.subcategoria_slug, nombre: f.subcategoria_nombre } : null,
      precio: f.precio,
      precioConDescuento: calcularPrecioConDescuento(f.precio, promociones),
      disponible: Boolean(f.disponible),
      existencias: f.existencias,
      destacado: Boolean(f.destacado),
      imagenes: imagenesProducto,
      promociones,
    };
  });
};

// Variante: precio NULL hereda el del producto; disponibilidad/existencias son propias de la variante
// (cada variante tiene su propio inventario por sede, ver EXISTENCIAS_VARIANTE)
const armarVariante = (v, producto, promociones) => {
  const precio = v.precio ?? producto.precio;
  return {
    id: v.id, productoColorId: v.producto_color_id, colorId: v.color_id, talla: v.talla, precio,
    precioConDescuento: calcularPrecioConDescuento(precio, promociones),
    disponible: Boolean(v.disponible),
    existencias: v.existencias,
  };
};

const entero = (valor, nombre) => aEnteroPositivo(valor, nombre, { defecto: undefined, min: 0 });

const contexto = async (query, hoy) => {
  const categoria = query.categoria === undefined ? null : await categorias.buscarPorSlug(String(query.categoria));
  if (query.categoria !== undefined && !categoria) throw noEncontrado('La categoría no existe', 'CATEGORIA_NO_ENCONTRADA');
  if (query.subcategoria !== undefined) {
    if (!categoria) throw parametroInvalido('subcategoria requiere el parámetro categoria');
    if (!(await categorias.buscarSubcategoria(categoria.id, String(query.subcategoria)))) {
      throw noEncontrado('La subcategoría no existe', 'SUBCATEGORIA_NO_ENCONTRADA');
    }
  }
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 80) : undefined;
  return { categoriaSlug: query.categoria, subcategoriaSlug: query.subcategoria, q: q || undefined, enPromocion: aBooleano(query.enPromocion, 'enPromocion'), hoy };
};

const consultar = async (query) => {
  const hoy = hoyIso();
  const pagina = aEnteroPositivo(query.pagina, 'pagina', { defecto: 1 });
  const limite = aEnteroPositivo(query.limite, 'limite', { defecto: 12, max: 50 });
  const orden = query.orden === undefined ? 'nombre' : query.orden;
  if (!Object.keys(repo.ORDENES).includes(orden)) throw parametroInvalido('El parámetro orden no es válido');
  const precioMin = entero(query.precioMin, 'precioMin');
  const precioMax = entero(query.precioMax, 'precioMax');
  if (precioMin !== undefined && precioMax !== undefined && precioMin > precioMax) {
    throw parametroInvalido('precioMin no puede ser mayor que precioMax');
  }
  const filtros = {
    ...(await contexto(query, hoy)),
    destacado: aBooleano(query.destacado, 'destacado'),
    marcas: lista(query.marca, 'marca'),
    tallas: lista(query.talla, 'talla'),
    slugs: lista(query.slugs, 'slugs', { max: 50, largo: 30 }),
    disponible: aBooleano(query.disponible, 'disponible'),
    precioMin, precioMax,
    modeloMoto: typeof query.modeloMoto === 'string' ? query.modeloMoto.trim().slice(0, 80) || undefined : undefined,
    modeloCasco: typeof query.modeloCasco === 'string' ? query.modeloCasco.trim().slice(0, 80) || undefined : undefined,
  };
  const total = await repo.contar(filtros);
  const filas = await repo.listarProductos(filtros, { limite, desplazamiento: (pagina - 1) * limite, orden });
  return {
    datos: await armarProductos(filas, hoy),
    paginacion: { pagina, limite, total, totalPaginas: Math.ceil(total / limite) },
  };
};

const filtros = async (query) => {
  const datos = await repo.facetas(await contexto(query, hoyIso()));
  datos.tallas.sort((a, b) => compararTallas(a.talla, b.talla));
  return { datos };
};

const marcasPublicas = async () => ({ datos: await repo.listarMarcasPublicas() });

// Detalle de marca + productos asociados (paginado), reutilizando filtros de catálogo.
const marcaDetalle = async (slug, query) => {
  const marca = await repo.buscarMarcaPorSlug(slug);
  if (!marca) throw noEncontrado('La marca no existe', 'MARCA_NO_ENCONTRADA');
  const { datos, paginacion } = await consultar({ ...query, marca: slug });
  return { datos: { ...marca, productos: datos, paginacion } };
};

const detalle = async (slug) => {
  const fila = await repo.buscarPorSlug(slug);
  if (!fila) throw noEncontrado('El producto no existe', 'PRODUCTO_NO_ENCONTRADO');
  const [producto] = await armarProductos([fila], hoyIso());
  // La guía de tallas solo se resuelve en el detalle (no en listados) para no sobrecargar /api/productos.
  producto.guiaTallas = await repo.guiaTallasDe(fila.guia_tallas_id);
  return { datos: producto };
};

module.exports = { consultar, detalle, filtros, marcasPublicas, marcaDetalle, armarProductos };
