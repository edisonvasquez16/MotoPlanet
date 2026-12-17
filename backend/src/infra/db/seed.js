const bcrypt = require('bcrypt');
const { ejecutar, obtener, cerrar } = require('./conexion');
const { iniciarEsquema } = require('./iniciar');
const datos = require('./datos-semilla');
const { adminInicial } = require('../../config/entorno');

async function sembrar() {
  await iniciarEsquema();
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
        `INSERT INTO marcas (nombre, slug, tipos) VALUES (?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET nombre = excluded.nombre, tipos = excluded.tipos`,
        [m.nombre, m.slug, m.tipos]
      );
    }
    for (const p of datos.productos) {
      // La referencia vive a nivel de color (tabla producto_colores, ver esquema.sql);
      // `productos` ya no recibe `referencia` directamente desde el seed.
      await ejecutar(
        `INSERT INTO productos (categoria_id, nombre, slug, descripcion, precio, destacado, marca_id, creado_en)
         VALUES ((SELECT id FROM categorias WHERE slug = ?), ?, ?, ?, ?, ?,
                 (SELECT id FROM marcas WHERE slug = ?), datetime('now', ?))
         ON CONFLICT(slug) DO UPDATE SET nombre = excluded.nombre, descripcion = excluded.descripcion,
           precio = excluded.precio, destacado = excluded.destacado,
           marca_id = COALESCE(productos.marca_id, excluded.marca_id), creado_en = excluded.creado_en`,
        [p.categoria, p.nombre, p.slug, p.descripcion, p.precio, p.destacado, p.marca, `-${p.diasAtras} days`]
      );
      // Solo crea colores/variantes faltantes; no pisa precio/disponibilidad/referencia editados desde el panel
      for (const col of p.colores) {
        await ejecutar(
          `INSERT OR IGNORE INTO producto_colores (producto_id, color_id, referencia, orden)
           VALUES ((SELECT id FROM productos WHERE slug = ?), (SELECT id FROM colores WHERE slug = ?), ?, ?)`,
          [p.slug, col.color, col.referencia ?? null, col.orden]
        );
        for (const [i, v] of col.variantes.entries()) {
          await ejecutar(
            `INSERT OR IGNORE INTO producto_variantes (producto_color_id, talla, precio, orden)
             VALUES ((SELECT id FROM producto_colores WHERE producto_id = (SELECT id FROM productos WHERE slug = ?)
                      AND color_id = (SELECT id FROM colores WHERE slug = ?)), ?, ?, ?)`,
            [p.slug, col.color, v.talla, v.precio ?? null, i]
          );
        }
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

    // Guías de tallas de ejemplo (idempotente: se busca por marca_id + nombre antes de crear).
    for (const g of datos.guiasTallas) {
      const existente = await obtener(
        `SELECT id FROM guias_tallas WHERE marca_id = (SELECT id FROM marcas WHERE slug = ?) AND nombre = ?`,
        [g.marca, g.nombre]
      );
      if (existente) continue;
      const { id: guiaId } = await ejecutar(
        `INSERT INTO guias_tallas (marca_id, nombre, categoria_id, unidad)
         VALUES ((SELECT id FROM marcas WHERE slug = ?), ?, (SELECT id FROM categorias WHERE slug = ?), ?)`,
        [g.marca, g.nombre, g.categoria, g.unidad]
      );
      for (const fila of g.filas) {
        await ejecutar(
          `INSERT INTO guia_tallas_filas (guia_id, talla, medida_1, medida_2, equivalencia, orden) VALUES (?, ?, ?, ?, ?, ?)`,
          [guiaId, fila.talla, fila.medida_1, fila.medida_2, fila.equivalencia, fila.orden]
        );
      }
    }
    // Enlaza guia_tallas_id en los productos que la referencian (se hace tras sembrar las guías
    // para que ya existan, y solo si el producto aún no tiene una asignada desde el panel).
    for (const p of datos.productos.filter((p) => p.guiaTallas)) {
      const [marcaGuia, tipoProducto] = p.guiaTallas.split(':');
      const categoriaGuia = datos.guiasTallas.find((g) => g.marca === marcaGuia && g.clave.endsWith(`:${tipoProducto}`))?.categoria;
      await ejecutar(
        `UPDATE productos SET guia_tallas_id = (
           SELECT id FROM guias_tallas WHERE marca_id = (SELECT id FROM marcas WHERE slug = ?)
             AND categoria_id = (SELECT id FROM categorias WHERE slug = ?))
         WHERE slug = ? AND guia_tallas_id IS NULL`,
        [marcaGuia, categoriaGuia, p.slug]
      );
    }

    // Modelos de moto/casco de ejemplo.
    for (const m of datos.modelosMoto) {
      await ejecutar(
        `INSERT INTO modelos_moto (marca_id, nombre, slug, anio_inicio, anio_fin)
         VALUES ((SELECT id FROM marcas WHERE slug = ?), ?, ?, ?, ?)
         ON CONFLICT(marca_id, nombre) DO UPDATE SET anio_inicio = excluded.anio_inicio, anio_fin = excluded.anio_fin`,
        [m.marca, m.nombre, m.slug, m.anio_inicio, m.anio_fin]
      );
    }
    for (const m of datos.modelosCasco) {
      await ejecutar(
        `INSERT INTO modelos_casco (marca_id, nombre, slug)
         VALUES ((SELECT id FROM marcas WHERE slug = ?), ?, ?)
         ON CONFLICT(marca_id, nombre) DO NOTHING`,
        [m.marca, m.nombre, m.slug]
      );
    }

    // Compatibilidades de ejemplo (van tras sembrar modelos_moto/modelos_casco para que ya existan).
    for (const p of datos.productos) {
      for (const clave of p.compatibilidadMoto) {
        const [marcaModelo, slugModelo] = clave.split(':');
        await ejecutar(
          `INSERT OR IGNORE INTO producto_compatibilidad_moto (producto_id, modelo_moto_id)
           VALUES ((SELECT id FROM productos WHERE slug = ?),
                   (SELECT id FROM modelos_moto WHERE marca_id = (SELECT id FROM marcas WHERE slug = ?) AND slug = ?))`,
          [p.slug, marcaModelo, slugModelo]
        );
      }
      for (const clave of p.compatibilidadCasco) {
        const [marcaModelo, slugModelo] = clave.split(':');
        await ejecutar(
          `INSERT OR IGNORE INTO producto_compatibilidad_casco (producto_id, modelo_casco_id)
           VALUES ((SELECT id FROM productos WHERE slug = ?),
                   (SELECT id FROM modelos_casco WHERE marca_id = (SELECT id FROM marcas WHERE slug = ?) AND slug = ?))`,
          [p.slug, marcaModelo, slugModelo]
        );
      }
    }

    // Inventario inicial repartido entre sedes (idempotente: no inserta si ya existe el registro
    // para esa combinación sede+variante/producto, según los índices únicos parciales de 012).
    for (const inv of datos.inventarioInicial) {
      const sedeId = (await obtener('SELECT id FROM sedes WHERE nombre = ?', [inv.sede])).id;
      let inventarioId;
      if (inv.talla) {
        const variante = await obtener(
          `SELECT v.id FROM producto_variantes v JOIN producto_colores pc ON pc.id = v.producto_color_id
           WHERE pc.producto_id = (SELECT id FROM productos WHERE slug = ?)
             AND pc.color_id = (SELECT id FROM colores WHERE slug = ?) AND v.talla = ?`,
          [inv.producto, inv.color, inv.talla]
        );
        const existente = await obtener(
          'SELECT id FROM inventario WHERE sede_id = ? AND producto_variante_id = ?', [sedeId, variante.id]
        );
        if (existente) continue;
        const r = await ejecutar(
          'INSERT INTO inventario (sede_id, producto_variante_id, cantidad) VALUES (?, ?, ?)',
          [sedeId, variante.id, inv.cantidad]
        );
        inventarioId = r.id;
      } else {
        const productoId = (await obtener('SELECT id FROM productos WHERE slug = ?', [inv.producto])).id;
        const existente = await obtener(
          'SELECT id FROM inventario WHERE sede_id = ? AND producto_id = ?', [sedeId, productoId]
        );
        if (existente) continue;
        const r = await ejecutar(
          'INSERT INTO inventario (sede_id, producto_id, cantidad) VALUES (?, ?, ?)',
          [sedeId, productoId, inv.cantidad]
        );
        inventarioId = r.id;
      }
      await ejecutar(
        `INSERT INTO movimientos_inventario (inventario_id, tipo, cantidad, motivo) VALUES (?, 'entrada', ?, 'Inventario inicial (seed)')`,
        [inventarioId, inv.cantidad]
      );
    }

    // Contactos de ejemplo (idempotente: solo se crean si el teléfono no existe aún).
    for (const c of datos.contactos) {
      const existente = await obtener('SELECT id FROM contactos WHERE telefono = ?', [c.telefono]);
      if (existente) continue;
      const { id: contactoId } = await ejecutar(
        `INSERT INTO contactos (nombre, telefono, estado, origen, sede_id, observaciones)
         VALUES (?, ?, ?, ?, (SELECT id FROM sedes WHERE nombre = ?), ?)`,
        [c.nombre, c.telefono, c.estado, c.origen, c.sede, c.observaciones]
      );
      for (const cp of c.productos) {
        await ejecutar(
          `INSERT INTO contacto_productos (contacto_id, producto_id, producto_color_id, producto_variante_id, nota)
           VALUES (?, (SELECT id FROM productos WHERE slug = ?),
                   (SELECT id FROM producto_colores WHERE producto_id = (SELECT id FROM productos WHERE slug = ?) AND color_id = (SELECT id FROM colores WHERE slug = ?)),
                   (SELECT v.id FROM producto_variantes v JOIN producto_colores pc ON pc.id = v.producto_color_id
                    WHERE pc.producto_id = (SELECT id FROM productos WHERE slug = ?) AND pc.color_id = (SELECT id FROM colores WHERE slug = ?) AND v.talla = ?),
                   ?)`,
          [contactoId, cp.producto, cp.producto, cp.color, cp.producto, cp.color, cp.talla, cp.nota]
        );
      }
      for (const h of c.historial) {
        await ejecutar(
          `INSERT INTO contacto_historial (contacto_id, estado_anterior, estado_nuevo, comentario) VALUES (?, ?, ?, ?)`,
          [contactoId, h.estado_anterior, h.estado_nuevo, h.comentario]
        );
      }
      if (c.venta) {
        const { id: ventaId } = await ejecutar(
          `INSERT INTO ventas (contacto_id, sede_id) VALUES (?, (SELECT id FROM sedes WHERE nombre = ?))`,
          [contactoId, c.venta.sede]
        );
        for (const it of c.venta.items) {
          await ejecutar(
            `INSERT INTO venta_items (venta_id, producto_id, producto_color_id, producto_variante_id, cantidad, precio_unitario)
             VALUES (?, (SELECT id FROM productos WHERE slug = ?),
                     (SELECT id FROM producto_colores WHERE producto_id = (SELECT id FROM productos WHERE slug = ?) AND color_id = (SELECT id FROM colores WHERE slug = ?)),
                     (SELECT v.id FROM producto_variantes v JOIN producto_colores pc ON pc.id = v.producto_color_id
                      WHERE pc.producto_id = (SELECT id FROM productos WHERE slug = ?) AND pc.color_id = (SELECT id FROM colores WHERE slug = ?) AND v.talla = ?),
                     ?, ?)`,
            [ventaId, it.producto, it.producto, it.color, it.producto, it.color, it.talla, it.cantidad, it.precio_unitario]
          );
          // Descuenta el inventario de la sede de la venta (parte del dato de ejemplo del seed;
          // la automatización real del flujo "confirmar venta" la implementará el módulo `ventas`).
          const inv = await obtener(
            `SELECT i.id FROM inventario i
             WHERE i.sede_id = (SELECT id FROM sedes WHERE nombre = ?)
               AND i.producto_variante_id = (SELECT v.id FROM producto_variantes v JOIN producto_colores pc ON pc.id = v.producto_color_id
                 WHERE pc.producto_id = (SELECT id FROM productos WHERE slug = ?) AND pc.color_id = (SELECT id FROM colores WHERE slug = ?) AND v.talla = ?)`,
            [c.venta.sede, it.producto, it.color, it.talla]
          );
          if (inv) {
            await ejecutar('UPDATE inventario SET cantidad = cantidad - ? WHERE id = ?', [it.cantidad, inv.id]);
            await ejecutar(
              `INSERT INTO movimientos_inventario (inventario_id, tipo, cantidad, motivo) VALUES (?, 'salida', ?, 'Venta confirmada (seed)')`,
              [inv.id, it.cantidad]
            );
          }
        }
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
      const r = await obtener(`SELECT
        (SELECT COUNT(*) FROM productos) AS productos, (SELECT COUNT(*) FROM categorias) AS categorias,
        (SELECT COUNT(*) FROM marcas) AS marcas, (SELECT COUNT(*) FROM producto_colores) AS colores_producto,
        (SELECT COUNT(*) FROM producto_variantes) AS variantes, (SELECT COUNT(*) FROM producto_promocion) AS promo_prod,
        (SELECT COUNT(*) FROM guias_tallas) AS guias_tallas, (SELECT COUNT(*) FROM modelos_moto) AS modelos_moto,
        (SELECT COUNT(*) FROM modelos_casco) AS modelos_casco, (SELECT COUNT(*) FROM inventario) AS inventario,
        (SELECT COUNT(*) FROM contactos) AS contactos, (SELECT COUNT(*) FROM ventas) AS ventas`);
      console.log('Seed completado:', r);
      await cerrar();
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
