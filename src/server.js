'use strict';

const path = require('node:path');
const { createApp } = require('./app');
const { openDatabase } = require('./db');

const port = Number(process.env.PORT) || 3000;
// Só o Docker precisa de outro valor; fora dele a aplicação fica apenas no próprio computador.
const host = process.env.HOST || '127.0.0.1';
const file = process.env.AGENDA_DB || path.join(__dirname, '..', 'data', 'agenda.db');

const app = createApp({
  db: openDatabase(file),
  secureCookie: process.env.COOKIE_SECURE === '1',
  publicHost: process.env.PUBLIC_HOST,
});

app.listen(port, host, (error) => {
  if (error) {
    console.error(`Não foi possível arrancar na porta ${port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`Agenda telefónica em http://127.0.0.1:${port}`);
});
