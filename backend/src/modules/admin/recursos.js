const bcrypt = require('bcrypt');
const { crearCrud, idValido } = require('./crud');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const {
  validacion, textoRequerido, textoOpcional, enteroOpcional, bandera, slugificar, esFechaIso, decimalOpcional,
} = require('../../shared/validacion');
const { Router } = require('express');
const { noEncontrado, ErrorApi } = require('../../shared/errores');
const { recibirImagen, borrarArchivo } = require('./imagenes.rutas');
const {
  UMBRAL_MARGEN_BAJO, calcularUtilidad, calcularMargen, calcularPerdidaUnidad,
} = require('../../shared/precios');
const { requerirRol } = require('./sesion');
const { adminOVendedor, requerirSedeDelContexto } = require('./autorizacion');

const soloAdminCatalogo = requerirRol('administrador');

const categorias = crearCrud({
  tabla: 'categorias',
  columnas: ['nombre', 'slug', 'orden', 'activa', 'admite_subcategorias'],
  orden: 'orden, nombre',
  middlewareEscritura: soloAdminCatalogo,
  normalizar: async (b, actual) => {
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 80);
    const admite = bandera(b.admite_subcategorias, actual?.admite_subcategorias ?? 0);
    if (actual && !admite && (await obtener('SELECT 1 AS hay FROM subcategorias WHERE categoria_id = ?', [actual.id]))) {
      throw new ErrorApi(409, 'CATEGORIA_CON_SUBCATEGORIAS', 'Elimina las subcategorías antes de desactivar esta opción');
    }
    return {
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      orden: enteroOpcional(b.orden, 'orden') ?? actual?.orden ?? 0,
      activa: bandera(b.activa, actual?.activa ?? 1),
      admite_subcategorias: admite,
    };
  },
});

// Una categoría con productos o subcategorías no se elimina: se desactiva para conservarlos
const categoriasAdmin = Router();
categoriasAdmin.delete('/:id', soloAdminCatalogo, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const { productos } = await obtener('SELECT COUNT(*) AS productos FROM productos WHERE categoria_id = ?', [id]);
    const { subs } = await obtener('SELECT COUNT(*) AS subs FROM subcategorias WHERE categoria_id = ?', [id]);
    if (productos || subs) {
      throw new ErrorApi(409, 'CATEGORIA_CON_DATOS',
        `No se puede eliminar: tiene ${productos} producto(s) y ${subs} subcategoría(s). Desactívala (Activa = No) o reasígnalos primero`);
    }
    next();
  } catch (e) { next(e); }
});
categoriasAdmin.use(categorias);

const SELECT_SUBCATEGORIA = `SELECT s.*, c.nombre AS categoria_nombre,
  (SELECT COUNT(*) FROM productos p WHERE p.subcategoria_id = s.id) AS total_productos
  FROM subcategorias s JOIN categorias c ON c.id = s.categoria_id`;

const subcategoriasCrud = crearCrud({
  tabla: 'subcategorias',
  columnas: ['categoria_id', 'nombre', 'slug', 'descripcion', 'orden', 'activa'],
  orden: 'categoria_id, orden, nombre',
  middlewareEscritura: soloAdminCatalogo,
  enriquecer: (fila) => obtener(`${SELECT_SUBCATEGORIA} WHERE s.id = ?`, [fila.id]),
  normalizar: async (b, actual) => {
    const categoriaId = b.categoria_id ?? actual?.categoria_id;
    const categoria = await obtener('SELECT id, admite_subcategorias FROM categorias WHERE id = ?', [categoriaId]);
    if (!categoria) throw validacion('La categoría principal no existe');
    if (!categoria.admite_subcategorias) throw validacion('La categoría principal no admite subcategorías');
    if (actual && categoriaId !== actual.categoria_id && (await obtener('SELECT 1 AS hay FROM productos WHERE subcategoria_id = ?', [actual.id]))) {
      throw new ErrorApi(409, 'SUBCATEGORIA_CON_PRODUCTOS', 'No se puede cambiar de categoría una subcategoría con productos');
    }
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 80);
    const slug = slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })();
    const repetida = await obtener(
      `SELECT id FROM subcategorias WHERE categoria_id = ? AND id != ? AND (nombre = ? COLLATE NOCASE OR slug = ?)`,
      [categoriaId, actual?.id ?? 0, nombre, slug]);
    if (repetida) throw new ErrorApi(409, 'SUBCATEGORIA_DUPLICADA', 'Ya existe una subcategoría con ese nombre en la categoría principal');
    return {
      categoria_id: categoriaId,
      nombre,
      slug,
      descripcion: textoOpcional(b.descripcion === undefined ? actual?.descripcion : b.descripcion, 'descripcion', 300),
      orden: enteroOpcional(b.orden, 'orden') ?? actual?.orden ?? 0,
      activa: bandera(b.activa, actual?.activa ?? 1),
    };
  },
});

// Lista con nombre de categoría y total de productos; el borrado se bloquea si hay productos asociados
const subcategorias = Router();
subcategorias.get('/', async (req, res, next) => {
  try { res.json({ datos: await listar(`${SELECT_SUBCATEGORIA} ORDER BY c.orden, s.orden, s.nombre`) }); } catch (e) { next(e); }
});
subcategorias.delete('/:id', soloAdminCatalogo, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const fila = await obtener('SELECT COUNT(*) AS total FROM productos WHERE subcategoria_id = ?', [id]);
    if (fila.total) throw new ErrorApi(409, 'SUBCATEGORIA_CON_PRODUCTOS', `La subcategoría tiene ${fila.total} producto(s); desactívala o reasígnalos primero`);
    next();
  } catch (e) { next(e); }
});
subcategorias.use(subcategoriasCrud);

