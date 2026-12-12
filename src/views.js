'use strict';

const { html } = require('./html');

const logo = html`<span class="logo"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></span>`;

const brand = html`<div class="marca">${logo}<strong>Agenda telefónica</strong></div>`;

// Iniciais e cor do avatar (a cor é uma classe: a CSP não permite estilos em linha).
function avatar(contact) {
  const words = contact.name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  const initials = picked.map((word) => Array.from(word)[0] || '').join('').toLocaleUpperCase('pt-PT');
  return html`<span class="avatar cor-${contact.id % 5}" aria-hidden="true">${initials}</span>`;
}

// Com sessão há barra superior; sem sessão a página é um cartão centrado.
function layout({ title, session, body, narrow = false }) {
  const heading = html`<h1>${title}</h1>`;
  let content;
  if (!session) content = html`<main class="centrado"><div class="cartao">${brand}${heading}${body}</div></main>`;
  else if (narrow) content = html`<main class="estreito"><div class="cartao">${heading}${body}</div></main>`;
  else content = html`<main>${body}</main>`;

  return html`<!doctype html>
<html lang="pt-PT">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Agenda telefónica</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  ${session &&
  html`<header class="barra">
    ${brand}
    <form class="sessao" method="post" action="/sair">
      ${csrfField(session)}
      <span>${session.username}</span>
      <button class="botao secundario" type="submit">Sair</button>
    </form>
  </header>`}
  ${content}
</body>
</html>`.toString();
}

function csrfField(session) {
  return html`<input type="hidden" name="_csrf" value="${session.csrfToken}">`;
}

function field({ name, label, type = 'text', value = '', help, error, autocomplete = 'off', maxlength }) {
  const describedBy = [help && `${name}-ajuda`, error && `${name}-erro`].filter(Boolean).join(' ');
  return html`<div>
    <label for="${name}">${label}</label>
    <input id="${name}" name="${name}" type="${type}" value="${value}" autocomplete="${autocomplete}"
      maxlength="${maxlength}" required ${error && html`aria-invalid="true"`} ${describedBy && html`aria-describedby="${describedBy}"`}>
    ${help && html`<span class="ajuda" id="${name}-ajuda">${help}</span>`}
    ${error && html`<span class="erro" id="${name}-erro">${error}</span>`}
  </div>`;
}

function loginPage({ values = {}, message } = {}) {
  return layout({
    title: 'Iniciar sessão',
    body: html`
      ${message && html`<p class="erro" role="alert">${message}</p>`}
      <form method="post" action="/entrar">
        ${field({ name: 'username', label: 'Utilizador', value: values.username, autocomplete: 'username', maxlength: 32 })}
        ${field({ name: 'password', label: 'Senha', type: 'password', autocomplete: 'current-password', maxlength: 128 })}
        <button class="botao" type="submit">Entrar</button>
      </form>
      <p class="centro">Ainda não tem conta? <a href="/registar">Criar conta</a></p>`,
  });
}

function registerPage({ values = {}, errors = {} } = {}) {
  return layout({
    title: 'Criar conta',
    body: html`
      <form method="post" action="/registar">
        ${field({ name: 'username', label: 'Utilizador', help: '3 a 32: letras, números, . _ -', value: values.username, error: errors.username, autocomplete: 'username' })}
        ${field({ name: 'password', label: 'Senha', help: '12 a 128 caracteres', type: 'password', error: errors.password, autocomplete: 'new-password' })}
        ${field({ name: 'confirm', label: 'Confirmar senha', type: 'password', error: errors.confirm, autocomplete: 'new-password' })}
        <p class="aviso">Guarde bem a senha: não é possível recuperá-la.</p>
        <button class="botao" type="submit">Registar</button>
      </form>
      <p class="centro"><a href="/entrar">Já tenho conta</a></p>`,
  });
}

function countLabel(total, query) {
  const [one, many] = query ? ['resultado', 'resultados'] : ['contacto', 'contactos'];
  return `${total} ${total === 1 ? one : many}`;
}

function listPage({ session, contacts, query }) {
  return layout({
    title: 'Os meus contactos',
    session,
    body: html`
      <div class="titulo">
        <div>
          <h1>Os meus contactos</h1>
          <p class="suave">${countLabel(contacts.length, query)}</p>
        </div>
        <a class="botao" href="/contactos/novo">+ Novo contacto</a>
      </div>
      <form method="get" action="/" class="pesquisa">
        <label class="oculto" for="q">Pesquisar</label>
        <input id="q" name="q" type="search" value="${query}" placeholder="Pesquisar por nome, telefone ou email">
        <button class="botao secundario" type="submit">Pesquisar</button>
        ${query && html`<a href="/">Limpar</a>`}
      </form>
      ${contacts.length === 0
        ? html`<p class="vazio">${query ? 'Nenhum contacto corresponde à pesquisa.' : 'Ainda não tem contactos.'}</p>`
        : html`<div class="tabela"><table>
            <thead><tr><th scope="col">Nome</th><th scope="col">Telefone</th><th scope="col">Email</th><th scope="col" class="acoes">Ações</th></tr></thead>
            <tbody>
              ${contacts.map(
                (c) => html`<tr>
                  <td><div class="pessoa">${avatar(c)}<span class="nome">${c.name}</span></div></td>
                  <td>${c.phone}</td>
                  <td>${c.email}</td>
                  <td class="acoes"><a href="/contactos/${c.id}/editar">Editar</a> <a class="eliminar" href="/contactos/${c.id}/eliminar">Eliminar</a></td>
                </tr>`,
              )}
            </tbody>
          </table></div>`}`,
  });
}

function contactFormPage({ session, title, action, values = {}, errors = {} }) {
  return layout({
    title,
    session,
    narrow: true,
    body: html`
      <form method="post" action="${action}" novalidate>
        ${csrfField(session)}
        ${field({ name: 'name', label: 'Nome', value: values.name, error: errors.name })}
        ${field({ name: 'phone', label: 'Telefone', type: 'tel', value: values.phone, error: errors.phone })}
        ${field({ name: 'email', label: 'Email', type: 'email', value: values.email, error: errors.email })}
        <div class="acoes-form">
          <button class="botao" type="submit">Guardar</button>
          <a class="botao secundario" href="/">Cancelar</a>
        </div>
      </form>`,
  });
}

function confirmDeletePage({ session, contact }) {
  return layout({
    title: 'Eliminar contacto',
    session,
    narrow: true,
    body: html`
      <div class="resumo">
        ${avatar(contact)}
        <div><strong>${contact.name}</strong><span>${contact.phone}</span><span>${contact.email}</span></div>
      </div>
      <p>Esta ação não pode ser anulada.</p>
      <form method="post" action="/contactos/${contact.id}/eliminar">
        ${csrfField(session)}
        <div class="acoes-form">
          <button class="botao perigo" type="submit">Eliminar</button>
          <a class="botao secundario" href="/">Cancelar</a>
        </div>
      </form>`,
  });
}

function messagePage({ title, message, session }) {
  return layout({ title, session, narrow: true, body: html`<p>${message}</p><p><a href="/">Voltar</a></p>` });
}

module.exports = { loginPage, registerPage, listPage, contactFormPage, confirmDeletePage, messagePage };
