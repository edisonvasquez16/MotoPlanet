class ErrorApi extends Error {
  constructor(estado, codigo, mensaje) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
  }
}

const parametroInvalido = (mensaje) => new ErrorApi(400, 'PARAMETRO_INVALIDO', mensaje);
const noEncontrado = (mensaje = 'Recurso no encontrado', codigo = 'NO_ENCONTRADO') =>
  new ErrorApi(404, codigo, mensaje);

module.exports = { ErrorApi, parametroInvalido, noEncontrado };