const marcas = crearCrud({
  tabla: 'marcas',
  columnas: ['nombre', 'slug', 'activa', 'logo_ruta', 'descripcion', 'tipos'],
  orden: 'nombre',
  middlewareEscritura: soloAdminCatalogo,
  normalizar: (b, actual) => {
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 80);
    const tipos = textoRequerido(b.tipos ?? actual?.tipos ?? 'producto', 'tipos', 50);
    if (!tipos.split(',').every((t) => ['producto', 'moto', 'casco'].includes(t.trim()))) {
      throw validacion('tipos solo admite producto, moto o casco (separados por coma)');
    }
    return {
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      activa: bandera(b.activa, actual?.activa ?? 1),
      logo_ruta: textoOpcional(b.logo_ruta ?? actual?.logo_ruta, 'logo_ruta', 300),
      descripcion: textoOpcional(b.descripcion ?? actual?.descripcion, 'descripcion', 2000),
      tipos,
    };
  },
});

// Subida del logo de una marca: valida y guarda el archivo, actualiza logo_ruta
// y borra el logo anterior del disco para no dejar archivos huérfanos.
const marcasAdmin = Router();
marcasAdmin.post('/:id/logo', soloAdminCatalogo, async (req, res, next) => {
  let archivo;
  try {
    archivo = await recibirImagen(req, res);
  } catch (e) { return next(e); }
  try {
    const id = idValido(req.params.id);
    const marca = await obtener('SELECT id, logo_ruta FROM marcas WHERE id = ?', [id]);
    if (!marca) throw noEncontrado('La marca no existe', 'MARCA_NO_ENCONTRADA');
    const logo_ruta = `/uploads/${archivo.filename}`;
    await ejecutar('UPDATE marcas SET logo_ruta = ? WHERE id = ?', [logo_ruta, id]);
    if (marca.logo_ruta) await borrarArchivo(marca.logo_ruta);
    res.status(201).json({ datos: { logo_ruta } });
  } catch (e) {
    await borrarArchivo(archivo.filename);
    next(e);
  }
});
marcasAdmin.use(marcas);

// CRUD simple de colores (catálogo reutilizable, ver 008_colores.sql)
const colores = crearCrud({
  tabla: 'colores',
  columnas: ['nombre', 'slug', 'hex_referencia'],
  orden: 'nombre',
  middlewareEscritura: soloAdminCatalogo,
  normalizar: (b, actual) => {
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 50);
    return {
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      hex_referencia: textoOpcional(b.hex_referencia ?? actual?.hex_referencia, 'hex_referencia', 10),
    };
  },
});

// Nuevo contrato de colores/variantes: `colores: [{id?, colorId, referencia?, orden?, activo?, variantes: [{id?, talla, precioVenta?, precioCosto?, orden?}]}]`.
// Compatibilidad retro: si el cuerpo no trae `colores` pero sí `variantes`/`tallas` planos (formato viejo),
// se crean/actualizan bajo el color implícito "Único" (resuelto/creado automáticamente).
// Compatibilidad retro de campo: `precio` (nombre antiguo) se interpreta como `precioVenta` si
// `precioVenta` no viene explícito, para no romper integraciones existentes del frontend.
// `disponible` ya no se acepta aquí: la disponibilidad se deriva 100% del inventario (módulo Inventario).
const validarVariantesPlanas = (lista, soloTallas) => {
  if (!Array.isArray(lista) || lista.length > 20) throw validacion('variantes debe ser una lista de máximo 20 elementos');
  const limpias = lista.map((v) => {
    const talla = typeof v?.talla === 'string' ? v.talla.trim() : '';
    if (!talla || talla.length > 10) throw validacion('Cada talla debe tener entre 1 y 10 caracteres');
    const precioVentaCrudo = v.precioVenta !== undefined ? v.precioVenta : v.precio;
    return {
      id: v.id, talla: /^[a-z]+$/i.test(talla) ? talla.toUpperCase() : talla,
      precioVenta: soloTallas ? null : enteroOpcional(precioVentaCrudo, 'precio de venta de variante'),
      precioCosto: soloTallas ? null : enteroOpcional(v.precioCosto, 'precio de costo de variante'),
      soloTallas,
    };
  });
  if (new Set(limpias.map((v) => v.talla)).size !== limpias.length) throw validacion('Las tallas no pueden repetirse');
  return limpias;
};

const validarColores = (cuerpo, esServicio = false) => {
  const traeColores = cuerpo.colores !== undefined || cuerpo.variantes !== undefined || cuerpo.tallas !== undefined;
  if (esServicio) {
    if (traeColores) throw validacion('Un producto tipo servicio no admite colores ni tallas');
    return undefined;
  }
  if (cuerpo.colores !== undefined) {
    if (!Array.isArray(cuerpo.colores) || cuerpo.colores.length > 10) throw validacion('colores debe ser una lista de máximo 10 elementos');
    const limpios = cuerpo.colores.map((c) => {
      const colorId = Number(c.colorId);
      if (!Number.isInteger(colorId) || colorId < 1) throw validacion('colorId inválido');
      return {
        id: c.id, colorId,
        referencia: textoOpcional(c.referencia, 'referencia', 60),
        orden: Number.isInteger(c.orden) ? c.orden : 0,
        activo: c.activo === undefined ? 1 : bandera(c.activo),
        variantes: validarVariantesPlanas(c.variantes || [], false),
      };
    });
    if (new Set(limpios.map((c) => c.colorId)).size !== limpios.length) throw validacion('No se puede repetir un color en el mismo producto');
    return limpios;
  }
  // Formato viejo: variantes/tallas planos bajo color "Único"
  const crudo = cuerpo.variantes !== undefined ? cuerpo.variantes
    : cuerpo.tallas !== undefined ? (Array.isArray(cuerpo.tallas) ? cuerpo.tallas.map((talla) => ({ talla })) : cuerpo.tallas)
      : undefined;
  if (crudo === undefined) return undefined;
  const soloTallas = cuerpo.variantes === undefined;
  return [{ colorId: null, esUnico: true, referencia: undefined, orden: 0, activo: 1, variantes: validarVariantesPlanas(crudo, soloTallas) }];
};

