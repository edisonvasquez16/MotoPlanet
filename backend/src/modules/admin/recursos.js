const bcrypt = require('bcrypt');
const { crearCrud, idValido } = require('./crud');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const {
  validacion, textoRequerido, textoOpcional, enteroOpcional, bandera, slugificar, esFechaIso,
} = require('../../shared/validacion');
const { Router } = require('express');
const { noEncontrado, ErrorApi } = require('../../shared/errores');
const { recibirImagen, borrarArchivo } = require('./imagenes.rutas');

const categorias = crearCrud({
  tabla: 'categorias',
  columnas: ['nombre', 'slug', 'orden', 'activa', 'admite_subcategorias'],
  orden: 'orden, nombre',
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
categoriasAdmin.delete('/:id', async (req, res, next) => {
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
subcategorias.delete('/:id', async (req, res, next) => {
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
marcasAdmin.post('/:id/logo', async (req, res, next) => {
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
  normalizar: (b, actual) => {
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 50);
    return {
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      hex_referencia: textoOpcional(b.hex_referencia ?? actual?.hex_referencia, 'hex_referencia', 10),
    };
  },
});

const validarModelosMoto = async (marcaId) => {
  const m = await obtener('SELECT tipos FROM marcas WHERE id = ?', [marcaId]);
  if (!m || !m.tipos.split(',').map((t) => t.trim()).includes('moto')) throw validacion('La marca no está clasificada como "moto"');
};
const validarModelosCasco = async (marcaId) => {
  const m = await obtener('SELECT tipos FROM marcas WHERE id = ?', [marcaId]);
  if (!m || !m.tipos.split(',').map((t) => t.trim()).includes('casco')) throw validacion('La marca no está clasificada como "casco"');
};

const motosModelos = crearCrud({
  tabla: 'modelos_moto',
  columnas: ['marca_id', 'nombre', 'slug', 'anio_inicio', 'anio_fin', 'activo'],
  orden: 'marca_id, nombre',
  normalizar: async (b, actual) => {
    const marcaId = b.marca_id ?? actual?.marca_id;
    await validarModelosMoto(marcaId);
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 80);
    return {
      marca_id: marcaId,
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      anio_inicio: enteroOpcional(b.anio_inicio, 'anio_inicio') ?? actual?.anio_inicio ?? null,
      anio_fin: enteroOpcional(b.anio_fin, 'anio_fin') ?? actual?.anio_fin ?? null,
      activo: bandera(b.activo, actual?.activo ?? 1),
    };
  },
});

const cascosModelos = crearCrud({
  tabla: 'modelos_casco',
  columnas: ['marca_id', 'nombre', 'slug', 'activo'],
  orden: 'marca_id, nombre',
  normalizar: async (b, actual) => {
    const marcaId = b.marca_id ?? actual?.marca_id;
    await validarModelosCasco(marcaId);
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 80);
    return {
      marca_id: marcaId,
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      activo: bandera(b.activo, actual?.activo ?? 1),
    };
  },
});

// Nuevo contrato de colores/variantes: `colores: [{id?, colorId, referencia?, orden?, activo?, variantes: [{id?, talla, precio?, orden?}]}]`.
// Compatibilidad retro: si el cuerpo no trae `colores` pero sí `variantes`/`tallas` planos (formato viejo),
// se crean/actualizan bajo el color implícito "Único" (resuelto/creado automáticamente).
// `disponible` ya no se acepta aquí: la disponibilidad se deriva 100% del inventario (módulo Inventario).
const validarVariantesPlanas = (lista, soloTallas) => {
  if (!Array.isArray(lista) || lista.length > 20) throw validacion('variantes debe ser una lista de máximo 20 elementos');
  const limpias = lista.map((v) => {
    const talla = typeof v?.talla === 'string' ? v.talla.trim() : '';
    if (!talla || talla.length > 10) throw validacion('Cada talla debe tener entre 1 y 10 caracteres');
    return {
      id: v.id, talla: /^[a-z]+$/i.test(talla) ? talla.toUpperCase() : talla,
      precio: soloTallas ? null : enteroOpcional(v.precio, 'precio de variante'), soloTallas,
    };
  });
  if (new Set(limpias.map((v) => v.talla)).size !== limpias.length) throw validacion('Las tallas no pueden repetirse');
  return limpias;
};

const validarColores = (cuerpo) => {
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
  const colores = validarColores(cuerpo);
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
          `INSERT INTO producto_variantes (producto_color_id, talla, precio, orden) VALUES (?, ?, ?, ?)
           ON CONFLICT(producto_color_id, talla) DO UPDATE SET orden = excluded.orden, activa = 1${v.soloTallas ? '' : `,
             precio = excluded.precio`}`,
          [productoColorId, v.talla, v.precio, j]);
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

// Sincroniza compatibilidad moto/casco del producto si vienen `modelosMoto`/`modelosCasco` (listas de ids).
const guardarCompatibilidad = async (productoId, cuerpo) => {
  if (Array.isArray(cuerpo.modelosMoto)) {
    const ids = [...new Set(cuerpo.modelosMoto.map(Number))];
    if (ids.some((i) => !Number.isInteger(i) || i < 1)) throw validacion('modelosMoto debe ser una lista de ids');
    await ejecutar('DELETE FROM producto_compatibilidad_moto WHERE producto_id = ?', [productoId]);
    for (const id of ids) await ejecutar('INSERT OR IGNORE INTO producto_compatibilidad_moto (producto_id, modelo_moto_id) VALUES (?, ?)', [productoId, id]);
  }
  if (Array.isArray(cuerpo.modelosCasco)) {
    const ids = [...new Set(cuerpo.modelosCasco.map(Number))];
    if (ids.some((i) => !Number.isInteger(i) || i < 1)) throw validacion('modelosCasco debe ser una lista de ids');
    await ejecutar('DELETE FROM producto_compatibilidad_casco WHERE producto_id = ?', [productoId]);
    for (const id of ids) await ejecutar('INSERT OR IGNORE INTO producto_compatibilidad_casco (producto_id, modelo_casco_id) VALUES (?, ?)', [productoId, id]);
  }
};

const despuesDeGuardarProducto = async (productoId, cuerpo) => {
  await guardarColores(productoId, cuerpo);
  await guardarCompatibilidad(productoId, cuerpo);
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
    ? await listar(`SELECT id, producto_color_id, talla, precio, orden FROM producto_variantes
                    WHERE producto_color_id IN (${colores.map(() => '?').join(',')}) ORDER BY orden, id`, colores.map((c) => c.id))
    : [];
  const [modelosMoto, modelosCasco, existenciasProductos, existenciasVariantes] = await Promise.all([
    ids.length
      ? listar(`SELECT producto_id, modelo_moto_id FROM producto_compatibilidad_moto WHERE producto_id IN (${ids.map(() => '?').join(',')})`, ids)
      : [],
    ids.length
      ? listar(`SELECT producto_id, modelo_casco_id FROM producto_compatibilidad_casco WHERE producto_id IN (${ids.map(() => '?').join(',')})`, ids)
      : [],
    existenciasDeProductos(ids),
    existenciasDeVariantes(variantes.map((v) => v.id)),
  ]);
  return filas.map((f) => {
    const existenciasProducto = existenciasProductos.find((e) => e.id === f.id)?.existencias ?? 0;
    const coloresProducto = colores.filter((c) => c.producto_id === f.id).map((c) => ({
      id: c.id, colorId: c.color_id, nombre: c.color_nombre, slug: c.color_slug,
      referencia: c.referencia, orden: c.orden, activo: Boolean(c.activo),
      variantes: variantes.filter((v) => v.producto_color_id === c.id)
        .map(({ id, talla, precio }) => ({
          id, talla, precio, existencias: existenciasVariantes.find((e) => e.id === id)?.existencias ?? 0,
        })),
    }));
    const todasVariantes = coloresProducto.flatMap((c) => c.variantes);
    return {
      ...f,
      // `disponible` ya no es una columna editable: se deriva de las existencias reales del inventario
      disponible: existenciasProducto > 0 ? 1 : 0,
      existencias: existenciasProducto,
      colores: coloresProducto,
      tallas: [...new Set(todasVariantes.map((v) => v.talla))],
      variantes: todasVariantes,
      modelosMoto: modelosMoto.filter((m) => m.producto_id === f.id).map((m) => m.modelo_moto_id),
      modelosCasco: modelosCasco.filter((m) => m.producto_id === f.id).map((m) => m.modelo_casco_id),
    };
  });
};

const productosCrud = crearCrud({
  tabla: 'productos',
  columnas: ['categoria_id', 'subcategoria_id', 'marca_id', 'nombre', 'slug', 'referencia', 'descripcion', 'precio', 'destacado', 'activo', 'guia_tallas_id'],
  orden: 'nombre',
  despuesDeGuardar: despuesDeGuardarProducto,
  enriquecer: async (fila) => {
    const enriquecida = await obtener(`${SELECT_PRODUCTO} WHERE p.id = ?`, [fila.id]);
    return (await conTallas([enriquecida]))[0];
  },
  normalizar: async (b, actual) => {
    validarColores(b);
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
      precio: b.precio === undefined ? (actual?.precio ?? null) : enteroOpcional(b.precio, 'precio'),
      destacado: bandera(b.destacado, actual?.destacado ?? 0),
      activo: bandera(b.activo, actual?.activo ?? 1),
      guia_tallas_id: guiaTallasId,
    };
  },
});

// Lista y detalle de productos en admin incluyen marca y tallas
const productos = Router();
productos.get('/', async (req, res, next) => {
  try { res.json({ datos: await conTallas(await listar(`${SELECT_PRODUCTO} ORDER BY p.nombre`)) }); } catch (e) { next(e); }
});
productos.get('/:id', async (req, res, next) => {
  try {
    const fila = await obtener(`${SELECT_PRODUCTO} WHERE p.id = ?`, [idValido(req.params.id)]);
    if (!fila) throw noEncontrado();
    res.json({ datos: (await conTallas([fila]))[0] });
  } catch (e) { next(e); }
});
productos.use(productosCrud);

const sincronizarProductos = async (promocionId, cuerpo) => {
  if (!Array.isArray(cuerpo.productos)) return;
  const ids = [...new Set(cuerpo.productos.map(Number))];
  if (ids.some((i) => !Number.isInteger(i) || i < 1)) throw validacion('productos debe ser una lista de ids');
  await ejecutar('DELETE FROM producto_promocion WHERE promocion_id = ?', [promocionId]);
  for (const id of ids) {
    await ejecutar('INSERT OR IGNORE INTO producto_promocion (producto_id, promocion_id) VALUES (?, ?)', [id, promocionId]);
  }
};

const promociones = crearCrud({
  tabla: 'promociones',
  columnas: ['titulo', 'descripcion', 'tipo', 'valor', 'condiciones', 'fecha_inicio', 'fecha_fin', 'activa', 'destacada'],
  orden: 'fecha_fin DESC',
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
  despuesDeGuardar: sincronizarProductos,
});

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
    };
    if (v.mapa_url && !/^https:\/\//.test(v.mapa_url)) throw validacion('mapa_url debe empezar por https://');
    await ejecutar(
      `INSERT INTO tienda (id, nombre, whatsapp, telefono, direccion, ciudad, horarios, mapa_url, descripcion)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, whatsapp = excluded.whatsapp, telefono = excluded.telefono,
         direccion = excluded.direccion, ciudad = excluded.ciudad, horarios = excluded.horarios,
         mapa_url = excluded.mapa_url, descripcion = excluded.descripcion`,
      [v.nombre, v.whatsapp, v.telefono, v.direccion, v.ciudad, v.horarios, v.mapa_url, v.descripcion]);
    res.json({ datos: await obtener('SELECT * FROM tienda WHERE id = 1') });
  } catch (e) { next(e); }
});

