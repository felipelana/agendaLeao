'use strict';

const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db');

const PASSWORD = 'uma senha bem longa';

async function startApp(t, options = {}) {
  const db = openDatabase(':memory:');
  const clock = { time: Date.parse('2026-01-01T09:00:00Z') };
  const app = createApp({ db, now: () => clock.time, ...options });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => {
    server.closeAllConnections();
    server.close();
    db.close();
  });

  // Simula um browser: guarda o cookie e envia o Origin correto.
  function client() {
    const state = { cookie: '', csrf: '' };
    async function request(path, { method = 'GET', form, origin = base, cookie = state.cookie } = {}) {
      const headers = {};
      if (cookie) headers.cookie = cookie;
      if (method !== 'GET' && origin) headers.origin = origin;
      const res = await fetch(base + path, {
        method,
        headers,
        body: form ? new URLSearchParams(form) : undefined,
        redirect: 'manual',
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) state.cookie = setCookie.split(';')[0];
      const body = await res.text();
      const csrf = body.match(/name="_csrf" value="([^"]+)"/);
      if (csrf) state.csrf = csrf[1];
      return { status: res.status, headers: res.headers, location: res.headers.get('location'), body };
    }
    return {
      state,
      get: (path, options) => request(path, options),
      post: (path, form = {}, options) =>
        request(path, { method: 'POST', form: { _csrf: state.csrf, ...form }, ...options }),
      async register(username, password = PASSWORD, confirm = password) {
        const res = await request('/registar', { method: 'POST', form: { username, password, confirm } });
        if (res.status === 303) await request('/');
        return res;
      },
      login: (username, password = PASSWORD) =>
        request('/entrar', { method: 'POST', form: { username, password } }),
    };
  }

  return { db, clock, base, client };
}

const MINUTE = 60 * 1000;

module.exports = { startApp, PASSWORD, MINUTE };
