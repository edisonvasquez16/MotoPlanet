const bcrypt = require('bcrypt');
const { ejecutar, obtener, cerrar } = require('./conexion');
const { migrar } = require('./migrar');
const datos = require('./datos-semilla');
const { adminInicial } = require('../../config/entorno');

async function sembrar() {
  await migrar();
  await ejecutar('BEGIN');
  try {
    for (const c of datos.categorias) {
      await ejecutar(
        `INSERT INTO categorias (nombre, slug, orden, admite_subcategorias) VALUES (?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET nombre = excluded.nombre, orden = excluded.orden`,
        [c.nombre, c.slug, c.orden, c.admite_subcategorias]
      );
    }
    for (const m of datos.marcas) {
      await ejecutar(
        `INSERT INTO marcas (nombre, slug) VALUES (?, ?)
         ON CONFLICT(slug) DO UPDATE SET nombre = excluded.nombre`,
        [m.nombre, m.slug]
      );
    }
    for (const p of datos.productos) {
      // La marca solo se asigna si el producto aún no tiene una (no pisa ediciones del panel)
      await ejecutar(
        `INSERT INTO productos (categoria_id, nombre, slug, referencia, descripcion, precio, disponible, destacado, marca_id, creado_en)
         VALUES ((SELECT id FROM categorias WHERE slug = ?), ?, ?, ?, ?, ?, ?, ?,
                 (SELECT id FROM marcas WHERE slug = ?), datetime('now', ?))
         ON CONFLICT(slug) DO UPDATE SET nombre = excluded.nombre, descripcion = excluded.descripcion,
           precio = excluded.precio, disponible = excluded.disponible, destacado = excluded.destacado,
           marca_id = COALESCE(productos.marca_id, excluded.marca_id), creado_en = excluded.creado_en`,
        [p.categoria, p.nombre, p.slug, p.referencia, p.descripcion, p.precio, p.disponible, p.destacado,
          p.marca, `-${p.diasAtras} days`]
      );
      // Solo crea variantes faltantes; no pisa precio/disponibilidad editados desde el panel
      for (const [i, v] of p.variantes.entries()) {
        await ejecutar(
          `INSERT OR IGNORE INTO producto_variantes (producto_id, talla, precio, orden)
           VALUES ((SELECT id FROM productos WHERE slug = ?), ?, ?, ?)`, [p.slug, v.talla, v.precio ?? null, i]);
      }
    }
    for (const pr of datos.promociones) {
      await ejecutar(
        `INSERT INTO promociones (titulo, descripcion, tipo, valor, condiciones, fecha_inicio, fecha_fin, destacada)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(titulo) DO UPDATE SET descripcion = excluded.descripcion, tipo = excluded.tipo, valor = excluded.valor,
           condiciones = excluded.condiciones, fecha_inicio = excluded.fecha_inicio, fecha_fin = excluded.fecha_fin,
           destacada = excluded.destacada`,
        [pr.titulo, pr.descripcion, pr.tipo, pr.valor, pr.condiciones, pr.fecha_inicio, pr.fecha_fin, pr.destacada]
      );
      for (const slug of pr.productos) {
        await ejecutar(
          `INSERT OR IGNORE INTO producto_promocion (producto_id, promocion_id)
           VALUES ((SELECT id FROM productos WHERE slug = ?), (SELECT id FROM promociones WHERE titulo = ?))`,
          [slug, pr.titulo]
        );
      }
    }
    for (const e of datos.eventos) {
      await ejecutar(
        `INSERT INTO eventos (titulo, descripcion, fecha_inicio, fecha_fin, lugar) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(titulo, fecha_inicio) DO UPDATE SET descripcion = excluded.descripcion, lugar = excluded.lugar`,
        [e.titulo, e.descripcion, e.fecha_inicio, e.fecha_fin, e.lugar]
      );
    }
    // La fila de tienda solo se crea; no se pisan cambios hechos desde el panel
    const t = datos.tienda;
    await ejecutar(
      `INSERT OR IGNORE INTO tienda (id, nombre, whatsapp, telefono, direccion, ciudad, horarios, mapa_url, descripcion)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [t.nombre, t.whatsapp, t.telefono, t.direccion, t.ciudad, t.horarios, t.mapa_url, t.descripcion]
    );
    for (const rol of datos.roles) {
      await ejecutar('INSERT OR IGNORE INTO roles (nombre) VALUES (?)', [rol]);
    }
    if (adminInicial.email && adminInicial.password) {
      const hash = await bcrypt.hash(adminInicial.password, 12);
      await ejecutar(
        `INSERT OR IGNORE INTO usuarios_admin (nombre, email, password_hash, rol_id)
         VALUES (?, ?, ?, (SELECT id FROM roles WHERE nombre = 'administrador'))`,
        [adminInicial.nombre, adminInicial.email.toLowerCase(), hash]
      );
    }
    // Hero slides: solo si la tabla está vacía (idempotente; no pisa lo configurado en el panel)
    const { total: totalSlides } = await obtener('SELECT COUNT(*) AS total FROM hero_slides');
    if (totalSlides === 0) {
      for (const [i, s] of datos.heroSlides.entries()) {
        await ejecutar(
          `INSERT INTO hero_slides (tipo, promocion_id, producto_id, evento_id, titulo, descripcion, imagen_ruta,
             cta_texto, cta_url, posicion, duracion_segundos)
           VALUES (?, ${s.tipo === 'promocion' ? s.sqlRef : 'NULL'}, ${s.tipo === 'producto' ? s.sqlRef : 'NULL'},
             ${s.tipo === 'evento' ? s.sqlRef : 'NULL'}, ?, ?, ?, ?, ?, ?, ?)`,
          [s.tipo, s.titulo ?? null, s.descripcion ?? null, s.imagen_ruta ?? null, s.cta_texto ?? null,
            s.cta_url ?? null, i, s.duracion_segundos]);
      }
    }
    await ejecutar('COMMIT');
  } catch (error) {
    await ejecutar('ROLLBACK');
    throw error;
  }
}

module.exports = { sembrar };

if (require.main === module) {
  sembrar()
    .then(async () => {
      const r = await obtener('SELECT (SELECT COUNT(*) FROM productos) AS productos, (SELECT COUNT(*) FROM categorias) AS categorias, (SELECT COUNT(*) FROM marcas) AS marcas, (SELECT COUNT(*) FROM producto_variantes) AS variantes, (SELECT COUNT(*) FROM producto_promocion) AS promo_prod');
      console.log('Seed completado:', r);
      await cerrar();
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