// Usuarios: nunca se devuelve password_hash
const usuarios = Router();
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
usuarios.get('/', async (req, res, next) => {
  try { res.json({ datos: await listar(`${SELECT_USUARIO} ORDER BY u.nombre`) }); } catch (e) { next(e); }
});
usuarios.post('/', async (req, res, next) => {
  try {
    const b = req.body || {};
    const email = textoRequerido(b.email, 'email', 200).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw validacion('Correo inválido');
    const hash = await bcrypt.hash(validarPassword(b.password), 12);
    const r = await ejecutar('INSERT INTO usuarios_admin (nombre, email, password_hash, rol_id) VALUES (?, ?, ?, ?)',
      [textoRequerido(b.nombre, 'nombre', 100), email, hash, await rolId(b.rol)]);
    res.status(201).json({ datos: await obtener(`${SELECT_USUARIO} WHERE u.id = ?`, [r.id]) });
  } catch (e) { next(e); }
});
usuarios.put('/:id', async (req, res, next) => {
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
usuarios.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (id === req.usuario.id) throw validacion('No puedes eliminar tu propio usuario');
    const r = await ejecutar('DELETE FROM usuarios_admin WHERE id = ?', [id]);
    if (!r.cambios) throw noEncontrado();
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = {
  categorias: categoriasAdmin, subcategorias, marcas: marcasAdmin, colores, productos, promociones, eventos, sedes, tienda, usuarios,
  motosModelos, cascosModelos,
  // Funciones puras exportadas solo para pruebas unitarias (no se usan fuera de este módulo en producción)
  validarColores, validarVariantesPlanas,
};
