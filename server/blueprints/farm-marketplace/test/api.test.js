import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server.js';

async function start(dataFile) {
  const server = createServer({ dataFile, secret: 'test-secret-for-tokens' });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, body, token) => {
    const res = await fetch(base + url, {
      method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  return { server, call, close: () => new Promise(resolve => server.close(resolve)) };
}
const farmer = { name: 'Amina Farm', email: 'amina@example.com', password: 'longpassword1', role: 'farmer' };
const buyer = { name: 'Brian Buyer', email: 'brian@example.com', password: 'longpassword2', role: 'buyer' };
const tomatoes = { name: 'Tomatoes', price: 3.5, unit: 'kg', quantity: 10, category: 'vegetables', description: 'Fresh and ripe' };

test('health endpoint answers and the site is served', async () => {
  const { call, close, server } = await start(null);
  assert.equal((await call('GET', '/api/health')).body.status, 'ok');
  const page = await fetch(`http://127.0.0.1:${server.address().port}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<html/i);
  const escape = await fetch(`http://127.0.0.1:${server.address().port}/..%2Fserver.js`);
  assert.equal(escape.status, 404, 'path traversal is refused');
  await close();
});

test('registration validates input and rejects duplicate emails', async () => {
  const { call, close } = await start(null);
  assert.equal((await call('POST', '/api/auth/register', { ...farmer, password: 'short' })).status, 400);
  assert.equal((await call('POST', '/api/auth/register', { ...farmer, role: 'admin' })).status, 400);
  assert.equal((await call('POST', '/api/auth/register', { ...farmer, email: 'not-an-email' })).status, 400);
  const ok = await call('POST', '/api/auth/register', farmer);
  assert.equal(ok.status, 201);
  assert.ok(ok.body.token);
  assert.equal(ok.body.user.passwordHash, undefined, 'password hashes are never returned');
  assert.equal((await call('POST', '/api/auth/register', farmer)).status, 409);
  await close();
});

test('login accepts the right password and rejects the wrong one', async () => {
  const { call, close } = await start(null);
  await call('POST', '/api/auth/register', farmer);
  assert.equal((await call('POST', '/api/auth/login', { email: farmer.email, password: farmer.password })).status, 200);
  assert.equal((await call('POST', '/api/auth/login', { email: farmer.email, password: 'wrongpassword' })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: 'nobody@example.com', password: 'whatever12' })).status, 401);
  await close();
});

test('only signed-in farmers can list products, and only for themselves', async () => {
  const { call, close } = await start(null);
  const f = (await call('POST', '/api/auth/register', farmer)).body.token;
  const f2 = (await call('POST', '/api/auth/register', { ...farmer, email: 'other@example.com' })).body.token;
  const b = (await call('POST', '/api/auth/register', buyer)).body.token;
  assert.equal((await call('POST', '/api/products', tomatoes)).status, 401);
  assert.equal((await call('POST', '/api/products', tomatoes, b)).status, 403);
  assert.equal((await call('POST', '/api/products', { ...tomatoes, price: -1 }, f)).status, 400);
  const created = await call('POST', '/api/products', tomatoes, f);
  assert.equal(created.status, 201);
  const id = created.body.product.id;
  assert.equal((await call('PUT', `/api/products/${id}`, { price: 4 }, f2)).status, 403, 'another farmer cannot edit it');
  const updated = await call('PUT', `/api/products/${id}`, { price: 4 }, f);
  assert.equal(updated.body.product.price, 4);
  assert.equal((await call('DELETE', `/api/products/${id}`, null, f)).status, 200);
  assert.equal((await call('GET', '/api/products')).body.products.length, 0);
  await close();
});

test('search finds products by name and category', async () => {
  const { call, close } = await start(null);
  const f = (await call('POST', '/api/auth/register', farmer)).body.token;
  await call('POST', '/api/products', tomatoes, f);
  await call('POST', '/api/products', { ...tomatoes, name: 'Maize flour', category: 'grain' }, f);
  assert.equal((await call('GET', '/api/products?q=maize')).body.products.length, 1);
  assert.equal((await call('GET', '/api/products?category=vegetables')).body.products[0].name, 'Tomatoes');
  assert.equal((await call('GET', '/api/products?q=nothing-matches')).body.products.length, 0);
  await close();
});

test('ordering reduces stock, totals correctly and refuses overselling', async () => {
  const { call, close } = await start(null);
  const f = (await call('POST', '/api/auth/register', farmer)).body.token;
  const b = (await call('POST', '/api/auth/register', buyer)).body.token;
  const id = (await call('POST', '/api/products', tomatoes, f)).body.product.id;

  assert.equal((await call('POST', '/api/orders', { items: [{ productId: id, quantity: 2 }] }, f)).status, 403, 'farmers cannot buy');
  assert.equal((await call('POST', '/api/orders', { items: [{ productId: id, quantity: 11 }] }, b)).status, 409);
  assert.equal((await call('GET', '/api/products')).body.products[0].quantity, 10, 'a failed order changes nothing');

  const order = await call('POST', '/api/orders', { items: [{ productId: id, quantity: 4 }] }, b);
  assert.equal(order.status, 201);
  assert.equal(order.body.order.total, 14);
  assert.equal((await call('GET', '/api/products')).body.products[0].quantity, 6);

  assert.equal((await call('GET', '/api/orders', null, b)).body.orders.length, 1);
  const farmerOrders = (await call('GET', '/api/orders', null, f)).body.orders;
  assert.equal(farmerOrders.length, 1);
  const updated = await call('PATCH', `/api/orders/${order.body.order.id}/status`, { status: 'confirmed' }, f);
  assert.equal(updated.body.order.status, 'confirmed');
  assert.equal((await call('PATCH', `/api/orders/${order.body.order.id}/status`, { status: 'bogus' }, f)).status, 400);
  await close();
});

test('data survives a restart when a data file is used', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'market-'));
  const dataFile = path.join(dir, 'data.json');
  const first = await start(dataFile);
  const f = (await first.call('POST', '/api/auth/register', farmer)).body.token;
  await first.call('POST', '/api/products', tomatoes, f);
  await first.close();
  const second = await start(dataFile);
  const products = (await second.call('GET', '/api/products')).body.products;
  assert.equal(products.length, 1);
  assert.equal(products[0].name, 'Tomatoes');
  assert.equal((await second.call('POST', '/api/auth/login', { email: farmer.email, password: farmer.password })).status, 200);
  await second.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
