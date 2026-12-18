const { Router } = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { carpetaUploads, tamanoMaxImagenBytes } = require('../../config/entorno');
const { ejecutar, obtener, listar } = require('../../infra/db/conexion');
const { validacion, textoOpcional } = require('../../shared/validacion');
const { noEncontrado } = require('../../shared/errores');
const { idValido } = require('./crud');
const { requerirRol } = require('./sesion');

const soloAdminImagenes = requerirRol('administrador');

const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

fs.mkdirSync(carpetaUploads, { recursive: true });

const subida = multer({
  storage: multer.diskStorage({
    destination: carpetaUploads,
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${TIPOS[file.mimetype]}`),
  }),
  limits: { fileSize: tamanoMaxImagenBytes, files: 1 },
  fileFilter: (req, file, cb) =>
    TIPOS[file.mimetype] ? cb(null, true) : cb(validacion('Solo se permiten imágenes JPG, PNG o WebP')),
});

// Comprueba la firma real del archivo, no solo el tipo declarado por el cliente
const firmaValida = (ruta, mimetype) => {
  const b = Buffer.alloc(12);
  const fd = fs.openSync(ruta, 'r');
  fs.readSync(fd, b, 0, 12, 0);
  fs.closeSync(fd);
  if (mimetype === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8;
  if (mimetype === 'image/png') return b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  return b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP';
};

const borrarArchivo = (ruta) => fs.promises.unlink(path.join(carpetaUploads, path.basename(ruta))).catch(() => {});

// Recibe un único archivo en el campo `imagen`, valida tamaño y firma; resuelve con req.file.
// Si falla, borra el archivo temporal y rechaza con error 422. Reutilizable por otros módulos.
const recibirImagen = (req, res) => new Promise((resolver, rechazar) => {
  subida.single('imagen')(req, res, async (errSubida) => {
    try {
      if (errSubida) {
        if (errSubida.code === 'LIMIT_FILE_SIZE') throw validacion('La imagen supera el tamaño máximo de 3 MB');
        throw errSubida;
      }
      if (!req.file) throw validacion('Debes enviar el archivo en el campo "imagen"');
      if (!firmaValida(req.file.path, req.file.mimetype)) throw validacion('El archivo no es una imagen válida');
      resolver(req.file);
    } catch (e) {
      if (req.file) await borrarArchivo(req.file.filename);
      rechazar(e);
    }
  });
});

const router = Router();

router.get('/productos/:id/imagenes', soloAdminImagenes, async (req, res, next) => {
  try {
    res.json({ datos: await listar('SELECT * FROM producto_imagenes WHERE producto_id = ? ORDER BY principal DESC, orden, id', [idValido(req.params.id)]) });
  } catch (e) { next(e); }
});

router.post('/productos/:id/imagenes', soloAdminImagenes, async (req, res, next) => {
  try {
    await recibirImagen(req, res);
  } catch (e) { return next(e); }
  try {
    const productoId = idValido(req.params.id);
    if (!(await obtener('SELECT id FROM productos WHERE id = ?', [productoId]))) {
      throw noEncontrado('El producto no existe', 'PRODUCTO_NO_ENCONTRADO');
    }
    const { total } = await obtener('SELECT COUNT(*) AS total FROM producto_imagenes WHERE producto_id = ?', [productoId]);
    const ruta = `/uploads/${req.file.filename}`;
    const r = await ejecutar(
      'INSERT INTO producto_imagenes (producto_id, ruta, texto_alt, orden, principal) VALUES (?, ?, ?, ?, ?)',
      [productoId, ruta, textoOpcional(req.body?.texto_alt, 'texto_alt', 200), total, total === 0 ? 1 : 0]);
    res.status(201).json({ datos: await obtener('SELECT * FROM producto_imagenes WHERE id = ?', [r.id]) });
  } catch (e) {
    await borrarArchivo(req.file.filename);
    next(e);
  }
});

router.put('/imagenes/:id', soloAdminImagenes, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const img = await obtener('SELECT * FROM producto_imagenes WHERE id = ?', [id]);
    if (!img) throw noEncontrado();
    const b = req.body || {};
    if (b.principal === true) await ejecutar('UPDATE producto_imagenes SET principal = 0 WHERE producto_id = ?', [img.producto_id]);
    await ejecutar('UPDATE producto_imagenes SET texto_alt = ?, orden = ?, principal = ? WHERE id = ?',
      [textoOpcional(b.texto_alt ?? img.texto_alt, 'texto_alt', 200), Number.isInteger(b.orden) ? b.orden : img.orden,
        b.principal === true ? 1 : b.principal === false ? 0 : img.principal, id]);
    res.json({ datos: await obtener('SELECT * FROM producto_imagenes WHERE id = ?', [id]) });
  } catch (e) { next(e); }
});

router.delete('/imagenes/:id', soloAdminImagenes, async (req, res, next) => {
  try {
    const id = idValido(req.params.id);
    const img = await obtener('SELECT * FROM producto_imagenes WHERE id = ?', [id]);
    if (!img) throw noEncontrado();
    await ejecutar('DELETE FROM producto_imagenes WHERE id = ?', [id]);
    await borrarArchivo(img.ruta);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = { router, borrarArchivo, subida, firmaValida, recibirImagen };
