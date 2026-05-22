/**
 * ZEARN AI — User Authentication System
 * Uses PostgreSQL (already on Render) — no Supabase needed
 * Features: Register, Login, JWT tokens, private conversations per user
 */

import pg from 'pg';
import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;

// Lazy pool — only connects when first used, never crashes on startup
let _pool = null;
function getPool() {
  if (!_pool) {
    _pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL?.includes('render.com') ? { rejectUnauthorized: false } : false,
      max: 3,
      idleTimeoutMillis: 30000,
    });
    _pool.on('error', () => {}); // never crash on pool error
  }
  return _pool;
}
// Alias for backwards compat
const pool = { query: (...args) => getPool().query(...args) };

// ── Hash password ──────────────────────────────────────────────
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const verify = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(verify));
}

// ── Simple JWT (no external library) ──────────────────────────
const JWT_SECRET = process.env.JWT_SECRET || 'zearn-secret-' + crypto.randomBytes(16).toString('hex');

function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + 30 * 24 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  try {
    const [header, body, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}

// ── Setup users table ──────────────────────────────────────────
export async function setupAuthTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT,
      avatar_color TEXT DEFAULT '#00ffc3',
      is_admin BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_seen TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS user_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days'
    );
    ALTER TABLE conversations ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
  `).catch(() => {});
  console.log('✅ Auth tables ready');
}

// ── Auth middleware ────────────────────────────────────────────
export function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.replace('Bearer ', '') || req.query.token || '';
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Invalid or expired token' });
  req.user = payload;
  next();
}

export function optionalAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.replace('Bearer ', '') || req.query.token || '';
  if (token) {
    const payload = verifyToken(token);
    if (payload) req.user = payload;
  }
  next();
}

// ── Register ───────────────────────────────────────────────────
export async function registerUser(req, res) {
  const { username, email, password, displayName } = req.body;
  if (!username || !email || !password) return res.status(400).json({ error: 'Username, email and password required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) return res.status(400).json({ error: 'Username: 3-20 chars, letters/numbers/underscore only' });

  try {
    const exists = await pool.query('SELECT id FROM users WHERE username = $1 OR email = $2', [username.toLowerCase(), email.toLowerCase()]);
    if (exists.rows.length) return res.status(409).json({ error: 'Username or email already taken' });

    const colors = ['#00ffc3','#7b61ff','#ff6b35','#00d4ff','#ff3366'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const result = await pool.query(
      'INSERT INTO users (username, email, password_hash, display_name, avatar_color) VALUES ($1, $2, $3, $4, $5) RETURNING id, username, display_name, avatar_color, is_admin',
      [username.toLowerCase(), email.toLowerCase(), hashPassword(password), displayName || username, color]
    );
    const user = result.rows[0];
    const token = signToken({ id: user.id, username: user.username, isAdmin: user.is_admin });
    res.json({ token, user: { id: user.id, username: user.username, displayName: user.display_name, avatarColor: user.avatar_color, isAdmin: user.is_admin } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

// ── Login ──────────────────────────────────────────────────────
export async function loginUser(req, res) {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });

  try {
    const result = await pool.query(
      'SELECT id, username, password_hash, display_name, avatar_color, is_admin FROM users WHERE username = $1 OR email = $1',
      [username.toLowerCase()]
    );
    if (!result.rows.length) return res.status(401).json({ error: 'Invalid username or password' });
    const user = result.rows[0];

    if (!verifyPassword(password, user.password_hash)) return res.status(401).json({ error: 'Invalid username or password' });

    await pool.query('UPDATE users SET last_seen = NOW() WHERE id = $1', [user.id]);
    const token = signToken({ id: user.id, username: user.username, isAdmin: user.is_admin });
    res.json({ token, user: { id: user.id, username: user.username, displayName: user.display_name, avatarColor: user.avatar_color, isAdmin: user.is_admin } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

// ── Get current user ───────────────────────────────────────────
export async function getMe(req, res) {
  try {
    const result = await pool.query(
      'SELECT id, username, email, display_name, avatar_color, is_admin, created_at, last_seen FROM users WHERE id = $1',
      [req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'User not found' });
    const u = result.rows[0];
    res.json({ id: u.id, username: u.username, email: u.email, displayName: u.display_name, avatarColor: u.avatar_color, isAdmin: u.is_admin, createdAt: u.created_at, lastSeen: u.last_seen });
  } catch (e) { res.status(500).json({ error: e.message }); }
}

export { verifyToken };
