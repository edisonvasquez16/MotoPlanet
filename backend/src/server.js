const app = require('./app');
const { puerto } = require('./config/entorno');
const { migrar } = require('./infra/db/migrar');

migrar()
  .then(() => app.listen(puerto, () => console.log(`API MotoPlanet en http://localhost:${puerto}`)))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
