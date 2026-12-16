#!/usr/bin/env node
// Menú de terminal para gestionar usuarios del panel admin.
// Uso: node data/usuarios.js   (o: npm run usuarios)
const readline = require('readline/promises');
const bcrypt = require('bcrypt');
const { ejecutar, obtener, listar, cerrar } = require('../src/infra/db/conexion');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
// Ctrl+D / fin de la entrada: cerrar la BD y salir sin error.
rl.on('close', () => cerrar().then(() => process.exit(0)));
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LARGO_MIN_PASSWORD = 8;

const preguntar = async (texto, porDefecto = '') => {
  const sufijo = porDefecto ? ` [${porDefecto}]` : '';
  const respuesta = (await rl.question(`${texto}${sufijo}: `)).trim();
  return respuesta || porDefecto;
};

async function preguntarPassword(texto) {
  // Oculta lo que se escribe reemplazando la salida mientras se lee.
  const escribirOriginal = rl._writeToOutput;
  rl._writeToOutput = (s) => {
    if (s.includes(texto)) escribirOriginal.call(rl, s);
    else if (!s.includes('\n')) escribirOriginal.call(rl, '*');
  };
  const valor = await rl.question(`${texto}: `);
  rl._writeToOutput = escribirOriginal;
  process.stdout.write('\n');
  return valor;
}

const listarRoles = () => listar('SELECT id, nombre FROM roles ORDER BY id');

async function elegirRol(actualId) {
  const roles = await listarRoles();
  if (!roles.length) throw new Error('No hay roles. Ejecuta primero: npm run seed');
  roles.forEach((r) => console.log(`  ${r.id}) ${r.nombre}`));
  const valor = await preguntar('Rol (id)', actualId ? String(actualId) : String(roles[0].id));
  const rol = roles.find((r) => String(r.id) === valor);
  if (!rol) throw new Error('Rol inválido');
  return rol.id;
}

async function pedirPasswordNueva() {
  const pass = await preguntarPassword('Contraseña');
  if (pass.length < LARGO_MIN_PASSWORD) throw new Error(`La contraseña debe tener al menos ${LARGO_MIN_PASSWORD} caracteres`);
  const confirmacion = await preguntarPassword('Confirmar contraseña');
  if (pass !== confirmacion) throw new Error('Las contraseñas no coinciden');
  return bcrypt.hash(pass, 12);
}

async function consultarUsuarios() {
  const filas = await listar(
    `SELECT u.id, u.nombre, u.email, r.nombre AS rol,
            CASE u.activo WHEN 1 THEN 'sí' ELSE 'no' END AS activo, u.creado_en
     FROM usuarios_admin u JOIN roles r ON r.id = u.rol_id ORDER BY u.id`
  );
  if (!filas.length) console.log('No hay usuarios registrados.');
  else console.table(filas);
}

async function crearUsuario() {
  const nombre = await preguntar('Nombre');
  if (!nombre) throw new Error('El nombre es obligatorio');
  const email = (await preguntar('Email')).toLowerCase();
  if (!EMAIL_VALIDO.test(email)) throw new Error('Email inválido');
  if (await obtener('SELECT id FROM usuarios_admin WHERE email = ?', [email])) {
    throw new Error('Ya existe un usuario con ese email');
  }
  const rolId = await elegirRol();
  const hash = await pedirPasswordNueva();
  const { id } = await ejecutar(
    'INSERT INTO usuarios_admin (nombre, email, password_hash, rol_id) VALUES (?, ?, ?, ?)',
    [nombre, email, hash, rolId]
  );
  console.log(`✔ Usuario creado con id ${id}`);
}

async function buscarUsuario() {
  await consultarUsuarios();
  const id = await preguntar('Id del usuario');
  const usuario = await obtener('SELECT id, nombre, email, rol_id, activo FROM usuarios_admin WHERE id = ?', [id]);
  if (!usuario) throw new Error('Usuario no encontrado');
  return usuario;
}

async function editarUsuario() {
  const u = await buscarUsuario();
  console.log('(Enter para conservar el valor actual)');
  const nombre = await preguntar('Nombre', u.nombre);
  const email = (await preguntar('Email', u.email)).toLowerCase();
  if (!EMAIL_VALIDO.test(email)) throw new Error('Email inválido');
  if (await obtener('SELECT id FROM usuarios_admin WHERE email = ? AND id <> ?', [email, u.id])) {
    throw new Error('Ese email ya lo usa otro usuario');
  }
  const rolId = await elegirRol(u.rol_id);
  const activo = (await preguntar('¿Activo? (s/n)', u.activo ? 's' : 'n')).toLowerCase() === 's' ? 1 : 0;
  await ejecutar('UPDATE usuarios_admin SET nombre = ?, email = ?, rol_id = ?, activo = ? WHERE id = ?', [
    nombre, email, rolId, activo, u.id,
  ]);
  console.log('✔ Usuario actualizado');
}

async function cambiarPassword() {
  const u = await buscarUsuario();
  const hash = await pedirPasswordNueva();
  await ejecutar('UPDATE usuarios_admin SET password_hash = ? WHERE id = ?', [hash, u.id]);
  console.log(`✔ Contraseña actualizada para ${u.email}`);
}

const opciones = {
  1: ['Consultar usuarios', consultarUsuarios],
  2: ['Crear usuario', crearUsuario],
  3: ['Editar usuario (nombre, email, rol, activo)', editarUsuario],
  4: ['Cambiar contraseña', cambiarPassword],
};

async function principal() {
  for (;;) {
    console.log('\n=== MotoPlanet · Usuarios admin ===');
    Object.entries(opciones).forEach(([k, [texto]]) => console.log(`  ${k}) ${texto}`));
    console.log('  0) Salir');
    const opcion = await preguntar('Opción');
    if (opcion === '0') break;
    const accion = opciones[opcion];
    if (!accion) {
      console.log('Opción inválida');
      continue;
    }
    try {
      await accion[1]();
    } catch (error) {
      console.log(`✖ ${error.message}`);
    }
  }
  rl.close();
}

principal().catch(async (error) => {
  if (error.code === 'ERR_USE_AFTER_CLOSE') return;
  console.error(error);
  await cerrar();
  process.exit(1);
});
