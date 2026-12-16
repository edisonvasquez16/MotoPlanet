const bcrypt = require('bcrypt');
const { crearCrud, idValido } = require('./crud');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const {
  validacion, textoRequerido, textoOpcional, enteroOpcional, bandera, slugificar, esFechaIso,
} = require('../../shared/validacion');
const { Router } = require('express');
const { noEncontrado, ErrorApi } = require('../../shared/errores');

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
  columnas: ['nombre', 'slug', 'activa'],
  orden: 'nombre',
  normalizar: (b, actual) => {
    const nombre = textoRequerido(b.nombre ?? actual?.nombre, 'nombre', 80);
    return {
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      activa: bandera(b.activa, actual?.activa ?? 1),
    };
  },
});

// Valida variantes (máx. 20, talla 1–10 caracteres, sin duplicados). Acepta `variantes: [{talla, precio?, disponible?}]`
// o, por compatibilidad, `tallas: string[]`. undefined si no viene ninguno.
const validarVariantes = (cuerpo) => {
  const crudo = cuerpo.variantes !== undefined ? cuerpo.variantes
    : cuerpo.tallas !== undefined ? (Array.isArray(cuerpo.tallas) ? cuerpo.tallas.map((talla) => ({ talla })) : cuerpo.tallas)
      : undefined;
  if (crudo === undefined) return undefined;
  const soloTallas = cuerpo.variantes === undefined;
  if (!Array.isArray(crudo) || crudo.length > 20) throw validacion('variantes debe ser una lista de máximo 20 elementos');
  const limpias = crudo.map((v) => {
    const talla = typeof v?.talla === 'string' ? v.talla.trim() : '';
    if (!talla || talla.length > 10) throw validacion('Cada talla debe tener entre 1 y 10 caracteres');
    const disponible = v.disponible === undefined || v.disponible === null ? null : bandera(v.disponible);
    return { talla: /^[a-z]+$/i.test(talla) ? talla.toUpperCase() : talla, precio: enteroOpcional(v.precio, 'precio de variante'), disponible, soloTallas };
  });
  if (new Set(limpias.map((v) => v.talla)).size !== limpias.length) throw validacion('Las tallas no pueden repetirse');
  return limpias;
};

// UPSERT por talla: conserva el id de las variantes existentes (las listas de consulta guardadas lo usan)
const guardarVariantes = async (productoId, cuerpo) => {
  const variantes = validarVariantes(cuerpo);
  if (variantes === undefined) return;
  await ejecutar('BEGIN');
  try {
    const tallas = variantes.map((v) => v.talla);
    await ejecutar(
      `DELETE FROM producto_variantes WHERE producto_id = ?${tallas.length ? ` AND talla NOT IN (${tallas.map(() => '?').join(',')})` : ''}`,
      [productoId, ...tallas]);
    for (const [i, v] of variantes.entries()) {
      await ejecutar(
        `INSERT INTO producto_variantes (producto_id, talla, precio, disponible, orden) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(producto_id, talla) DO UPDATE SET orden = excluded.orden, activa = 1${v.soloTallas ? '' : `,
           precio = excluded.precio, disponible = excluded.disponible`}`,
        [productoId, v.talla, v.precio, v.disponible, i]);
    }
    await ejecutar('COMMIT');
  } catch (e) {
    await ejecutar('ROLLBACK');
    throw e;
  }
};

const SELECT_PRODUCTO = `SELECT p.*, (SELECT m.nombre FROM marcas m WHERE m.id = p.marca_id) AS marca FROM productos p`;
const conTallas = async (filas) => {
  const ids = filas.map((f) => f.id);
  const variantes = ids.length
    ? await listar(`SELECT id, producto_id, talla, precio, disponible, orden FROM producto_variantes
                    WHERE producto_id IN (${ids.map(() => '?').join(',')}) ORDER BY orden, id`, ids)
    : [];
  return filas.map((f) => {
    const propias = variantes.filter((v) => v.producto_id === f.id)
      .map(({ id, talla, precio, disponible }) => ({ id, talla, precio, disponible }));
    return { ...f, tallas: propias.map((v) => v.talla), variantes: propias };
  });
};

const productosCrud = crearCrud({
  tabla: 'productos',
  columnas: ['categoria_id', 'subcategoria_id', 'marca_id', 'nombre', 'slug', 'referencia', 'descripcion', 'precio', 'disponible', 'destacado', 'activo'],
  orden: 'nombre',
  despuesDeGuardar: guardarVariantes,
  enriquecer: async (fila) => {
    const enriquecida = await obtener(`${SELECT_PRODUCTO} WHERE p.id = ?`, [fila.id]);
    return (await conTallas([enriquecida]))[0];
  },
  normalizar: async (b, actual) => {
    validarVariantes(b);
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
    const disponible = b.disponible === undefined ? (actual?.disponible ?? null) : b.disponible === null ? null : bandera(b.disponible);
    return {
      categoria_id: categoriaId,
      subcategoria_id: subcategoriaId,
      marca_id: marcaId,
      nombre,
      slug: slugificar(b.slug || nombre) || (() => { throw validacion('El slug no es válido'); })(),
      referencia: textoOpcional(b.referencia ?? actual?.referencia, 'referencia', 60),
      descripcion: textoOpcional(b.descripcion ?? actual?.descripcion, 'descripcion'),
      precio: b.precio === undefined ? (actual?.precio ?? null) : enteroOpcional(b.precio, 'precio'),
      disponible,
      destacado: bandera(b.destacado, actual?.destacado ?? 0),
      activo: bandera(b.activo, actual?.activo ?? 1),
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

module.exports = { categorias: categoriasAdmin, subcategorias, marcas, productos, promociones, eventos, sedes, tienda, usuarios };
