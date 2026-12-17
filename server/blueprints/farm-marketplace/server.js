// {{NAME}} - farmer marketplace API and static site. Node built-ins only: no install step.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const MAX_BODY = 100 * 1024;
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ORDER_STATUSES = ['placed', 'confirmed', 'fulfilled', 'cancelled'];

/** Tiny JSON-file database. Writes go to a temp file first so a crash cannot corrupt data. */
export function createStore(file) {
  let data = { users: [], products: [], orders: [] };
  if (file && fs.existsSync(file)) {
    try { data = { ...data, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
    catch { throw new Error(`Data file ${file} is not valid JSON; fix or remove it`); }
  }
  const save = () => {
    if (!file) return;
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file);
  };
  return { data, save };
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}
function signToken(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${crypto.createHmac('sha256', secret).update(body).digest('base64url')}`;
}
function readToken(token, secret) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return payload.exp > Date.now() ? payload : null;
  } catch { return null; }
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const text = (value, label, min, max) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min || v.length > max) throw new HttpError(400, `${label} must be ${min}-${max} characters`);
  return v;
};
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role });

async function readJson(req) {
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'Request body is too large');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'Request body must be valid JSON'); }
}
function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(payload);
}

export function createServer({ dataFile = null, secret = process.env.APP_SECRET || crypto.randomBytes(32).toString('hex') } = {}) {
  const store = createStore(dataFile);
  const { data } = store;
  const attempts = new Map(); // ip -> [timestamps] for auth rate limiting

  const limited = ip => {
    const now = Date.now();
    const recent = (attempts.get(ip) || []).filter(t => now - t < 60_000);
    recent.push(now); attempts.set(ip, recent);
    return recent.length > 20;
  };
  const authenticate = req => {
    const header = req.headers.authorization || '';
    const payload = header.startsWith('Bearer ') ? readToken(header.slice(7), secret) : null;
    const user = payload && data.users.find(u => u.id === payload.uid);
    if (!user) throw new HttpError(401, 'Sign in to continue');
    return user;
  };
  const requireRole = (user, role) => {
    if (user.role !== role) throw new HttpError(403, `Only ${role}s can do this`);
  };
  const productView = p => ({ ...p, farmerName: data.users.find(u => u.id === p.farmerId)?.name || 'Unknown farmer' });
  const findOwnProduct = (user, id) => {
    const product = data.products.find(p => p.id === id);
    if (!product) throw new HttpError(404, 'Product not found');
    if (product.farmerId !== user.id) throw new HttpError(403, 'You can only change your own products');
    return product;
  };
  const productFields = body => {
    const price = Number(body.price), quantity = Number(body.quantity);
    if (!Number.isFinite(price) || price <= 0 || price > 1e9) throw new HttpError(400, 'price must be a positive number');
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1e6) throw new HttpError(400, 'quantity must be a whole number, 0 or more');
    return {
      name: text(body.name, 'name', 2, 80), unit: text(body.unit || 'kg', 'unit', 1, 20),
      category: text(body.category || 'general', 'category', 2, 40),
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '',
      price: Math.round(price * 100) / 100, quantity,
    };
  };

  async function route(req, res, url) {
    const method = req.method;
    const parts = url.pathname.split('/').filter(Boolean); // ['api', 'products', id]
    if (method === 'GET' && url.pathname === '/api/health') return send(res, 200, { status: 'ok', products: data.products.length });

    if (method === 'POST' && url.pathname === '/api/auth/register') {
      if (limited(req.socket.remoteAddress)) throw new HttpError(429, 'Too many attempts; wait a minute');
      const body = await readJson(req);
      const email = text(body.email, 'email', 5, 120).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'email is not valid');
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 8 || password.length > 200) throw new HttpError(400, 'password must be at least 8 characters');
      if (!['farmer', 'buyer'].includes(body.role)) throw new HttpError(400, 'role must be farmer or buyer');
      if (data.users.some(u => u.email === email)) throw new HttpError(409, 'That email is already registered');
      const user = { id: crypto.randomUUID(), name: text(body.name, 'name', 2, 60), email, role: body.role, passwordHash: hashPassword(password), createdAt: new Date().toISOString() };
      data.users.push(user); store.save();
      return send(res, 201, { token: signToken({ uid: user.id, exp: Date.now() + TOKEN_TTL_MS }, secret), user: publicUser(user) });
    }
    if (method === 'POST' && url.pathname === '/api/auth/login') {
      if (limited(req.socket.remoteAddress)) throw new HttpError(429, 'Too many attempts; wait a minute');
      const body = await readJson(req);
      const user = data.users.find(u => u.email === String(body.email || '').trim().toLowerCase());
      if (!user || !verifyPassword(String(body.password || ''), user.passwordHash)) throw new HttpError(401, 'Email or password is incorrect');
      return send(res, 200, { token: signToken({ uid: user.id, exp: Date.now() + TOKEN_TTL_MS }, secret), user: publicUser(user) });
    }
    if (method === 'GET' && url.pathname === '/api/me') return send(res, 200, { user: publicUser(authenticate(req)) });

    if (method === 'GET' && url.pathname === '/api/products') {
      const q = (url.searchParams.get('q') || '').toLowerCase(), category = (url.searchParams.get('category') || '').toLowerCase();
      const list = data.products.filter(p => p.quantity > 0
        && (!q || `${p.name} ${p.description}`.toLowerCase().includes(q))
        && (!category || p.category.toLowerCase() === category));
      return send(res, 200, { products: list.map(productView) });
    }
    if (method === 'GET' && url.pathname === '/api/my/products') {
      const user = authenticate(req); requireRole(user, 'farmer');
      return send(res, 200, { products: data.products.filter(p => p.farmerId === user.id).map(productView) });
    }
    if (method === 'POST' && url.pathname === '/api/products') {
      const user = authenticate(req); requireRole(user, 'farmer');
      const product = { id: crypto.randomUUID(), farmerId: user.id, ...productFields(await readJson(req)), createdAt: new Date().toISOString() };
      data.products.push(product); store.save();
      return send(res, 201, { product: productView(product) });
    }
    if (parts[0] === 'api' && parts[1] === 'products' && parts[2] && (method === 'PUT' || method === 'DELETE')) {
      const user = authenticate(req); requireRole(user, 'farmer');
      const product = findOwnProduct(user, parts[2]);
      if (method === 'DELETE') { data.products = data.products.filter(p => p !== product); store.save(); return send(res, 200, { deleted: true }); }
      Object.assign(product, productFields({ ...product, ...(await readJson(req)) })); store.save();
      return send(res, 200, { product: productView(product) });
    }

    if (method === 'POST' && url.pathname === '/api/orders') {
      const user = authenticate(req); requireRole(user, 'buyer');
      const body = await readJson(req);
      if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) throw new HttpError(400, 'items must be a list of 1-50 products');
      const wanted = new Map();
      for (const item of body.items) {
        const qty = Number(item?.quantity);
        if (typeof item?.productId !== 'string' || !Number.isInteger(qty) || qty < 1) throw new HttpError(400, 'each item needs a productId and a whole quantity of 1 or more');
        wanted.set(item.productId, (wanted.get(item.productId) || 0) + qty);
      }
      const lines = [];
      for (const [productId, qty] of wanted) { // validate everything before changing anything
        const product = data.products.find(p => p.id === productId);
        if (!product) throw new HttpError(404, 'A product in your order no longer exists');
        if (product.quantity < qty) throw new HttpError(409, `Only ${product.quantity} ${product.unit} of ${product.name} left`);
        lines.push({ product, qty });
      }
      for (const { product, qty } of lines) product.quantity -= qty;
      const order = {
        id: crypto.randomUUID(), buyerId: user.id, status: 'placed', createdAt: new Date().toISOString(),
        items: lines.map(({ product, qty }) => ({ productId: product.id, name: product.name, farmerId: product.farmerId, unitPrice: product.price, quantity: qty })),
      };
      order.total = Math.round(order.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0) * 100) / 100;
      data.orders.push(order); store.save();
      return send(res, 201, { order });
    }
    if (method === 'GET' && url.pathname === '/api/orders') {
      const user = authenticate(req);
      if (user.role === 'buyer') return send(res, 200, { orders: data.orders.filter(o => o.buyerId === user.id) });
      const mine = data.orders.filter(o => o.items.some(i => i.farmerId === user.id))
        .map(o => ({ ...o, items: o.items.filter(i => i.farmerId === user.id) }));
      return send(res, 200, { orders: mine });
    }
    if (method === 'PATCH' && parts[0] === 'api' && parts[1] === 'orders' && parts[3] === 'status') {
      const user = authenticate(req); requireRole(user, 'farmer');
      const order = data.orders.find(o => o.id === parts[2]);
      if (!order || !order.items.some(i => i.farmerId === user.id)) throw new HttpError(404, 'Order not found');
      const { status } = await readJson(req);
      if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, `status must be one of ${ORDER_STATUSES.join(', ')}`);
      order.status = status; store.save();
      return send(res, 200, { order });
    }
    if (url.pathname.startsWith('/api/')) throw new HttpError(404, 'Unknown endpoint');
    return serveStatic(res, url.pathname);
  }

  function serveStatic(res, pathname) {
    const requested = pathname === '/' ? '/index.html' : pathname;
    const file = path.normalize(path.join(PUBLIC_DIR, requested));
    if (!file.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
  }

  return http.createServer(async (req, res) => {
    try { await route(req, res, new URL(req.url, 'http://localhost')); }
    catch (error) {
      if (error instanceof HttpError) return send(res, error.status, { error: error.message });
      console.error(error);
      send(res, 500, { error: 'Something went wrong on the server' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const dataFile = process.env.DATA_FILE || path.join(ROOT, 'data.json');
  if (!process.env.APP_SECRET) console.warn('APP_SECRET is not set: sign-ins will be lost whenever the server restarts.');
  createServer({ dataFile }).listen(port, () => console.log(`{{NAME}} running at http://localhost:${port}`));
}