// Transacción: upsert de producto_colores por (producto_id, color_id) y producto_variantes por
// (producto_color_id, talla); elimina colores/variantes que ya no vengan en la lista.
// Si un color a eliminar tiene imágenes propias (producto_color_id en producto_imagenes), esas
// imágenes se conservan como generales (producto_color_id = NULL) en vez de bloquear el borrado:
// es la opción menos disruptiva para el catálogo público (no deja fotos huérfanas inaccesibles).
const guardarColores = async (productoId, cuerpo) => {
  const productoActual = await obtener('SELECT es_servicio FROM productos WHERE id = ?', [productoId]);
  const esServicio = Boolean(productoActual?.es_servicio);
  const colores = validarColores(cuerpo, esServicio);
  if (colores === undefined) return;
  await ejecutar('BEGIN');
  try {
    const idsColorConservados = [];
    for (const [i, col] of colores.entries()) {
      const colorId = col.esUnico ? (await obtener("SELECT id FROM colores WHERE slug = 'unico'")).id : col.colorId;
      const existente = await obtener('SELECT id, referencia FROM producto_colores WHERE producto_id = ? AND color_id = ?', [productoId, colorId]);
      let productoColorId;
      if (existente) {
        productoColorId = existente.id;
        await ejecutar(
          'UPDATE producto_colores SET referencia = ?, orden = ?, activo = ? WHERE id = ?',
          [col.referencia !== undefined ? col.referencia : existente.referencia, col.orden ?? i, col.activo, productoColorId]);
      } else {
        const r = await ejecutar(
          'INSERT INTO producto_colores (producto_id, color_id, referencia, orden, activo) VALUES (?, ?, ?, ?, ?)',
          [productoId, colorId, col.referencia ?? null, col.orden ?? i, col.activo]);
        productoColorId = r.id;
      }
      idsColorConservados.push(productoColorId);

      const tallas = col.variantes.map((v) => v.talla);
      await ejecutar(
        `DELETE FROM producto_variantes WHERE producto_color_id = ?${tallas.length ? ` AND talla NOT IN (${tallas.map(() => '?').join(',')})` : ''}`,
        [productoColorId, ...tallas]);
      for (const [j, v] of col.variantes.entries()) {
        await ejecutar(
          `INSERT INTO producto_variantes (producto_color_id, talla, precio_venta, precio_costo, orden) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(producto_color_id, talla) DO UPDATE SET orden = excluded.orden, activa = 1${v.soloTallas ? '' : `,
             precio_venta = excluded.precio_venta, precio_costo = excluded.precio_costo`}`,
          [productoColorId, v.talla, v.precioVenta, v.precioCosto, j]);
      }
    }
    // Colores que ya no vienen en la lista: se eliminan, pero sus imágenes propias se conservan
    // como generales en vez de perderse (ON DELETE CASCADE de producto_imagenes.producto_color_id
    // se evita reasignando antes de borrar).
    const colorIdsExistentes = (await listar('SELECT id FROM producto_colores WHERE producto_id = ?', [productoId])).map((f) => f.id);
    const aEliminar = colorIdsExistentes.filter((id) => !idsColorConservados.includes(id));
    for (const id of aEliminar) {
      await ejecutar('UPDATE producto_imagenes SET producto_color_id = NULL WHERE producto_color_id = ?', [id]);
      await ejecutar('DELETE FROM producto_colores WHERE id = ?', [id]);
    }
    await ejecutar('COMMIT');
  } catch (e) {
    await ejecutar('ROLLBACK');
    throw e;
  }
};

const despuesDeGuardarProducto = async (productoId, cuerpo, req) => {
  await guardarColores(productoId, cuerpo);
  // Revalidación síncrona: si el precio_costo cambió y ahora alguna promoción ACTIVA de este
  // producto genera pérdida, se reabre el flujo de autorización (ver evaluarPerdidaPromocion).
  await revalidarPromocionesDelProducto(productoId, req?.usuario?.id ?? null);
};

const SELECT_PRODUCTO = `SELECT p.*, (SELECT m.nombre FROM marcas m WHERE m.id = p.marca_id) AS marca FROM productos p`;
// Existencias por producto (mismo criterio que catalogo.repositorio: suma de inventario en los 3 niveles
// posibles — producto directo, color sin tallas, o variante color+talla).
const existenciasDeProductos = async (ids) => {
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  return listar(
    `SELECT p.id,
            COALESCE((SELECT SUM(i.cantidad) FROM inventario i WHERE i.producto_id = p.id), 0) +
            COALESCE((SELECT SUM(i.cantidad) FROM inventario i JOIN producto_colores pc ON pc.id = i.producto_color_id WHERE pc.producto_id = p.id), 0) +
            COALESCE((SELECT SUM(i.cantidad) FROM inventario i JOIN producto_variantes v ON v.id = i.producto_variante_id
                      JOIN producto_colores pc ON pc.id = v.producto_color_id WHERE pc.producto_id = p.id), 0) AS existencias
     FROM productos p WHERE p.id IN (${placeholders})`, ids);
};
// Existencias por variante: solo su propio inventario por sede (no el del producto ni el de otras variantes)
const existenciasDeVariantes = async (ids) => {
  if (!ids.length) return [];
  return listar(
    `SELECT v.id, COALESCE((SELECT SUM(i.cantidad) FROM inventario i WHERE i.producto_variante_id = v.id), 0) AS existencias
     FROM producto_variantes v WHERE v.id IN (${ids.map(() => '?').join(',')})`, ids);
};
const conTallas = async (filas) => {
  const ids = filas.map((f) => f.id);
  const colores = ids.length
    ? await listar(`SELECT pc.id, pc.producto_id, pc.color_id, pc.referencia, pc.orden, pc.activo,
                           co.nombre AS color_nombre, co.slug AS color_slug
                    FROM producto_colores pc JOIN colores co ON co.id = pc.color_id
                    WHERE pc.producto_id IN (${ids.map(() => '?').join(',')}) ORDER BY pc.orden, pc.id`, ids)
    : [];
  const variantes = colores.length
    ? await listar(`SELECT id, producto_color_id, talla, precio_venta, precio_costo, orden FROM producto_variantes
                    WHERE producto_color_id IN (${colores.map(() => '?').join(',')}) ORDER BY orden, id`, colores.map((c) => c.id))
    : [];
  const [existenciasProductos, existenciasVariantes] = await Promise.all([
    existenciasDeProductos(ids),
    existenciasDeVariantes(variantes.map((v) => v.id)),
  ]);
  return filas.map((f) => {
    if (f.es_servicio) {
      // Producto servicio: siempre disponible, sin colores/tallas/inventario.
      const utilidadProducto = calcularUtilidad(f.precio_costo, f.precio_venta);
      const margenProducto = calcularMargen(f.precio_costo, f.precio_venta);
      return {
        ...f,
        disponible: 1,
        existencias: null,
        colores: [],
        tallas: [],
        variantes: [],
        utilidad: utilidadProducto, margen: margenProducto,
        alertaMargenBajo: margenProducto !== null && margenProducto < UMBRAL_MARGEN_BAJO,
      };
    }
    const existenciasProducto = existenciasProductos.find((e) => e.id === f.id)?.existencias ?? 0;
    const coloresProducto = colores.filter((c) => c.producto_id === f.id).map((c) => ({
      id: c.id, colorId: c.color_id, nombre: c.color_nombre, slug: c.color_slug,
      referencia: c.referencia, orden: c.orden, activo: Boolean(c.activo),
      variantes: variantes.filter((v) => v.producto_color_id === c.id)
        .map(({ id, talla, precio_venta: precioVenta, precio_costo: precioCostoPropio }) => {
          const precioCosto = precioCostoPropio ?? f.precio_costo;
          const utilidad = calcularUtilidad(precioCosto, precioVenta ?? f.precio_venta);
          const margen = calcularMargen(precioCosto, precioVenta ?? f.precio_venta);
          return {
            id, talla, precioVenta, precioCosto: precioCostoPropio,
            existencias: existenciasVariantes.find((e) => e.id === id)?.existencias ?? 0,
            utilidad, margen, alertaMargenBajo: margen !== null && margen < UMBRAL_MARGEN_BAJO,
          };
        }),
    }));
    const todasVariantes = coloresProducto.flatMap((c) => c.variantes);
    const utilidadProducto = calcularUtilidad(f.precio_costo, f.precio_venta);
    const margenProducto = calcularMargen(f.precio_costo, f.precio_venta);
    return {
      ...f,
      // `disponible` ya no es una columna editable: se deriva de las existencias reales del inventario
      disponible: existenciasProducto > 0 ? 1 : 0,
      existencias: existenciasProducto,
      colores: coloresProducto,
      tallas: [...new Set(todasVariantes.map((v) => v.talla))],
      variantes: todasVariantes,
      utilidad: utilidadProducto, margen: margenProducto,
      alertaMargenBajo: margenProducto !== null && margenProducto < UMBRAL_MARGEN_BAJO,
    };
  });
};

