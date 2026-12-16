const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');
const { rutaDb } = require('../../config/entorno');

fs.mkdirSync(path.dirname(rutaDb), { recursive: true });
const db = new sqlite3.Database(rutaDb);
db.serialize(() => db.run('PRAGMA foreign_keys = ON'));

const ejecutar = (sql, params = []) =>
  new Promise((resolver, rechazar) => {
    db.run(sql, params, function (err) {
      if (err) return rechazar(err);
      resolver({ id: this.lastID, cambios: this.changes });
    });
  });

const obtener = (sql, params = []) =>
  new Promise((resolver, rechazar) => {
    db.get(sql, params, (err, fila) => (err ? rechazar(err) : resolver(fila)));
  });

const listar = (sql, params = []) =>
  new Promise((resolver, rechazar) => {
    db.all(sql, params, (err, filas) => (err ? rechazar(err) : resolver(filas)));
  });

const exec = (sql) =>
  new Promise((resolver, rechazar) => {
    db.exec(sql, (err) => (err ? rechazar(err) : resolver()));
  });

const cerrar = () => new Promise((resolver) => db.close(() => resolver()));

module.exports = { db, ejecutar, obtener, listar, exec, cerrar };
