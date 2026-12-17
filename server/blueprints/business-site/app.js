import { validateContact, saveEnquiry } from './site-logic.js';

const form = document.getElementById('contact-form');
const status = document.getElementById('form-status');
form.addEventListener('submit', event => {
  event.preventDefault();
  const result = validateContact(Object.fromEntries(new FormData(form)));
  for (const field of ['name', 'email', 'message']) {
    document.getElementById(`err-${field}`).textContent = result.errors[field] || '';
  }
  if (!result.ok) { status.textContent = 'Please fix the highlighted fields.'; return; }
  saveEnquiry(localStorage, result.value);
  form.reset();
  status.textContent = 'Thank you. Your message has been saved on this device; connect a form service to deliver it to your inbox.';
});
document.getElementById('menu-toggle').addEventListener('click', event => {
  const nav = document.getElementById('site-nav');
  const open = nav.classList.toggle('open');
  event.currentTarget.setAttribute('aria-expanded', String(open));
});