const productosCrud = crearCrud({
  tabla: 'productos',
  columnas: ['categoria_id', 'subcategoria_id', 'marca_id', 'nombre', 'slug', 'referencia', 'descripcion', 'precio_venta', 'precio_costo', 'destacado', 'activo', 'guia_tallas_id', 'es_servicio'],
  orden: 'nombre',
  middlewareEscritura: soloAdminCatalogo,
  despuesDeGuardar: despuesDeGuardarProducto,
  enriquecer: async (fila) => {
    const enriquecida = await obtener(`${SELECT_PRODUCTO} WHERE p.id = ?`, [fila.id]);
    return (await conTallas([enriquecida]))[0];
  },
  normalizar: async (b, actual) => {
    const esServicio = bandera(b.es_servicio, actual?.es_servicio ?? 0);
    validarColores(b, Boolean(esServicio));
    const marcaId = b.marca_id === undefined ? (actual?.marca_id ?? null) : b.marca_id;
    if (marcaId !== null && (!Number.isInteger(marcaId) || !(await obtener('SELECT id FROM marcas WHERE id = ?', [marcaId])))) {
      throw validacion('La marca no existe');
    }
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 150);
    const categoriaId = b.categoria_id ?? actual?.categoria_id;
    if (!(await obtener('SELECT id FROM categorias WHERE id = ?', [categoriaId]))) throw validacion('La categoría no existe');
    let subcategoriaId = b.subcategoria_id === undefined ? (actual?.subcategoria_id ?? null) : (b.subcategoria_id === '' ? null : b.subcategoria_id);
    // Al cambiar de categoría sin indicar subcategoría, se limpia para no dejar un cruce
    if (b.subcategoria_id === undefined && actual && categoriaId !== actual.categoria_id) subcategoriaId = null;
    if (subcategoriaId !== null) {
      const sub = Number.isInteger(subcategoriaId) ? await obtener('SELECT categoria_id FROM subcategorias WHERE id = ?', [subcategoriaId]) : null;
      if (!sub || sub.categoria_id !== categoriaId) {
        throw new ErrorApi(422, 'SUBCATEGORIA_INVALIDA', 'La subcategoría no pertenece a la categoría del producto');
      }
    }
    const guiaTallasId = b.guia_tallas_id === undefined ? (actual?.guia_tallas_id ?? null) : (b.guia_tallas_id === null || b.guia_tallas_id === '' ? null : b.guia_tallas_id);
    if (guiaTallasId !== null && !(await obtener('SELECT id FROM guias_tallas WHERE id = ?', [guiaTallasId]))) {
      throw validacion('La guía de tallas no existe');
    }
    return {
      categoria_id: categoriaId,
      subcategoria_id: subcategoriaId,
      marca_id: marcaId,
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      referencia: textoOpcional(b.referencia ?? actual?.referencia, 'referencia', 60),
      descripcion: textoOpcional(b.descripcion ?? actual?.descripcion, 'descripcion'),
      precio_venta: b.precio_venta === undefined ? (actual?.precio_venta ?? null) : enteroOpcional(b.precio_venta, 'precio de venta'),
      precio_costo: b.precio_costo === undefined ? (actual?.precio_costo ?? null) : enteroOpcional(b.precio_costo, 'precio de costo'),
      destacado: bandera(b.destacado, actual?.destacado ?? 0),
      activo: bandera(b.activo, actual?.activo ?? 1),
      guia_tallas_id: guiaTallasId,
      es_servicio: esServicio,
    };
  },
});

// Lista y detalle de productos en admin incluyen marca y tallas
const productos = Router();
productos.get('/', async (req, res, next) => {
  try { res.json({ datos: await conTallas(await listar(`${SELECT_PRODUCTO} ORDER BY p.nombre`)) }); } catch (e) { next(e); }
});

