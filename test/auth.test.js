'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { hashPassword, verifyPassword } = require('../src/password');
const { startApp, PASSWORD, MINUTE } = require('./helpers');

const userCount = (db) => db.prepare('SELECT COUNT(*) AS n FROM users').get().n;

test('hash de senhas', async () => {
  const first = await hashPassword(PASSWORD);
  const second = await hashPassword(PASSWORD);
  assert.notStrictEqual(first, second);
  assert.ok(!first.includes(PASSWORD));
  assert.match(first, /^scrypt\$131072\$8\$1\$/);
  assert.strictEqual(await verifyPassword(PASSWORD, first), true);
  assert.strictEqual(await verifyPassword('outra senha qualquer', first), false);
});

test('registo válido cria a conta, inicia sessão e não guarda a senha', async (t) => {
  const { db, client } = await startApp(t);
  const ana = client();
  const res = await ana.register('Ana');
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.location, '/');
  assert.strictEqual((await ana.get('/')).status, 200);
  await client().register('rui');
  const rows = db.prepare('SELECT password_hash FROM users').all();
  assert.notStrictEqual(rows[0].password_hash, rows[1].password_hash);
  assert.ok(rows.every((r) => !r.password_hash.includes(PASSWORD)));
});

test('registo recusa nome repetido, formato, confirmação e senhas fora da política', async (t) => {
  const { db, client } = await startApp(t);
  await client().register('ana');
  const cases = [
    [['ANA'], /não está disponível/],
    [['ab'], /3 a 32 caracteres/],
    [['a b c'], /3 a 32 caracteres/],
    [['rui', PASSWORD, 'diferente123456'], /não coincidem/],
    [['rui', 'a'.repeat(11)], /pelo menos 12 caracteres/],
    [['rui', 'a'.repeat(129)], /mais de 128/],
    [['utilizador.longo', 'Utilizador.Longo'], /diferente do utilizador/],
  ];
  for (const [args, message] of cases) {
    const res = await client().register(...args);
    assert.strictEqual(res.status, 400, args[0]);
    assert.match(res.body, message);
  }
  assert.strictEqual(userCount(db), 1);
  assert.strictEqual((await client().register('rui', 'a'.repeat(12))).status, 303);
});

test('dois registos simultâneos do mesmo nome criam uma só conta', async (t) => {
  const { db, client } = await startApp(t);
  const results = await Promise.all([client().register('ana'), client().register('Ana')]);
  assert.deepStrictEqual(results.map((r) => r.status).sort(), [303, 400]);
  assert.strictEqual(userCount(db), 1);
});

test('início de sessão: sucesso e mensagem genérica na falha', async (t) => {
  const { client } = await startApp(t);
  await client().register('ana');

  const wrong = await client().login('ana', 'senha errada 123');
  const unknown = await client().login('ninguem', 'senha errada 123');
  for (const res of [wrong, unknown]) {
    assert.strictEqual(res.status, 401);
    assert.match(res.body, /Utilizador ou senha incorretos/);
    assert.ok(!res.body.includes('senha errada 123'));
    assert.strictEqual(res.headers.get('set-cookie'), null);
  }

  const ana = client();
  const ok = await ana.login('ANA');
  assert.strictEqual(ok.status, 303);
  assert.match(ok.headers.get('set-cookie'), /HttpOnly/);
  assert.match(ok.headers.get('set-cookie'), /SameSite=Strict/);
});

test('páginas e operações sem sessão são encaminhadas para o início de sessão', async (t) => {
  const { db, client } = await startApp(t);
  const anonymous = client();
  for (const url of ['/', '/contactos/novo', '/contactos/1/editar', '/contactos/1/eliminar']) {
    const res = await anonymous.get(url);
    assert.strictEqual(res.status, 303, url);
    assert.strictEqual(res.location, '/entrar');
  }
  for (const url of ['/contactos', '/contactos/1', '/contactos/1/eliminar', '/sair']) {
    const res = await anonymous.post(url, { name: 'X', phone: '123', email: 'x@y.pt' });
    assert.strictEqual(res.location, '/entrar', url);
  }
  assert.strictEqual(db.prepare('SELECT COUNT(*) AS n FROM contacts').get().n, 0);
});

