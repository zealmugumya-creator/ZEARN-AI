// Browser code for {{NAME}}. All text from the server is inserted with textContent, never as HTML.
const $ = id => document.getElementById(id);
const state = { token: localStorage.getItem('token'), user: null, basket: new Map(), products: new Map(), registering: false };

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
function notify(message, isError = false) {
  const el = $('notice');
  el.textContent = message; el.hidden = !message;
  el.classList.toggle('error', isError);
}
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const child of children) node.append(child);
  return node;
}
const money = n => Number(n).toFixed(2);

function renderNav() {
  const nav = $('nav'); nav.replaceChildren();
  if (!state.user) return;
  nav.append(el('span', { textContent: `${state.user.name} (${state.user.role})` }));
  nav.append(el('button', { textContent: 'Market', onclick: () => show('market') }));
  if (state.user.role === 'farmer') nav.append(el('button', { textContent: 'Sell', onclick: () => show('farmer') }));
  nav.append(el('button', { textContent: 'Orders', onclick: () => show('orders') }));
  nav.append(el('button', { textContent: 'Sign out', onclick: signOut }));
}
function show(view) {
  for (const id of ['auth', 'market', 'farmer', 'orders']) $(id).hidden = id !== view;
  notify('');
  if (view === 'market') loadProducts();
  if (view === 'farmer') loadMine();
  if (view === 'orders') loadOrders();
}
function signOut() {
  state.token = null; state.user = null; state.basket.clear();
  localStorage.removeItem('token');
  renderNav(); show('auth');
}
function startSession(data) {
  state.token = data.token; state.user = data.user;
  localStorage.setItem('token', data.token);
  renderNav(); show('market');
}

function setRegistering(on) {
  state.registering = on;
  $('auth-title').textContent = on ? 'Create your account' : 'Sign in';
  $('auth-submit').textContent = on ? 'Create account' : 'Sign in';
  $('auth-switch').textContent = on ? 'Have an account? Sign in' : 'New here? Create an account';
  $('name-row').hidden = !on; $('role-row').hidden = !on;
}
$('auth-switch').onclick = () => setRegistering(!state.registering);
$('auth-form').onsubmit = async event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  try {
    const data = state.registering
      ? await api('POST', '/api/auth/register', form)
      : await api('POST', '/api/auth/login', { email: form.email, password: form.password });
    event.target.reset(); startSession(data);
  } catch (error) { notify(error.message, true); }
};

function productCard(p, { owner }) {
  const card = el('article', { className: 'item' },
    el('h3', { textContent: p.name }),
    el('span', { className: 'muted', textContent: `${p.category} - by ${p.farmerName}` }),
    el('strong', { textContent: `${money(p.price)} per ${p.unit}` }),
    el('span', { textContent: `${p.quantity} ${p.unit} available` }));
  if (p.description) card.append(el('span', { className: 'muted', textContent: p.description }));
  if (owner) {
    card.append(el('button', { className: 'danger', textContent: 'Remove', onclick: async () => {
      try { await api('DELETE', `/api/products/${p.id}`); loadMine(); } catch (error) { notify(error.message, true); }
    } }));
  } else if (state.user?.role === 'buyer') {
    card.append(el('button', { textContent: 'Add to basket', onclick: () => addToBasket(p) }));
  }
  return card;
}
async function loadProducts() {
  const params = new URLSearchParams(new FormData($('search')));
  try {
    const { products } = await api('GET', `/api/products?${params}`);
    state.products = new Map(products.map(p => [p.id, p]));
    const box = $('products'); box.replaceChildren(...products.map(p => productCard(p, { owner: false })));
    if (!products.length) box.append(el('p', { className: 'muted', textContent: 'No produce found. Try a different search.' }));
    renderBasket();
  } catch (error) { notify(error.message, true); }
}
$('search').onsubmit = event => { event.preventDefault(); loadProducts(); };

function addToBasket(p) {
  const current = state.basket.get(p.id) || 0;
  if (current + 1 > p.quantity) return notify(`Only ${p.quantity} ${p.unit} of ${p.name} available`, true);
  state.basket.set(p.id, current + 1); notify(''); renderBasket();
}
function renderBasket() {
  $('basket').hidden = state.user?.role !== 'buyer' || state.basket.size === 0;
  const list = $('basket-list'); list.replaceChildren();
  let total = 0;
  for (const [id, qty] of state.basket) {
    const p = state.products.get(id); if (!p) continue;
    total += p.price * qty;
    list.append(el('li', {}, `${p.name} x ${qty} = ${money(p.price * qty)} `,
      el('button', { className: 'link', textContent: 'remove', onclick: () => { state.basket.delete(id); renderBasket(); } })));
  }
  $('basket-total').textContent = money(total);
}
$('checkout').onclick = async () => {
  try {
    const items = [...state.basket].map(([productId, quantity]) => ({ productId, quantity }));
    const { order } = await api('POST', '/api/orders', { items });
    state.basket.clear(); notify(`Order placed. Total ${money(order.total)}.`); loadProducts();
  } catch (error) { notify(error.message, true); }
};

async function loadMine() {
  try {
    const { products } = await api('GET', '/api/my/products');
    const box = $('mine'); box.replaceChildren(...products.map(p => productCard(p, { owner: true })));
    if (!products.length) box.append(el('p', { className: 'muted', textContent: 'You have not listed anything yet.' }));
  } catch (error) { notify(error.message, true); }
}
$('product-form').onsubmit = async event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  try { await api('POST', '/api/products', form); event.target.reset(); loadMine(); notify('Listing added.'); }
  catch (error) { notify(error.message, true); }
};

async function loadOrders() {
  try {
    const { orders } = await api('GET', '/api/orders');
    const box = $('orders-list'); box.replaceChildren();
    if (!orders.length) box.append(el('p', { className: 'muted', textContent: 'No orders yet.' }));
    for (const o of orders) {
      const card = el('article', { className: 'item' },
        el('strong', { textContent: `Order ${o.id.slice(0, 8)} - ${o.status}` }),
        el('span', { className: 'muted', textContent: new Date(o.createdAt).toLocaleString() }));
      for (const i of o.items) card.append(el('span', { textContent: `${i.name} x ${i.quantity} @ ${money(i.unitPrice)}` }));
      if (state.user.role === 'farmer') {
        for (const status of ['confirmed', 'fulfilled', 'cancelled']) {
          card.append(el('button', { className: 'link', textContent: `Mark ${status}`, onclick: async () => {
            try { await api('PATCH', `/api/orders/${o.id}/status`, { status }); loadOrders(); } catch (error) { notify(error.message, true); }
          } }));
        }
      } else card.append(el('strong', { textContent: `Total ${money(o.total)}` }));
      box.append(card);
    }
  } catch (error) { notify(error.message, true); }
}

(async function start() {
  if (state.token) {
    try { state.user = (await api('GET', '/api/me')).user; renderNav(); return show('market'); }
    catch { localStorage.removeItem('token'); state.token = null; }
  }
  show('auth');
})();