// GET /api/admin/productos/disponibles-venta?sedeId=X — "stock real para evitar ofrecer en el
// POS lo que no hay en la sede seleccionada". Devuelve productos activos con la misma forma
// anidada (colores[].variantes[]) que ya consume el frontend desde GET /admin/productos, pero
// filtrando toda opción (producto directo, color sin tallas, o variante color+talla) que no
// tenga inventario con cantidad > 0 en la sede resuelta. No reemplaza GET /admin/productos
// (otras pantallas del admin siguen usándolo sin filtrar). Rol: administrador o vendedor;
// la sede se resuelve con requerirSedeDelContexto (vendedor: su sede activa; admin: query sedeId).
productos.get('/disponibles-venta', adminOVendedor, requerirSedeDelContexto, async (req, res, next) => {
  try {
    const sedeId = req.sedeContextoId;
    const base = await listar(`${SELECT_PRODUCTO} WHERE p.activo = 1 ORDER BY p.nombre`);
    const enriquecidos = await conTallas(base);

    // Inventario con stock en esta sede, indexado por los 3 niveles posibles.
    const invProducto = new Set(
      (await listar('SELECT producto_id AS id FROM inventario WHERE sede_id = ? AND producto_id IS NOT NULL AND cantidad > 0', [sedeId]))
        .map((f) => f.id));
    const invColor = new Set(
      (await listar('SELECT producto_color_id AS id FROM inventario WHERE sede_id = ? AND producto_color_id IS NOT NULL AND cantidad > 0', [sedeId]))
        .map((f) => f.id));
    const invVariante = new Set(
      (await listar('SELECT producto_variante_id AS id FROM inventario WHERE sede_id = ? AND producto_variante_id IS NOT NULL AND cantidad > 0', [sedeId]))
        .map((f) => f.id));

    const datos = enriquecidos
      .map((p) => {
        // Productos servicio siempre se ofrecen: no manejan inventario ni colores/tallas.
        if (p.es_servicio) return { ...p, colores: [], variantes: [] };
        if (!p.colores.length) {
          // Producto sin colores/variantes: solo si hay inventario directo en esta sede.
          return invProducto.has(p.id) ? p : null;
        }
        const colores = p.colores
          .map((c) => {
            if (!c.variantes.length) {
              // Color sin tallas: solo si hay inventario de ese producto_color_id en esta sede.
              return invColor.has(c.id) ? c : null;
            }
            // Color con tallas: solo las variantes con inventario en esta sede.
            const variantes = c.variantes.filter((v) => invVariante.has(v.id));
            return variantes.length ? { ...c, variantes } : null;
          })
          .filter(Boolean);
        return colores.length ? { ...p, colores, variantes: colores.flatMap((c) => c.variantes) } : null;
      })
      .filter(Boolean);
    res.json({ datos });
  } catch (e) { next(e); }
});

productos.get('/:id', async (req, res, next) => {
  try {
    const fila = await obtener(`${SELECT_PRODUCTO} WHERE p.id = ?`, [idValido(req.params.id)]);
    if (!fila) throw noEncontrado();
    res.json({ datos: (await conTallas([fila]))[0] });
  } catch (e) { next(e); }
});
productos.use(productosCrud);

// --- Costeo de promociones y flujo de autorización de pérdidas ---------------------------------

// Precio promocional de un producto/variante según el tipo/valor de la promoción (misma fórmula
// que calcularPrecioConDescuento, pero para UN solo descuento, no el mínimo entre varios).
const precioPromocionalDe = (precioVenta, promo) => {
  if (precioVenta == null) return null;
  const candidato = promo.tipo === 'porcentaje' ? Math.round(precioVenta * (1 - promo.valor / 100)) : promo.valor;
  return Math.max(0, candidato);
};

// Resuelve, para cada producto afectado por la promoción, el conjunto de "unidades a costear":
// el producto a nivel general (si tiene precio_venta propio) y cada una de sus variantes con
// precio_venta propio o heredado. Devuelve filas con producto_id, producto_variante_id (o null),
// precio_costo_considerado, precio_venta_habitual y precio_promocional.
const resolverUnidadesCosteadas = async (productosIds, promo) => {
  if (!productosIds.length) return [];
  const placeholders = productosIds.map(() => '?').join(',');
  const productos = await listar(
    `SELECT id, precio_venta, precio_costo FROM productos WHERE id IN (${placeholders})`, productosIds);
  const variantes = await listar(
    `SELECT v.id, pc.producto_id, v.precio_venta, v.precio_costo
     FROM producto_variantes v JOIN producto_colores pc ON pc.id = v.producto_color_id
     WHERE pc.producto_id IN (${placeholders}) AND v.activa = 1`, productosIds);
  const unidades = [];
  for (const p of productos) {
    const variantesDelProducto = variantes.filter((v) => v.producto_id === p.id);
    if (!variantesDelProducto.length) {
      if (p.precio_venta == null) continue;
      const precioCosto = p.precio_costo;
      const precioPromocional = precioPromocionalDe(p.precio_venta, promo);
      if (precioCosto == null || precioPromocional == null) continue;
      unidades.push({
        productoId: p.id, productoVarianteId: null,
        precioCostoConsiderado: precioCosto, precioVentaHabitual: p.precio_venta, precioPromocional,
      });
    } else {
      for (const v of variantesDelProducto) {
        const precioVenta = v.precio_venta ?? p.precio_venta;
        const precioCosto = v.precio_costo ?? p.precio_costo;
        if (precioVenta == null || precioCosto == null) continue;
        const precioPromocional = precioPromocionalDe(precioVenta, promo);
        if (precioPromocional == null) continue;
        unidades.push({
          productoId: p.id, productoVarianteId: v.id,
          precioCostoConsiderado: precioCosto, precioVentaHabitual: precioVenta, precioPromocional,
        });
      }
    }
  }
  return unidades;
};

