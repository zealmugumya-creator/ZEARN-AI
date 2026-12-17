import test from 'node:test';
import assert from 'node:assert/strict';
import { validateContact, saveEnquiry } from '../site-logic.js';

const good = { name: 'Amina', email: 'amina@example.com', message: 'I would like a quotation please.' };

test('a complete, valid enquiry passes and is trimmed', () => {
  const result = validateContact({ ...good, name: '  Amina  ' });
  assert.equal(result.ok, true);
  assert.equal(result.value.name, 'Amina');
});

test('each bad field is reported on its own', () => {
  const result = validateContact({ name: 'A', email: 'nope', message: 'short' });
  assert.equal(result.ok, false);
  assert.deepEqual(Object.keys(result.errors).sort(), ['email', 'message', 'name']);
  assert.equal(validateContact({ ...good, email: 'a@b' }).ok, false);
  assert.equal(validateContact({ ...good, message: 'x'.repeat(1001) }).ok, false);
  assert.equal(validateContact().ok, false);
});

test('enquiries are stored, newest last, and capped at 50', () => {
  const memory = new Map();
  const storage = { getItem: k => (memory.has(k) ? memory.get(k) : null), setItem: (k, v) => memory.set(k, v) };
  assert.equal(saveEnquiry(storage, good, 1), 1);
  for (let i = 0; i < 60; i++) saveEnquiry(storage, good, i + 2);
  const saved = JSON.parse(memory.get('enquiries'));
  assert.equal(saved.length, 50);
  assert.equal(saved.at(-1).at, 61);
  memory.set('enquiries', 'garbage');
  assert.equal(saveEnquiry(storage, good, 99), 1, 'corrupt saved data is replaced, not crashed on');
});
