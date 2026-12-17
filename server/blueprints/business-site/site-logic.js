// Contact-form rules, kept separate from the page so they can be tested.
export function validateContact({ name, email, message } = {}) {
  const errors = {};
  const n = typeof name === 'string' ? name.trim() : '';
  const e = typeof email === 'string' ? email.trim() : '';
  const m = typeof message === 'string' ? message.trim() : '';
  if (n.length < 2 || n.length > 80) errors.name = 'Enter your name (2-80 characters).';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || e.length > 120) errors.email = 'Enter a valid email address.';
  if (m.length < 10 || m.length > 1000) errors.message = 'Write a message of 10-1000 characters.';
  return { ok: Object.keys(errors).length === 0, errors, value: { name: n, email: e, message: m } };
}
export function saveEnquiry(storage, value, now = Date.now()) {
  let list = [];
  try { list = JSON.parse(storage.getItem('enquiries') || '[]'); } catch { list = []; }
  if (!Array.isArray(list)) list = [];
  list.push({ ...value, at: now });
  storage.setItem('enquiries', JSON.stringify(list.slice(-50)));
  return list.length;
}