// Evalúa (o re-evalúa) si una promoción implica pérdida para alguno de sus productos/variantes.
// - Si hay pérdida en al menos una unidad: crea filas PENDIENTE en autorizaciones_promocion para
//   cada una (reabriendo el flujo si la promoción ya estaba ACTIVA) y deja la promoción en
//   'PENDIENTE_APROBACION' con requiere_autorizacion = 1.
// - Si no hay pérdida en ninguna: deja/ajusta la promoción en 'ACTIVA' con requiere_autorizacion = 0.
const evaluarPerdidaPromocion = async (promocionId, usuarioSolicitanteId) => {
  const promo = await obtener('SELECT * FROM promociones WHERE id = ?', [promocionId]);
  if (!promo) return;
  const productosIds = (await listar('SELECT producto_id FROM producto_promocion WHERE promocion_id = ?', [promocionId]))
    .map((f) => f.producto_id);
  const unidades = await resolverUnidadesCosteadas(productosIds, promo);
  const conPerdida = unidades
    .map((u) => ({ ...u, perdida: calcularPerdidaUnidad(u.precioCostoConsiderado, u.precioPromocional) }))
    .filter((u) => u.perdida !== null && u.perdida > 0);

  if (conPerdida.length) {
    await ejecutar('BEGIN');
    try {
      for (const u of conPerdida) {
        await ejecutar(
          `INSERT INTO autorizaciones_promocion
             (promocion_id, producto_id, producto_variante_id, precio_costo_considerado, precio_venta_habitual,
              precio_promocional, perdida_estimada_unidad, estado, usuario_solicitante_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDIENTE', ?)`,
          [promocionId, u.productoId, u.productoVarianteId, u.precioCostoConsiderado, u.precioVentaHabitual,
            u.precioPromocional, u.perdida, usuarioSolicitanteId]);
      }
      await ejecutar(
        "UPDATE promociones SET estado = 'PENDIENTE_APROBACION', requiere_autorizacion = 1 WHERE id = ?",
        [promocionId]);
      await ejecutar('COMMIT');
    } catch (e) {
      await ejecutar('ROLLBACK');
      throw e;
    }
  } else if (promo.estado !== 'FINALIZADA' && promo.estado !== 'RECHAZADA') {
    await ejecutar("UPDATE promociones SET estado = 'ACTIVA', requiere_autorizacion = 0 WHERE id = ?", [promocionId]);
  }
};

// Revisa, tras guardar un producto, si su nuevo `precio_costo` hace que alguna promoción
// actualmente ACTIVA (que incluye este producto) pase a generar pérdida. Es una revalidación
// SÍNCRONA dentro del mismo request de guardado del producto (no un job en segundo plano):
// si detecta nueva pérdida, reabre el flujo de autorización para esa promoción.
const revalidarPromocionesDelProducto = async (productoId, usuarioId) => {
  const promos = await listar(
    `SELECT pr.* FROM promociones pr JOIN producto_promocion pp ON pp.promocion_id = pr.id
     WHERE pp.producto_id = ? AND pr.estado = 'ACTIVA'`, [productoId]);
  for (const promo of promos) {
    await evaluarPerdidaPromocion(promo.id, usuarioId);
  }
};

const sincronizarProductos = async (promocionId, cuerpo) => {
  if (!Array.isArray(cuerpo.productos)) return;
  const ids = [...new Set(cuerpo.productos.map(Number))];
  if (ids.some((i) => !Number.isInteger(i) || i < 1)) throw validacion('productos debe ser una lista de ids');
  await ejecutar('DELETE FROM producto_promocion WHERE promocion_id = ?', [promocionId]);
  for (const id of ids) {
    await ejecutar('INSERT OR IGNORE INTO producto_promocion (producto_id, promocion_id) VALUES (?, ?)', [id, promocionId]);
  }
};

// Tras sincronizar los productos de la promoción, evalúa pérdida y fija estado/autorización.
const sincronizarYEvaluarPromocion = async (promocionId, cuerpo, req) => {
  await sincronizarProductos(promocionId, cuerpo);
  await evaluarPerdidaPromocion(promocionId, req?.usuario?.id ?? null);
};

// Añade a una fila de promoción el array `productos` (ids) desde producto_promocion.
// Se usa tanto al leer una sola promoción (GET /:id, tras crear/actualizar) como en el listado,
// para que el formulario de admin pueda mostrar los productos asociados sin depender de la
// API pública (que solo expone promociones ACTIVAS y vigentes).
const enriquecerPromocion = async (fila) => {
  if (!fila) return fila;
  const ids = (await listar('SELECT producto_id FROM producto_promocion WHERE promocion_id = ?', [fila.id]))
    .map((f) => f.producto_id);
  return { ...fila, productos: ids };
};

const promociones = crearCrud({
  tabla: 'promociones',
  columnas: ['titulo', 'descripcion', 'tipo', 'valor', 'condiciones', 'fecha_inicio', 'fecha_fin', 'activa', 'destacada'],
  orden: 'fecha_fin DESC',
  enriquecer: enriquecerPromocion,
  enriquecerLista: (filas) => Promise.all(filas.map(enriquecerPromocion)),
  despuesDeGuardar: sincronizarYEvaluarPromocion,
  normalizar: (b, actual) => {
    const tipo = b.tipo ?? actual?.tipo;
    if (!['porcentaje', 'precio_fijo'].includes(tipo)) throw validacion('El tipo debe ser porcentaje o precio_fijo');
    const valor = enteroOpcional(b.valor ?? actual?.valor, 'valor');
    if (valor === null || (tipo === 'porcentaje' && valor > 100)) throw validacion('El valor de la promoción no es válido');
    const inicio = b.fecha_inicio ?? actual?.fecha_inicio;
    const fin = b.fecha_fin ?? actual?.fecha_fin;
    if (!esFechaIso(inicio) || !esFechaIso(fin) || fin < inicio) throw validacion('Las fechas deben ser AAAA-MM-DD y fin >= inicio');
    return {
      titulo: textoRequerido(b.titulo ?? actual?.titulo, 'titulo', 150),
      descripcion: textoOpcional(b.descripcion ?? actual?.descripcion, 'descripcion'),
      tipo, valor,
      condiciones: textoOpcional(b.condiciones ?? actual?.condiciones, 'condiciones'),
      fecha_inicio: inicio, fecha_fin: fin,
      activa: bandera(b.activa, actual?.activa ?? 1),
      destacada: bandera(b.destacada, actual?.destacada ?? 0),
    };
  },
});

