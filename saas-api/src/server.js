'use strict';

const app = require('./app');
const { env } = require('./config/env');

app.listen(env.port, () => {
  console.log(`🚀 POS Percetakan SaaS API berjalan di http://localhost:${env.port}`);
});
