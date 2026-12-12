'use strict';

const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
const { createAuth } = require('./auth');
const { createContacts, validateContact } = require('./contacts');
const views = require('./views');

const COOKIE = 'agenda_sessao';

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  // "no-referrer" faria o browser enviar "Origin: null" nos formulários.
  'Referrer-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};

const text = (value) => (typeof value === 'string' ? value : '');

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}

function sameToken(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function createApp({ db, now = Date.now, secureCookie = false, publicHost }) {
  const auth = createAuth({ db, now });
  const contacts = createContacts({ db });
  const app = express();
  app.disable('x-powered-by');

  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: secureCookie, path: '/' };
  const forbidden = (res) =>
    res.status(403).send(views.messagePage({ title: 'Pedido recusado', message: 'O pedido não é válido. Recarregue a página e tente de novo.' }));
  const notFound = (res, session) =>
    res.status(404).send(views.messagePage({ title: 'Não encontrado', message: 'A página ou o contacto não existe.', session }));

  app.use((req, res, next) => {
    res.set(SECURITY_HEADERS);
    // Só aceita o endereço local e, se configurado, o domínio público (protege contra DNS rebinding).
    const port = req.socket.localPort;
    const allowed = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (publicHost) allowed.push(publicHost);
    if (!allowed.includes(req.headers.host)) return forbidden(res);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const scheme = secureCookie ? 'https' : 'http';
      if (req.headers.origin !== `${scheme}://${req.headers.host}`) return forbidden(res);
    }
    next();
  });

  app.get('/style.css', (req, res) => res.sendFile(path.join(__dirname, 'style.css'), { cacheControl: false }));
  app.use(express.urlencoded({ extended: false, limit: '10kb' }));

  app.use((req, res, next) => {
    req.token = readCookie(req, COOKIE);
    req.session = auth.findSession(req.token);
    next();
  });

  function signIn(req, res, userId) {
    auth.destroySession(req.token);
    res.cookie(COOKIE, auth.createSession(userId), cookieOptions);
    res.redirect(303, '/');
  }

  app.get('/entrar', (req, res) => (req.session ? res.redirect(303, '/') : res.send(views.loginPage())));

  app.post('/entrar', async (req, res) => {
    const username = text(req.body?.username);
    const result = await auth.authenticate(username, text(req.body?.password));
    if (result.ok) return signIn(req, res, result.userId);
    const message = result.blocked
      ? 'Demasiadas tentativas falhadas. Aguarde 15 minutos e tente de novo.'
      : 'Utilizador ou senha incorretos.';
    res.status(result.blocked ? 429 : 401).send(views.loginPage({ values: { username }, message }));
  });

  app.get('/registar', (req, res) => (req.session ? res.redirect(303, '/') : res.send(views.registerPage())));

  app.post('/registar', async (req, res) => {
    const input = {
      username: text(req.body?.username),
      password: text(req.body?.password),
      confirm: text(req.body?.confirm),
    };
    const result = await auth.register(input);
    if (result.errors) {
      return res.status(400).send(views.registerPage({ values: { username: input.username }, errors: result.errors }));
    }
    signIn(req, res, result.userId);
  });

  // A partir daqui, tudo exige sessão; as escritas exigem também o token CSRF.
  app.use((req, res, next) => {
    if (!req.session) return res.redirect(303, '/entrar');
    if (req.method !== 'GET' && req.method !== 'HEAD' && !sameToken(text(req.body?._csrf), req.session.csrfToken)) {
      return forbidden(res);
    }
    next();
  });

  app.post('/sair', (req, res) => {
    auth.destroySession(req.token);
    res.clearCookie(COOKIE, cookieOptions);
    res.redirect(303, '/entrar');
  });

  app.get('/', (req, res) => {
    const query = text(req.query.q);
    res.send(views.listPage({ session: req.session, query, contacts: contacts.list(req.session.userId, query) }));
  });

  const newForm = (req, extra) =>
    views.contactFormPage({ session: req.session, title: 'Novo contacto', action: '/contactos', ...extra });
  const editForm = (req, id, extra) =>
    views.contactFormPage({ session: req.session, title: 'Editar contacto', action: `/contactos/${id}`, ...extra });

  function validate(req) {
    return validateContact({
      name: text(req.body?.name),
      phone: text(req.body?.phone),
      email: text(req.body?.email),
    });
  }

  app.get('/contactos/novo', (req, res) => res.send(newForm(req)));

  app.post('/contactos', (req, res) => {
    const { values, errors, valid } = validate(req);
    if (!valid) return res.status(400).send(newForm(req, { values, errors }));
    contacts.create(req.session.userId, values);
    res.redirect(303, '/');
  });

  app.param('id', (req, res, next, id) => {
    const contact = /^\d{1,15}$/.test(id) && contacts.get(req.session.userId, Number(id));
    if (!contact) return notFound(res, req.session);
    req.contact = contact;
    next();
  });

  app.get('/contactos/:id/editar', (req, res) => res.send(editForm(req, req.contact.id, { values: req.contact })));

  app.post('/contactos/:id', (req, res) => {
    const { values, errors, valid } = validate(req);
    if (!valid) return res.status(400).send(editForm(req, req.contact.id, { values, errors }));
    contacts.update(req.session.userId, req.contact.id, values);
    res.redirect(303, '/');
  });

  app.get('/contactos/:id/eliminar', (req, res) =>
    res.send(views.confirmDeletePage({ session: req.session, contact: req.contact })),
  );

  app.post('/contactos/:id/eliminar', (req, res) => {
    contacts.remove(req.session.userId, req.contact.id);
    res.redirect(303, '/');
  });

  app.use((req, res) => notFound(res, req.session));

  app.use((err, req, res, next) => {
    // Nunca registar o corpo do pedido (pode conter a senha).
    if (!err.status || err.status >= 500) console.error(err.stack);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).send(views.messagePage({ title: 'Erro', message: 'Não foi possível concluir o pedido.' }));
  });

  return app;
}

module.exports = { createApp };