// POST /api/admin/promociones/:id/autorizar — SOLO administrador (reutiliza requerirRol para
// rechazar a cualquier no-administrador con 403, incluso si la promoción no existiera, la validación de rol va primero).
const promocionesAutorizacion = Router();
promocionesAutorizacion.post('/:id/autorizar', requerirRol('administrador'), async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const b = req.body || {};
    if (typeof b.aprobar !== 'boolean') throw validacion('aprobar debe ser true o false');
    const motivo = textoOpcional(b.motivo, 'motivo', 500);
    const promo = await obtener('SELECT * FROM promociones WHERE id = ?', [id]);
    if (!promo) throw noEncontrado('La promoción no existe', 'PROMOCION_NO_ENCONTRADA');
    const pendientes = await listar(
      "SELECT id FROM autorizaciones_promocion WHERE promocion_id = ? AND estado = 'PENDIENTE'", [id]);
    if (!pendientes.length) {
      throw validacion('Esta promoción no tiene autorizaciones pendientes');
    }
    await ejecutar('BEGIN');
    try {
      const nuevoEstadoAutorizacion = b.aprobar ? 'APROBADA' : 'RECHAZADA';
      for (const p of pendientes) {
        await ejecutar(
          `UPDATE autorizaciones_promocion
           SET estado = ?, usuario_autorizador_id = ?, motivo = ?, resuelto_en = datetime('now')
           WHERE id = ?`,
          [nuevoEstadoAutorizacion, req.usuario.id, motivo, p.id]);
      }
      if (b.aprobar) {
        // Solo pasa a ACTIVA si ya no quedan autorizaciones PENDIENTE (todas resueltas en este lote).
        const quedanPendientes = await obtener(
          "SELECT COUNT(*) AS total FROM autorizaciones_promocion WHERE promocion_id = ? AND estado = 'PENDIENTE'", [id]);
        if (!quedanPendientes.total) {
          await ejecutar("UPDATE promociones SET estado = 'ACTIVA', requiere_autorizacion = 0 WHERE id = ?", [id]);
        }
      } else {
        await ejecutar("UPDATE promociones SET estado = 'RECHAZADA' WHERE id = ?", [id]);
      }
      await ejecutar('COMMIT');
    } catch (e) {
      await ejecutar('ROLLBACK');
      throw e;
    }
    res.json({ datos: await obtener('SELECT * FROM promociones WHERE id = ?', [id]) });
  } catch (e) { next(e); }
});
// Resto de operaciones de promociones (CRUD genérico) siguen abiertas solo a administrador,
// montadas DESPUÉS de la ruta de autorización para que esta tenga prioridad y su propio middleware.
promocionesAutorizacion.use(promociones);

const eventos = crearCrud({
  tabla: 'eventos',
  columnas: ['titulo', 'descripcion', 'fecha_inicio', 'fecha_fin', 'lugar', 'imagen_url', 'activo'],
  orden: 'fecha_inicio DESC',
  normalizar: (b, actual) => {
    const inicio = b.fecha_inicio ?? actual?.fecha_inicio;
    const fin = b.fecha_fin === undefined ? (actual?.fecha_fin ?? null) : b.fecha_fin;
    if (!esFechaIso(inicio) || (fin !== null && (!esFechaIso(fin) || fin < inicio))) throw validacion('Fechas inválidas (AAAA-MM-DD)');
    return {
      titulo: textoRequerido(b.titulo ?? actual?.titulo, 'titulo', 150),
      descripcion: textoOpcional(b.descripcion ?? actual?.descripcion, 'descripcion'),
      fecha_inicio: inicio, fecha_fin: fin,
      lugar: textoOpcional(b.lugar ?? actual?.lugar, 'lugar', 200),
      imagen_url: textoOpcional(b.imagen_url ?? actual?.imagen_url, 'imagen_url', 300),
      activo: bandera(b.activo, actual?.activo ?? 1),
    };
  },
});

const sedes = crearCrud({
  tabla: 'sedes',
  columnas: ['nombre', 'direccion', 'mapa_url', 'orden', 'activa'],
  orden: 'orden, nombre',
  normalizar: (b, actual) => {
    const mapaUrl = textoRequerido(b.mapa_url ?? actual?.mapa_url, 'mapa_url', 500);
    if (!/^https:\/\//.test(mapaUrl)) throw validacion('La URL de Maps debe empezar por https://');
    return {
      nombre: textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 100),
      direccion: textoRequerido(b.direccion ?? actual?.direccion, 'direccion', 200),
      mapa_url: mapaUrl,
      orden: enteroOpcional(b.orden, 'orden') ?? actual?.orden ?? 0,
      activa: bandera(b.activa, actual?.activa ?? 1),
    };
  },
});