test('a sessão expira por inatividade e ao fim de 8 horas', async (t) => {
  const { clock, client } = await startApp(t);
  const ana = client();
  await ana.register('ana');

  clock.time += 29 * MINUTE;
  assert.strictEqual((await ana.get('/')).status, 200);
  clock.time += 30 * MINUTE;
  assert.strictEqual((await ana.get('/')).location, '/entrar');

  await ana.login('ana');
  for (let elapsed = 20; elapsed < 480; elapsed += 20) {
    clock.time += 20 * MINUTE;
    assert.strictEqual((await ana.get('/')).status, 200, `${elapsed} min`);
  }
  clock.time += 20 * MINUTE;
  assert.strictEqual((await ana.get('/')).location, '/entrar');
});

test('depois de sair, o identificador antigo deixa de valer', async (t) => {
  const { client } = await startApp(t);
  const ana = client();
  await ana.register('ana');
  const oldCookie = ana.state.cookie;
  assert.strictEqual((await ana.post('/sair')).location, '/entrar');
  assert.strictEqual((await ana.get('/', { cookie: oldCookie })).location, '/entrar');
});

test('a sexta tentativa é bloqueada e o bloqueio termina ao fim de 15 minutos', async (t) => {
  const { clock, client } = await startApp(t);
  await client().register('ana');
  for (let i = 0; i < 5; i++) {
    assert.strictEqual((await client().login('ana', 'senha errada 123')).status, 401);
    clock.time += MINUTE;
  }
  const blocked = await client().login('ana');
  assert.strictEqual(blocked.status, 429);
  assert.match(blocked.body, /Aguarde 15 minutos/);

  clock.time += 13 * MINUTE; // 14 minutos após a quinta falha
  assert.strictEqual((await client().login('ana')).status, 429);
  clock.time += MINUTE;
  assert.strictEqual((await client().login('ana')).status, 303);
});

test('tentativas em paralelo não ultrapassam o limite', async (t) => {
  const { client } = await startApp(t);
  await client().register('ana');
  const results = await Promise.all(Array.from({ length: 12 }, () => client().login('ana', 'senha errada 123')));
  assert.strictEqual(results.filter((r) => r.status === 401).length, 5);
  assert.strictEqual(results.filter((r) => r.status === 429).length, 7);
});

test('pedidos sem Origin ou token válidos são recusados sem alterar dados', async (t) => {
  const { db, client } = await startApp(t);
  const ana = client();
  await ana.register('ana');
  const contact = { name: 'Rui', phone: '912345678', email: 'rui@exemplo.pt' };
  await ana.post('/contactos', contact);
  const snapshot = () => JSON.stringify(db.prepare('SELECT * FROM contacts').all());
  const before = snapshot();

  const changed = { ...contact, name: 'Alterado' };
  for (const url of ['/contactos', '/contactos/1', '/contactos/1/eliminar']) {
    for (const origin of ['http://atacante.example', 'null', '']) {
      assert.strictEqual((await ana.post(url, changed, { origin })).status, 403, `${url} ${origin}`);
    }
    for (const _csrf of ['', 'errado']) {
      assert.strictEqual((await ana.post(url, { ...changed, _csrf })).status, 403, `${url} csrf`);
    }
  }
  assert.strictEqual(snapshot(), before);

  const foreign = await client().get('/entrar');
  assert.strictEqual(foreign.status, 200);
  const res = await client().post('/entrar', { username: 'ana', password: PASSWORD }, { origin: 'http://atacante.example' });
  assert.strictEqual(res.status, 403);
});
