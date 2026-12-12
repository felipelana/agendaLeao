'use strict';

const EMAIL_PATTERN = /^[^\s@<>()",;:]+@[^\s@<>()",;:.]+(\.[^\s@<>()",;:.]+)+$/;
const PHONE_PATTERN = /^[0-9 ()+-]+$/;

function validateContact(input) {
  const values = {
    name: input.name.trim().normalize('NFC'),
    phone: input.phone.trim(),
    email: input.email.trim(),
  };
  const errors = {};

  if (!values.name) errors.name = 'Indique o nome.';
  else if ([...values.name].length > 100) errors.name = 'O nome não pode ter mais de 100 caracteres.';

  const digits = values.phone.replace(/\D/g, '').length;
  if (!values.phone) errors.phone = 'Indique o telefone.';
  else if (!PHONE_PATTERN.test(values.phone) || values.phone.length > 40 || digits < 3 || digits > 15) {
    errors.phone = 'Telefone inválido: use 3 a 15 dígitos e, se quiser, espaços, +, - ou parênteses.';
  }

  if (!values.email) errors.email = 'Indique o email.';
  else if (values.email.length > 254 || !EMAIL_PATTERN.test(values.email)) errors.email = 'Email inválido.';

  return { values, errors, valid: Object.keys(errors).length === 0 };
}

const fold = (text) => text.normalize('NFC').toLocaleLowerCase('pt');
const collator = new Intl.Collator('pt', { sensitivity: 'base' });

// Todas as operações recebem o utilizador e filtram por ele.
function createContacts({ db }) {
  return {
    list(userId, query = '') {
      const rows = db.prepare('SELECT id, name, phone, email FROM contacts WHERE user_id = ?').all(userId);
      // Filtro em JavaScript: o LIKE do SQLite só ignora maiúsculas em ASCII.
      const needle = fold(query.trim());
      return rows
        .filter((c) => !needle || [c.name, c.phone, c.email].some((v) => fold(v).includes(needle)))
        .sort((a, b) => collator.compare(a.name, b.name) || a.id - b.id);
    },
    get(userId, id) {
      return db.prepare('SELECT id, name, phone, email FROM contacts WHERE id = ? AND user_id = ?').get(id, userId);
    },
    create(userId, { name, phone, email }) {
      db.prepare('INSERT INTO contacts (user_id, name, phone, email) VALUES (?, ?, ?, ?)').run(userId, name, phone, email);
    },
    update(userId, id, { name, phone, email }) {
      db.prepare('UPDATE contacts SET name = ?, phone = ?, email = ? WHERE id = ? AND user_id = ?').run(
        name,
        phone,
        email,
        id,
        userId,
      );
    },
    remove(userId, id) {
      db.prepare('DELETE FROM contacts WHERE id = ? AND user_id = ?').run(id, userId);
    },
  };
}

module.exports = { createContacts, validateContact };
