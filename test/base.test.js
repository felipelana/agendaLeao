'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { openDatabase } = require('../src/db');
const { html } = require('../src/html');
const { startApp } = require('./helpers');

test('o esquema é criado e reabrir a base não perde dados', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agenda-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'sub', 'agenda.db');

  let db = openDatabase(file);
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
  for (const name of ['users', 'contacts', 'sessions', 'login_attempts']) assert.ok(tables.includes(name), name);
  db.prepare("INSERT INTO users (username, password_hash, created_at) VALUES ('ana', 'x', 1)").run();
  db.close();

  db = openDatabase(file);
  assert.strictEqual(db.prepare('SELECT username FROM users').get().username, 'ana');
  db.close();
});

test('cabeçalhos de segurança e folha de estilos', async (t) => {
  const { client } = await startApp(t);
  for (const url of ['/entrar', '/style.css']) {
    const res = await client().get(url);
    assert.strictEqual(res.status, 200);
    assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
    assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
    assert.strictEqual(res.headers.get('cache-control'), 'no-store');
    assert.strictEqual(res.headers.get('x-powered-by'), null);
  }
});

test('pedido com Host estranho é recusado', async (t) => {
  const { base } = await startApp(t);
  const status = await new Promise((resolve, reject) => {
    const req = http.request(`${base}/entrar`, { headers: { host: 'atacante.example' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', reject);
    req.end();
  });
  assert.strictEqual(status, 403);
});

test('o domínio público configurado é aceite', async (t) => {
  const { base } = await startApp(t, { publicHost: 'agenda.example' });
  const status = (host) =>
    new Promise((resolve, reject) => {
      const req = http.request(`${base}/entrar`, { headers: { host } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end();
    });
  assert.strictEqual(await status('agenda.example'), 200);
  assert.strictEqual(await status('atacante.example'), 403);
});

test('o template escapa os valores', () => {
  const out = html`<p title="${'"\'&'}">${'<script>alert(1)</script>'}</p>`.toString();
  assert.strictEqual(out, '<p title="&quot;&#39;&amp;">&lt;script&gt;alert(1)&lt;/script&gt;</p>');
});
