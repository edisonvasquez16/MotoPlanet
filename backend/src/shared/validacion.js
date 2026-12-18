const { parametroInvalido, ErrorApi } = require('./errores');

const aEnteroPositivo = (valor, nombre, { defecto, min = 1, max = Number.MAX_SAFE_INTEGER } = {}) => {
  if (valor === undefined || valor === '') return defecto;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw parametroInvalido(`El parámetro ${nombre} debe ser un entero entre ${min} y ${max}`);
  }
  return n;
};

const aBooleano = (valor, nombre) => {
  if (valor === undefined || valor === '') return undefined;
  if (['1', 'true'].includes(String(valor))) return true;
  if (['0', 'false'].includes(String(valor))) return false;
  throw parametroInvalido(`El parámetro ${nombre} debe ser true o false`);
};

const esFechaIso = (valor) => typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor) && !Number.isNaN(Date.parse(valor));

const hoyIso = () => {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
};

const slugificar = (texto) =>
  String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const validacion = (mensaje) => new ErrorApi(422, 'VALIDACION', mensaje);

const textoRequerido = (valor, nombre, max = 500) => {
  if (typeof valor !== 'string' || !valor.trim()) throw validacion(`El campo ${nombre} es obligatorio`);
  if (valor.length > max) throw validacion(`El campo ${nombre} supera ${max} caracteres`);
  return valor.trim();
};

const textoOpcional = (valor, nombre, max = 2000) => {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'string' || valor.length > max) throw validacion(`El campo ${nombre} no es válido`);
  return valor.trim();
};

const enteroOpcional = (valor, nombre, min = 0) => {
  if (valor === undefined || valor === null || valor === '') return null;
  if (!Number.isInteger(valor) || valor < min) throw validacion(`El campo ${nombre} debe ser un entero >= ${min}`);
  return valor;
};

const bandera = (valor, defecto = 0) => {
  if (valor === undefined) return defecto;
  return valor === true || valor === 1 || valor === '1' ? 1 : 0;
};

// Número decimal opcional dentro de un rango (ej. porcentajes). null si no viene valor.
const decimalOpcional = (valor, nombre, min = 0, max = 100) => {
  if (valor === undefined || valor === null || valor === '') return null;
  const n = Number(valor);
  if (Number.isNaN(n) || n < min || n > max) throw validacion(`El campo ${nombre} debe ser un número entre ${min} y ${max}`);
  return n;
};

module.exports = {
  aEnteroPositivo, aBooleano, esFechaIso, hoyIso, slugificar,
  validacion, textoRequerido, textoOpcional, enteroOpcional, bandera, decimalOpcional,
};
