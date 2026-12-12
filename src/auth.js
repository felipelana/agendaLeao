'use strict';

const crypto = require('node:crypto');
const { hashPassword, verifyPassword } = require('./password');

const MINUTE = 60 * 1000;
const IDLE_TIMEOUT = 30 * MINUTE;
const ABSOLUTE_TIMEOUT = 8 * 60 * MINUTE;
const ATTEMPT_WINDOW = 15 * MINUTE;
const MAX_ATTEMPTS = 5;
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,32}$/;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const randomToken = () => crypto.randomBytes(32).toString('base64url');
const length = (value) => [...value].length;

function createAuth({ db, now }) {
  // Usado quando o utilizador não existe, para o tempo de resposta ser igual.
  const dummyHash = hashPassword(randomToken());

  async function register({ username, password, confirm }) {
    const errors = {};
    const name = username.toLowerCase();
    if (!USERNAME_PATTERN.test(username)) {
      errors.username = 'Use 3 a 32 caracteres: letras sem acentos, números, ponto, _ ou -.';
    }
    if (length(password) < 12) errors.password = 'A senha tem de ter pelo menos 12 caracteres.';
    else if (length(password) > 128) errors.password = 'A senha não pode ter mais de 128 caracteres.';
    else if (password.toLowerCase() === name) errors.password = 'A senha tem de ser diferente do utilizador.';
    if (password !== confirm) errors.confirm = 'As senhas não coincidem.';
    if (Object.keys(errors).length > 0) return { errors };

    const taken = { errors: { username: 'Este nome de utilizador não está disponível.' } };
    const exists = db.prepare('SELECT 1 FROM users WHERE username = ?');
    if (exists.get(name)) return taken;
    const passwordHash = await hashPassword(password);
    // Outro pedido pode ter registado o mesmo nome durante o cálculo do hash.
    if (exists.get(name)) return taken;
    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
      .run(name, passwordHash, now());
    return { userId: Number(lastInsertRowid) };
  }

  function isBlocked(username) {
    const recent = db
      .prepare('SELECT at FROM login_attempts WHERE username = ? ORDER BY id DESC LIMIT ?')
      .all(username, MAX_ATTEMPTS);
    if (recent.length < MAX_ATTEMPTS) return false;
    const newest = recent[0].at;
    const oldest = recent[recent.length - 1].at;
    return newest - oldest <= ATTEMPT_WINDOW && now() - newest < ATTEMPT_WINDOW;
  }

  async function authenticate(username, password) {
    const name = username.toLowerCase();
    // Entradas impossíveis nunca correspondem a uma conta.
    if (!USERNAME_PATTERN.test(username) || length(password) > 128) return { ok: false };
    if (isBlocked(name)) return { ok: false, blocked: true };

    // A tentativa é contada antes do cálculo (assíncrono) do hash, para que
    // pedidos em paralelo não ultrapassem o limite. É apagada se tiver sucesso.
    db.prepare('INSERT INTO login_attempts (username, at) VALUES (?, ?)').run(name, now());

    const user = db.prepare('SELECT id, password_hash FROM users WHERE username = ?').get(name);
    const valid = await verifyPassword(password, user ? user.password_hash : await dummyHash);
    if (!user || !valid) return { ok: false };

    db.prepare('DELETE FROM login_attempts WHERE username = ?').run(name);
    return { ok: true, userId: user.id };
  }

  function createSession(userId) {
    const token = randomToken();
    const time = now();
    db.prepare('DELETE FROM sessions WHERE created_at <= ? OR last_seen <= ?').run(
      time - ABSOLUTE_TIMEOUT,
      time - IDLE_TIMEOUT,
    );
    db.prepare(
      'INSERT INTO sessions (token_hash, user_id, csrf_token, created_at, last_seen) VALUES (?, ?, ?, ?, ?)',
    ).run(sha256(token), userId, randomToken(), time, time);
    return token;
  }

  function destroySession(token) {
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  }

  function findSession(token) {
    if (!token) return null;
    const row = db
      .prepare(
        `SELECT s.user_id, s.csrf_token, s.created_at, s.last_seen, u.username
         FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
      )
      .get(sha256(token));
    if (!row) return null;
    const time = now();
    if (time - row.last_seen >= IDLE_TIMEOUT || time - row.created_at >= ABSOLUTE_TIMEOUT) {
      destroySession(token);
      return null;
    }
    db.prepare('UPDATE sessions SET last_seen = ? WHERE token_hash = ?').run(time, sha256(token));
    return { userId: row.user_id, username: row.username, csrfToken: row.csrf_token };
  }

  return { register, authenticate, createSession, findSession, destroySession };
}

module.exports = { createAuth };