const tienda = Router();
tienda.get('/', async (req, res, next) => {
  try { res.json({ datos: await obtener('SELECT * FROM tienda WHERE id = 1') }); } catch (e) { next(e); }
});
tienda.put('/', async (req, res, next) => {
  try {
    const actual = await obtener('SELECT * FROM tienda WHERE id = 1');
    const b = req.body || {};
    const whatsapp = String(b.whatsapp ?? actual?.whatsapp ?? '').replace(/\D/g, '');
    if (whatsapp.length < 10 || whatsapp.length > 13) throw validacion('El WhatsApp debe tener entre 10 y 13 dígitos');
    const v = {
      nombre: textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 100),
      whatsapp,
      telefono: textoOpcional(b.telefono ?? actual?.telefono, 'telefono', 30),
      direccion: textoOpcional(b.direccion ?? actual?.direccion, 'direccion', 200),
      ciudad: textoOpcional(b.ciudad ?? actual?.ciudad, 'ciudad', 100),
      horarios: textoOpcional(b.horarios ?? actual?.horarios, 'horarios', 300),
      mapa_url: textoOpcional(b.mapa_url ?? actual?.mapa_url, 'mapa_url', 500),
      descripcion: textoOpcional(b.descripcion ?? actual?.descripcion, 'descripcion'),
      nit: textoOpcional(b.nit ?? actual?.nit, 'nit', 30),
      razon_social: textoOpcional(b.razonSocial ?? actual?.razon_social, 'razonSocial', 200),
      logo_ruta: textoOpcional(b.logoRuta ?? actual?.logo_ruta, 'logoRuta', 300),
      calcula_iva: bandera(b.calculaIva, actual?.calcula_iva ?? 0),
      iva_porcentaje_general: decimalOpcional(b.ivaPorcentajeGeneral, 'ivaPorcentajeGeneral', 0, 100) ?? actual?.iva_porcentaje_general ?? null,
    };
    if (v.mapa_url && !/^https:\/\//.test(v.mapa_url)) throw validacion('mapa_url debe empezar por https://');
    await ejecutar(
      `INSERT INTO tienda (id, nombre, whatsapp, telefono, direccion, ciudad, horarios, mapa_url, descripcion, nit, razon_social, logo_ruta, calcula_iva, iva_porcentaje_general)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, whatsapp = excluded.whatsapp, telefono = excluded.telefono,
         direccion = excluded.direccion, ciudad = excluded.ciudad, horarios = excluded.horarios,
         mapa_url = excluded.mapa_url, descripcion = excluded.descripcion,
         nit = excluded.nit, razon_social = excluded.razon_social, logo_ruta = excluded.logo_ruta,
         calcula_iva = excluded.calcula_iva, iva_porcentaje_general = excluded.iva_porcentaje_general`,
      [v.nombre, v.whatsapp, v.telefono, v.direccion, v.ciudad, v.horarios, v.mapa_url, v.descripcion, v.nit, v.razon_social, v.logo_ruta,
        v.calcula_iva, v.iva_porcentaje_general]);
    res.json({ datos: await obtener('SELECT * FROM tienda WHERE id = 1') });
  } catch (e) { next(e); }
});

// Usuarios: nunca se devuelve password_hash
const usuarios = Router();
const soloAdminLocal = requerirRol('administrador');
const SELECT_USUARIO = 'SELECT u.id, u.nombre, u.email, u.activo, r.nombre AS rol FROM usuarios_admin u JOIN roles r ON r.id = u.rol_id';
const rolId = async (nombre) => {
  const r = await obtener('SELECT id FROM roles WHERE nombre = ?', [nombre]);
  if (!r) throw validacion('El rol no existe');
  return r.id;
};
const validarPassword = (p) => {
  if (typeof p !== 'string' || p.length < 10 || p.length > 100) throw validacion('La contraseña debe tener entre 10 y 100 caracteres');
  return p;
};
usuarios.get('/', soloAdminLocal, async (req, res, next) => {
  try { res.json({ datos: await listar(`${SELECT_USUARIO} ORDER BY u.nombre`) }); } catch (e) { next(e); }
});
// GET /api/admin/usuarios/activos-venta — listado acotado (id, nombre, rol) de usuarios
// ACTIVOS, pensado para poblar el selector "¿Quién atendió al cliente?" del formulario de
// ventas. Se habilita a administrador Y vendedor (restricción local, distinta al resto del
// CRUD de este router que es soloAdminLocal) porque un vendedor necesita consultarlo para
// registrar ventas, pero no el resto del CRUD de usuarios (altas/bajas/roles).
// Se filtra por rol administrador/vendedor: son los únicos roles que existen y que realmente
// atienden clientes en tienda física.
usuarios.get('/activos-venta', adminOVendedor, async (req, res, next) => {
  try {
    res.json({
      datos: await listar(
        `SELECT u.id, u.nombre, r.nombre AS rol FROM usuarios_admin u JOIN roles r ON r.id = u.rol_id
         WHERE u.activo = 1 AND r.nombre IN ('administrador', 'vendedor') ORDER BY u.nombre`),
    });
  } catch (e) { next(e); }
});
usuarios.post('/', soloAdminLocal, async (req, res, next) => {
  try {
    const b = req.body || {};
    // "email" es en realidad el nombre de usuario de acceso al panel (texto libre,
    // ej. "nombre.apellido"); ya no se exige formato de correo real. Se normaliza a
    // minúsculas para evitar duplicados por mayúsculas/minúsculas (columna UNIQUE).
    const email = textoRequerido(b.email, 'email', 150).toLowerCase();
    const hash = await bcrypt.hash(validarPassword(b.password), 12);
    const r = await ejecutar('INSERT INTO usuarios_admin (nombre, email, password_hash, rol_id) VALUES (?, ?, ?, ?)',
      [textoRequerido(b.nombre, 'nombre', 100), email, hash, await rolId(b.rol)]);
    res.status(201).json({ datos: await obtener(`${SELECT_USUARIO} WHERE u.id = ?`, [r.id]) });
  } catch (e) { next(e); }
});
usuarios.put('/:id', soloAdminLocal, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const actual = await obtener('SELECT * FROM usuarios_admin WHERE id = ?', [id]);
    if (!actual) throw noEncontrado();
    const b = req.body || {};
    if (id === req.usuario.id && (b.activo === false || b.activo === 0 || (b.rol && b.rol !== 'administrador'))) {
      throw validacion('No puedes desactivarte ni quitarte el rol de administrador');
    }
    const hash = b.password === undefined ? actual.password_hash : await bcrypt.hash(validarPassword(b.password), 12);
    await ejecutar('UPDATE usuarios_admin SET nombre = ?, rol_id = ?, activo = ?, password_hash = ? WHERE id = ?',
      [textoRequerido(b.nombre ?? actual.nombre, 'nombre', 100), b.rol ? await rolId(b.rol) : actual.rol_id,
        bandera(b.activo, actual.activo), hash, id]);
    res.json({ datos: await obtener(`${SELECT_USUARIO} WHERE u.id = ?`, [id]) });
  } catch (e) { next(e); }
});
usuarios.delete('/:id', soloAdminLocal, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (id === req.usuario.id) throw validacion('No puedes eliminar tu propio usuario');
    const r = await ejecutar('DELETE FROM usuarios_admin WHERE id = ?', [id]);
    if (!r.cambios) throw noEncontrado();
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = {
  categorias: categoriasAdmin, subcategorias, marcas: marcasAdmin, colores, productos,
  promociones: promocionesAutorizacion, eventos, sedes, tienda, usuarios,
  // Funciones puras exportadas solo para pruebas unitarias (no se usan fuera de este módulo en producción)
  validarColores, validarVariantesPlanas,
};
