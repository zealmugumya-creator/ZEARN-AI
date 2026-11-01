/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI OS — Auth Middleware (auth.js)
 * JWT authentication, session validation, admin guard
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * ═══════════════════════════════════════════════════════════════
 */

import jwt    from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { getPool } from './db.js';
import { hasAdminCredential } from './authUtils.js';

// Shared pool (fixes connection exhaustion — see db.js header).
// 'pool' kept as the local name so every pool.query(...) call
// below this line works unchanged.
const pool = getPool();

// SECURITY (SEC-05): never let the signing key silently fall back to a
// public hardcoded string in production — any token would be forgeable.
// Prefer an explicit JWT_SECRET; ADMIN_TOKEN is a fallback; the dev-only
// literal is used only outside production.
const JWT_SECRET = process.env.JWT_SECRET
  || process.env.ADMIN_TOKEN
  || (process.env.NODE_ENV === 'production'
        ? (() => { throw new Error('[FATAL] JWT_SECRET or ADMIN_TOKEN must be set in production'); })()
        : 'zearn-dev-secret-not-for-production');
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.warn('[Auth] JWT_SECRET not set — falling back to ADMIN_TOKEN as the signing key. Set a distinct JWT_SECRET on Render for stronger separation.');
}
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';

// ── Setup auth tables ─────────────────────────────────────────
export async function setupAuthTables() {
  try {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_users (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email         TEXT UNIQUE,
      phone         TEXT UNIQUE,
      password_hash TEXT,
      display_name  TEXT,
      role          TEXT DEFAULT 'user',
      is_active     BOOLEAN DEFAULT TRUE,
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      last_login    TIMESTAMPTZ
    );
    CREATE TABLE IF NOT EXISTS auth_sessions (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id       UUID REFERENCES auth_users(id) ON DELETE CASCADE,
      token         TEXT UNIQUE NOT NULL,
      expires_at    TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days',
      is_active     BOOLEAN DEFAULT TRUE,
      created_at    TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_token ON auth_sessions(token);
  `);
    console.log('✅ Auth tables ready');
  } catch (e) {
    console.error('[Auth] Table setup failed — registration and sessions cannot work:', e.message);
    throw e;
  }
}

// ── JWT helpers ───────────────────────────────────────────────
export function signToken(payload, expiresIn = '30d') {
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

// ── Hash / verify password ────────────────────────────────────
export const hashPw   = (pw)         => bcrypt.hash(pw, 12);
export const verifyPw = (pw, hash)   => bcrypt.compare(pw, hash);

// ── Middleware: optional auth (session ID from header) ────────
export function optionalAuth(req, res, next) {
  const sid = req.headers['x-session-id'];
  if (sid) req.sessionId = sid;

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const payload = verifyToken(token);
    if (payload) {
      req.user    = payload;
      req.userId  = payload.userId || payload.id;
    }
  }
  next();
}

// ── Middleware: require valid JWT ─────────────────────────────
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : req.headers['x-zearn-token'];

  if (!token) return res.status(401).json({ error: 'Authentication required' });

  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Invalid or expired token' });

  req.user   = payload;
  req.userId = payload.userId || payload.id;
  next();
}

// ── Middleware: require admin token ───────────────────────────
export function requireAdmin(req, res, next) {
  if (!ADMIN_TOKEN) {
    // Fail closed, not open — an unset ADMIN_TOKEN must never mean
    // "skip the check." index.js's startup already refuses to boot in
    // production without ADMIN_TOKEN set, but this route-level check
    // should not depend on that other file's enforcement to stay safe.
    console.error('[Auth] requireAdmin called but ADMIN_TOKEN is not configured — denying by default');
    return res.status(503).json({ error: 'Admin access not configured on this server' });
  }
  if (!hasAdminCredential(req, ADMIN_TOKEN)) return res.status(403).json({ error: 'Admin token required' });
  next();
}

// ── Simple register/login (used by securitySystem.js as backup) ──
export async function quickRegister({ email, phone, password, displayName, role = 'user' }) {
  if (!email && !phone) throw new Error('email or phone required');
  if (!password || password.length < 8) throw new Error('password must be 8+ chars');

  const hash = await hashPw(password);
  const r = await pool.query(
    `INSERT INTO auth_users (email, phone, password_hash, display_name, role)
     VALUES ($1,$2,$3,$4,$5) RETURNING id, email, phone, display_name, role`,
    [email || null, phone || null, hash, displayName || email || phone, role]
  );
  return r.rows[0];
}

export async function quickLogin({ email, phone, password }) {
  const r = await pool.query(
    'SELECT * FROM auth_users WHERE (email=$1 OR phone=$2) AND is_active=TRUE',
    [email || null, phone || null]
  );
  const user = r.rows[0];
  if (!user) throw new Error('Invalid credentials');

  const ok = await verifyPw(password, user.password_hash);
  if (!ok) throw new Error('Invalid credentials');

  await pool.query('UPDATE auth_users SET last_login=NOW() WHERE id=$1', [user.id]);

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  return { token, user: { id: user.id, email: user.email, phone: user.phone, displayName: user.display_name, role: user.role } };
}

export { pool as authPool };
