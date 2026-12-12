'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startApp } = require('./helpers');

const RUI = { name: 'Rui Costa', phone: '+351 912 345 678', email: 'rui@exemplo.pt' };

async function signedIn(t) {
  const app = await startApp(t);
  const ana = app.client();
  await ana.register('ana');
  const all = () => app.db.prepare('SELECT name, phone, email FROM contacts ORDER BY id').all().map((r) => ({ ...r }));
  return { ...app, ana, all };
}

const names = (body) => [...body.matchAll(/<span class="nome">([^<]*)<\/span>/g)].map((m) => m[1]);

test('lista vazia, criação e ordenação por nome', async (t) => {
  const { ana } = await signedIn(t);
  assert.match((await ana.get('/')).body, /Ainda não tem contactos/);
  for (const name of ['Zé', 'Álvaro', 'bruno']) {
    assert.strictEqual((await ana.post('/contactos', { ...RUI, name })).location, '/');
  }
  assert.deepStrictEqual(names((await ana.get('/')).body), ['Álvaro', 'bruno', 'Zé']);
});

test('campos obrigatórios e formatos', async (t) => {
  const { ana, all } = await signedIn(t);
  const cases = [
    [{ name: '  ' }, /Indique o nome/],
    [{ phone: '' }, /Indique o telefone/],
    [{ email: '' }, /Indique o email/],
    [{ name: 'a'.repeat(101) }, /mais de 100/],
    [{ phone: '91234abc' }, /Telefone inválido/],
    [{ phone: '12' }, /Telefone inválido/],
    [{ phone: '1'.repeat(16) }, /Telefone inválido/],
    [{ email: 'rui.exemplo.pt' }, /Email inválido/],
    [{ email: 'rui@exemplo' }, /Email inválido/],
    [{ email: `${'a'.repeat(250)}@x.pt` }, /Email inválido/],
  ];
  for (const [change, message] of cases) {
    const res = await ana.post('/contactos', { ...RUI, ...change });
    assert.strictEqual(res.status, 400, JSON.stringify(change));
    assert.match(res.body, message);
    if (!('name' in change)) assert.ok(res.body.includes('value="Rui Costa"'), 'mantém os valores');
  }
  assert.deepStrictEqual(all(), []);
  for (const phone of ['112', '(21) 123-4567', '1'.repeat(15)]) {
    assert.strictEqual((await ana.post('/contactos', { ...RUI, phone })).status, 303, phone);
  }
});

test('pesquisa por nome, telefone e email', async (t) => {
  const { ana } = await signedIn(t);
  await ana.post('/contactos', RUI);
  await ana.post('/contactos', { name: 'Álvaro 100%', phone: '210000000', email: 'al_v@teste.pt' });
  const search = async (q) => names((await ana.get(`/?q=${encodeURIComponent(q)}`)).body);

  assert.deepStrictEqual(await search('rui co'), ['Rui Costa']);
  assert.deepStrictEqual(await search('912 345'), ['Rui Costa']);
  assert.deepStrictEqual(await search('TESTE.PT'), ['Álvaro 100%']);
  assert.deepStrictEqual(await search('álvaro'), ['Álvaro 100%']);
  assert.deepStrictEqual(await search('%'), ['Álvaro 100%']);
  assert.deepStrictEqual(await search('_'), ['Álvaro 100%']);
  assert.match((await ana.get('/?q=inexistente')).body, /Nenhum contacto corresponde/);
});

test('editar e eliminar com confirmação', async (t) => {
  const { ana, all } = await signedIn(t);
  await ana.post('/contactos', RUI);

  assert.ok((await ana.get('/contactos/1/editar')).body.includes('value="rui@exemplo.pt"'));
  assert.strictEqual((await ana.post('/contactos/1', { ...RUI, email: 'mau' })).status, 400);
  assert.deepStrictEqual(all(), [RUI]);
  const updated = { ...RUI, name: 'Rui Silva' };
  assert.strictEqual((await ana.post('/contactos/1', updated)).location, '/');
  assert.deepStrictEqual(names((await ana.get('/')).body), ['Rui Silva']);

  // Abrir a confirmação e cancelar (voltar à lista) não altera nada.
  const confirm = await ana.get('/contactos/1/eliminar');
  assert.match(confirm.body, /href="\/">Cancelar/);
  await ana.get('/');
  assert.deepStrictEqual(all(), [updated]);

  assert.strictEqual((await ana.post('/contactos/1/eliminar')).location, '/');
  assert.deepStrictEqual(all(), []);
});

test('um utilizador não acede aos contactos de outro', async (t) => {
  const { ana, client, all } = await signedIn(t);
  await ana.post('/contactos', RUI);
  const eva = client();
  await eva.register('eva');

  assert.deepStrictEqual(names((await eva.get('/')).body), []);
  assert.deepStrictEqual(names((await eva.get('/?q=rui')).body), []);
  for (const url of ['/contactos/1/editar', '/contactos/1/eliminar', '/contactos/999/editar', '/contactos/abc/editar']) {
    const res = await eva.get(url);
    assert.strictEqual(res.status, 404, url);
    assert.ok(!res.body.includes('Rui'));
  }
  assert.strictEqual((await eva.post('/contactos/1', { ...RUI, name: 'Roubado' })).status, 404);
  assert.strictEqual((await eva.post('/contactos/1/eliminar')).status, 404);
  assert.deepStrictEqual(all(), [RUI]);
});

test('um nome com HTML é mostrado como texto', async (t) => {
  const { ana } = await signedIn(t);
  await ana.post('/contactos', { ...RUI, name: '<script>alert(1)</script>' });
  for (const url of ['/', '/contactos/1/editar', '/contactos/1/eliminar']) {
    const { body } = await ana.get(url);
    assert.ok(!body.includes('<script>'), url);
    assert.ok(body.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), url);
  }
});
