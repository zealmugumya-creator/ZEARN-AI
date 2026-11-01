/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ═══════════════════════════════════════════════════════════════
 * ZEARN AI — Security System
 * OAuth2, MFA, Device Fingerprinting, Session Tracking,
 * RBAC, Threat Detection, Anomaly Detection
 * Creator: Mugumya Zeal, Uganda 🇺🇬
 * ═══════════════════════════════════════════════════════════════
 */

import crypto from 'crypto';
import { getPool } from './db.js';
import { getClientIp, normalizeUsername } from './authUtils.js';
import { effectiveSecuritySeverity, isSessionUserAgentChanged } from './securitySignals.js';

// Shared pool (fixes connection exhaustion — see db.js header).
// 'pool' kept as the local name so every pool.query(...) call
// below this line works unchanged.
const pool = getPool();

// ── Setup security tables ─────────────────────────────────────
export async function setupSecurityTables() {
  try {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS zearn_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE,
      username TEXT,
      phone TEXT UNIQUE,
      password_hash TEXT,
      display_name TEXT,
      role TEXT DEFAULT 'user',
      org_id TEXT,
      mfa_secret TEXT,
      mfa_enabled BOOLEAN DEFAULT FALSE,
      oauth_provider TEXT,
      oauth_id TEXT,
      email_verified BOOLEAN DEFAULT FALSE,
      is_active BOOLEAN DEFAULT TRUE,
      failed_logins INTEGER DEFAULT 0,
      locked_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_login TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS zearn_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
      session_token TEXT UNIQUE NOT NULL,
      device_fingerprint TEXT,
      ip_address TEXT,
      user_agent TEXT,
      country TEXT,
      city TEXT,
      is_active BOOLEAN DEFAULT TRUE,
      last_activity TIMESTAMPTZ DEFAULT NOW(),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days'
    );

    CREATE TABLE IF NOT EXISTS zearn_roles (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      permissions JSONB DEFAULT '[]',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS zearn_mfa_codes (
      id SERIAL PRIMARY KEY,
      user_id UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      type TEXT DEFAULT 'totp',
      used BOOLEAN DEFAULT FALSE,
      expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '10 minutes',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS zearn_security_events (
      id SERIAL PRIMARY KEY,
      user_id UUID,
      session_id UUID,
      event_type TEXT NOT NULL,
      severity TEXT DEFAULT 'info',
      description TEXT,
      ip_address TEXT,
      device_fingerprint TEXT,
      metadata JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS zearn_device_registry (
      id SERIAL PRIMARY KEY,
      user_id UUID REFERENCES zearn_users(id) ON DELETE CASCADE,
      fingerprint TEXT NOT NULL,
      device_name TEXT,
      trusted BOOLEAN DEFAULT FALSE,
      first_seen TIMESTAMPTZ DEFAULT NOW(),
      last_seen TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(user_id, fingerprint)
    );

    CREATE TABLE IF NOT EXISTS zearn_rate_limits (
      id SERIAL PRIMARY KEY,
      key TEXT NOT NULL,
      count INTEGER DEFAULT 1,
      window_start TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(key)
    );

    -- Default roles
    INSERT INTO zearn_roles (name, permissions) VALUES
      ('admin', '["*"]'),
      ('business', '["camera","security","reports","mcp"]'),
      ('student', '["chat","education","notebook"]'),
      ('user', '["chat","notebook"]')
    ON CONFLICT (name) DO NOTHING;

    CREATE INDEX IF NOT EXISTS idx_sessions_token ON zearn_sessions(session_token);
    ALTER TABLE zearn_users ADD COLUMN IF NOT EXISTS username TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_zearn_users_username ON zearn_users (LOWER(username)) WHERE username IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON zearn_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_security_events_user ON zearn_security_events(user_id);
    CREATE INDEX IF NOT EXISTS idx_device_fingerprint ON zearn_device_registry(fingerprint);
  `);
    console.log('✅ Security tables ready');
  } catch (e) {
    console.error('[Security] Table setup failed — login, sessions and security events cannot be stored:', e.message);
    throw e;
  }
}

// ── Password hashing ──────────────────────────────────────────
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha256').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const attempt = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha256').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(attempt, 'hex'));
}

// ── Device fingerprinting ────────────────────────────────────
export function buildDeviceFingerprint(req) {
  const components = [
    req.headers['user-agent'] || '',
    req.headers['accept-language'] || '',
    req.headers['accept-encoding'] || '',
    getClientIp(req),
  ];
  return crypto.createHash('sha256').update(components.join('|')).digest('hex').slice(0, 32);
}

// ── Rate limiting ─────────────────────────────────────────────
export async function checkRateLimit(key, maxRequests, windowSeconds) {
  const windowStart = new Date(Date.now() - windowSeconds * 1000);
  try {
    const r = await pool.query(`
      INSERT INTO zearn_rate_limits (key, count, window_start)
      VALUES ($1, 1, NOW())
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN zearn_rate_limits.window_start < $2
          THEN 1
          ELSE zearn_rate_limits.count + 1 END,
        window_start = CASE WHEN zearn_rate_limits.window_start < $2
          THEN NOW()
          ELSE zearn_rate_limits.window_start END
      RETURNING count, window_start`,
      [key, windowStart]
    );
    const { count } = r.rows[0];
    return { allowed: count <= maxRequests, count, limit: maxRequests };
  } catch {
    return { allowed: true, count: 0, limit: maxRequests };
  }
}

// ── User registration ─────────────────────────────────────────
export async function registerUser({ email, phone, password, displayName, username }) {
  email = typeof email === 'string' ? email.trim().toLowerCase() : '';
  phone = typeof phone === 'string' ? phone.trim() : '';
  username = normalizeUsername(username);
  displayName = typeof displayName === 'string' ? displayName.trim() : '';
  if (!email && !phone) throw new Error('Email or phone required');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address');
  if (username && !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) throw new Error('Username must be 3–32 letters, numbers, dots, underscores, or hyphens');
  if (typeof password !== 'string' || password.length < 8 || password.length > 256) throw new Error('Password must be 8–256 characters');
  if (typeof displayName === 'string' && displayName.length > 120) throw new Error('Display name must be 120 characters or fewer');

  const existing = await pool.query(
    'SELECT id FROM zearn_users WHERE LOWER(email)=LOWER($1) OR phone=$2 OR LOWER(username)=LOWER($3)',
    [email || null, phone || null, username || null]
  );
  if (existing.rows.length) throw new Error('Account already exists with this email, phone, or username');

  const r = await pool.query(
    `INSERT INTO zearn_users (email, phone, username, password_hash, display_name, role)
     VALUES ($1,$2,$3,$4,$5,'user') RETURNING id, email, phone, username, display_name, role`,
    [email || null, phone || null, username || null, hashPassword(password), displayName || username || email || phone]
  );
  await logSecurityEvent(r.rows[0].id, null, 'REGISTER', 'info', 'New user account created');
  return r.rows[0];
}

// ── Login ─────────────────────────────────────────────────────
export async function loginUser({ email, phone, username, password, req }) {
  email = typeof email === 'string' ? email.trim().toLowerCase() : '';
  phone = typeof phone === 'string' ? phone.trim() : '';
  username = normalizeUsername(username);
  const fingerprint = buildDeviceFingerprint(req);
  const ip = getClientIp(req);

  // Rate limit: 5 attempts per 15 minutes per IP
  const rateCheck = await checkRateLimit(`login:${ip}`, 5, 900);
  if (!rateCheck.allowed) {
    await logSecurityEvent(null, null, 'LOGIN_RATE_LIMITED', 'high',
      `Too many login attempts from ${ip}`);
    throw new Error('Too many login attempts. Try again in 15 minutes.');
  }

  const r = await pool.query(
    'SELECT * FROM zearn_users WHERE LOWER(email)=LOWER($1) OR phone=$2 OR LOWER(username)=LOWER($3)',
    [email || null, phone || null, username || null]
  );
  const user = r.rows[0];

  if (!user) {
    await logSecurityEvent(null, null, 'LOGIN_FAILED', 'medium', `Unknown user: ${email||phone}`, ip);
    throw new Error('Invalid credentials');
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new Error(`Account locked until ${new Date(user.locked_until).toLocaleString()}`);
  }

  if (!verifyPassword(password, user.password_hash)) {
    const fails = user.failed_logins + 1;
    const lockUntil = fails >= 5 ? new Date(Date.now() + 30 * 60000) : null;
    await pool.query('UPDATE zearn_users SET failed_logins=$1, locked_until=$2 WHERE id=$3',
      [fails, lockUntil, user.id]);
    await logSecurityEvent(user.id, null, 'LOGIN_FAILED', 'medium', `Wrong password (attempt ${fails})`, ip);
    throw new Error(lockUntil ? 'Too many failed attempts. Account locked for 30 minutes.' : 'Invalid credentials');
  }

  // Reset failed logins on success
  await pool.query('UPDATE zearn_users SET failed_logins=0, locked_until=NULL, last_login=NOW() WHERE id=$1', [user.id]);

  // Check device
  const knownDevice = await isKnownDevice(user.id, fingerprint);
  if (!knownDevice) {
    await registerDevice(user.id, fingerprint, req.headers['user-agent']);
    await logSecurityEvent(user.id, null, 'NEW_DEVICE', 'medium', `Login from new device: ${fingerprint.slice(0,8)}`, ip);
  }

  // MFA check
  if (user.mfa_enabled) {
    return { requiresMFA: true, userId: user.id, tempToken: generateTempToken(user.id) };
  }

  const session = await createSession(user.id, fingerprint, ip, req.headers['user-agent']);
  await logSecurityEvent(user.id, session.id, 'LOGIN_SUCCESS', 'info', `Login from ${ip}`, ip);

  return { user: sanitizeUser(user), session, token: session.session_token };
}

// ── MFA ───────────────────────────────────────────────────────
function generateTOTP(secret) {
  const counter = Math.floor(Date.now() / 30000);
  const hmac = crypto.createHmac('sha1', Buffer.from(secret, 'base64'));
  hmac.update(Buffer.alloc(8).fill(0).writeUInt32BE(counter, 4) && Buffer.from(counter.toString(16).padStart(16, '0'), 'hex'));
  const digest = hmac.digest();
  const offset = digest[19] & 0xf;
  const code = ((digest[offset] & 0x7f) << 24) | (digest[offset+1] << 16) | (digest[offset+2] << 8) | digest[offset+3];
  return String(code % 1000000).padStart(6, '0');
}

export function generateMFASecret() {
  return crypto.randomBytes(20).toString('base64').replace(/[+/=]/g, '').slice(0, 32);
}

export async function sendMFACode(userId, method = 'sms') {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  await pool.query(
    'INSERT INTO zearn_mfa_codes (user_id, code, type) VALUES ($1,$2,$3)',
    [userId, code, method]
  );
  // In production: send via Africa's Talking SMS or email
  console.log(`[MFA] Code for ${userId}: ${code}`);
  return { sent: true, method, masked: method === 'sms' ? 'SMS sent to registered number' : 'Code sent to email' };
}

export async function verifyMFACode(userId, code) {
  const r = await pool.query(
    `SELECT * FROM zearn_mfa_codes
     WHERE user_id=$1 AND code=$2 AND used=FALSE AND expires_at>NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [userId, code]
  );
  if (!r.rows.length) return { valid: false, error: 'Invalid or expired code' };
  await pool.query('UPDATE zearn_mfa_codes SET used=TRUE WHERE id=$1', [r.rows[0].id]);
  return { valid: true };
}

// ── Sessions ──────────────────────────────────────────────────
export async function createSession(userId, fingerprint, ip, userAgent) {
  const token = crypto.randomBytes(48).toString('hex');
  const r = await pool.query(
    `INSERT INTO zearn_sessions (user_id, session_token, device_fingerprint, ip_address, user_agent)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [userId, token, fingerprint, ip, userAgent]
  );
  return r.rows[0];
}

export async function validateSession(token, req) {
  if (!token) return null;
  const r = await pool.query(
    `SELECT s.*, u.id as uid, u.email, u.display_name, u.role, u.is_active
     FROM zearn_sessions s
     JOIN zearn_users u ON s.user_id = u.id
     WHERE s.session_token=$1 AND s.is_active=TRUE AND s.expires_at>NOW()`,
    [token]
  );
  if (!r.rows.length) return null;
  const session = r.rows[0];
  if (!session.is_active) return null;

  // Update last activity
  await pool.query('UPDATE zearn_sessions SET last_activity=NOW() WHERE id=$1', [session.id]);

  // IP and Accept-Encoding are part of the legacy fingerprint and can change
  // normally. Treat a user-agent change only as a heuristic anomaly, not proof
  // of compromise, and rate-limit repeated events per session.
  const currentUserAgent = req.headers['user-agent'] || '';
  if (isSessionUserAgentChanged(session.user_agent, currentUserAgent)) {
    try {
      const recent = await pool.query(
        `SELECT 1 FROM zearn_security_events
         WHERE session_id=$1 AND event_type='SESSION_USER_AGENT_CHANGED'
           AND created_at > NOW() - INTERVAL '15 minutes' LIMIT 1`,
        [session.id]
      );
      if (!recent.rows.length) {
        await logSecurityEvent(session.uid, session.id, 'SESSION_USER_AGENT_CHANGED', 'medium',
          'Session user-agent changed; heuristic anomaly, not confirmed account compromise', getClientIp(req));
      }
    } catch {
      // Telemetry failure must not deny an otherwise valid authenticated request.
    }
  }

  return session;
}

export async function revokeSession(token) {
  await pool.query('UPDATE zearn_sessions SET is_active=FALSE WHERE session_token=$1', [token]);
}

export async function getUserSessions(userId) {
  const r = await pool.query(
    `SELECT id, device_fingerprint, ip_address, user_agent, last_activity, created_at, is_active
     FROM zearn_sessions WHERE user_id=$1 ORDER BY last_activity DESC`,
    [userId]
  );
  return r.rows;
}

// ── RBAC ─────────────────────────────────────────────────────
export async function hasPermission(userId, permission) {
  const r = await pool.query(
    `SELECT r.permissions FROM zearn_users u
     JOIN zearn_roles r ON u.role = r.name
     WHERE u.id=$1`, [userId]
  );
  if (!r.rows.length) return false;
  const perms = r.rows[0].permissions;
  return perms.includes('*') || perms.includes(permission);
}

export async function updateUserRole(adminUserId, targetUserId, newRole) {
  const isAdmin = await hasPermission(adminUserId, '*');
  if (!isAdmin) throw new Error('Admin permission required');
  await pool.query('UPDATE zearn_users SET role=$1 WHERE id=$2', [newRole, targetUserId]);
  await logSecurityEvent(adminUserId, null, 'ROLE_CHANGED', 'medium', `User ${targetUserId} role changed to ${newRole}`);
}

// ── Threat detection ──────────────────────────────────────────
export async function analyzeThreats(req) {
  const ip = getClientIp(req);
  const ua = req.headers['user-agent'] || '';
  const threats = [];

  // Bot detection
  const botPatterns = /bot|crawler|spider|scraper|curl|wget|python-requests|go-http/i;
  if (botPatterns.test(ua)) {
    threats.push({ type: 'BOT_DETECTED', severity: 'medium', detail: `Bot user agent: ${ua.slice(0,80)}` });
  }

  // Rapid requests from same IP (check rate limit table)
  const rapidCheck = await pool.query(
    `SELECT count FROM zearn_rate_limits WHERE key=$1`, [`req:${ip}`]
  );
  if (rapidCheck.rows[0]?.count > 100) {
    threats.push({ type: 'HIGH_FREQUENCY_IP', severity: 'high', detail: `${rapidCheck.rows[0].count} requests from ${ip}` });
  }

  // Multiple failed logins from IP
  const failedLogins = await pool.query(
    `SELECT COUNT(*) as c FROM zearn_security_events
     WHERE ip_address=$1 AND event_type='LOGIN_FAILED' AND created_at > NOW() - INTERVAL '1 hour'`,
    [ip]
  );
  if (parseInt(failedLogins.rows[0]?.c) > 5) {
    threats.push({ type: 'BRUTE_FORCE', severity: 'critical', detail: `${failedLogins.rows[0].c} failed logins from ${ip} in last hour` });
  }

  if (threats.length > 0) {
    await logSecurityEvent(null, null, 'THREAT_DETECTED', threats[0].severity,
      threats.map(t => t.detail).join('; '), ip, { threats });
  }

  return threats;
}

// ── Device registry ───────────────────────────────────────────
async function isKnownDevice(userId, fingerprint) {
  const r = await pool.query(
    'SELECT id FROM zearn_device_registry WHERE user_id=$1 AND fingerprint=$2',
    [userId, fingerprint]
  );
  if (r.rows.length) {
    await pool.query('UPDATE zearn_device_registry SET last_seen=NOW() WHERE user_id=$1 AND fingerprint=$2',
      [userId, fingerprint]);
    return true;
  }
  return false;
}

async function registerDevice(userId, fingerprint, userAgent) {
  const name = parseDeviceName(userAgent);
  await pool.query(
    `INSERT INTO zearn_device_registry (user_id, fingerprint, device_name)
     VALUES ($1,$2,$3) ON CONFLICT (user_id, fingerprint) DO UPDATE SET last_seen=NOW()`,
    [userId, fingerprint, name]
  );
}

function parseDeviceName(ua) {
  if (!ua) return 'Unknown Device';
  if (/android/i.test(ua)) return 'Android Device';
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/windows/i.test(ua)) return 'Windows PC';
  if (/mac/i.test(ua)) return 'Mac';
  if (/linux/i.test(ua)) return 'Linux PC';
  return 'Unknown Device';
}

// ── Security event logging ────────────────────────────────────
export async function logSecurityEvent(userId, sessionId, eventType, severity, description, ip, metadata) {
  try {
    await pool.query(
      `INSERT INTO zearn_security_events (user_id, session_id, event_type, severity, description, ip_address, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [userId || null, sessionId || null, eventType, severity, description, ip || null, JSON.stringify(metadata || {})]
    );
  } catch {}
}

export async function getSecurityEvents(userId, limit = 50) {
  const r = await pool.query(
    `SELECT * FROM zearn_security_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2`,
    [userId, limit]
  );
  return r.rows;
}

export async function getSystemSecuritySummary() {
  const [events, threats, sessions, users] = await Promise.all([
    pool.query(`SELECT event_type,
      CASE WHEN event_type IN ('SESSION_FINGERPRINT_MISMATCH','SESSION_USER_AGENT_CHANGED')
        AND severity IN ('high','critical') THEN 'medium' ELSE severity END AS severity,
      COUNT(*) as c
      FROM zearn_security_events WHERE created_at > NOW() - INTERVAL '24 hours'
      GROUP BY event_type, CASE WHEN event_type IN ('SESSION_FINGERPRINT_MISMATCH','SESSION_USER_AGENT_CHANGED')
        AND severity IN ('high','critical') THEN 'medium' ELSE severity END
      ORDER BY c DESC LIMIT 20`),
    pool.query(`SELECT COUNT(*) as c FROM zearn_security_events
      WHERE severity IN ('high','critical')
        AND event_type NOT IN ('SESSION_FINGERPRINT_MISMATCH','SESSION_USER_AGENT_CHANGED')
        AND created_at > NOW() - INTERVAL '24 hours'`),
    pool.query(`SELECT COUNT(*) as c FROM zearn_sessions WHERE is_active=TRUE AND expires_at > NOW()`),
    pool.query(`SELECT COUNT(*) as c FROM zearn_users WHERE is_active=TRUE`),
  ]);
  return {
    last24h: events.rows.map(event => ({
      ...event,
      severity: effectiveSecuritySeverity(event.event_type, event.severity),
    })),
    highThreatCount: parseInt(threats.rows[0]?.c || 0),
    activeSessions: parseInt(sessions.rows[0]?.c || 0),
    totalUsers: parseInt(users.rows[0]?.c || 0),
  };
}

// ── OAuth2 (Google) ────────────────────────────────────────────
export async function handleOAuthCallback(provider, code, req) {
  if (provider === 'google') {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokens.access_token) throw new Error('OAuth token exchange failed');

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = await profileRes.json();

    let user = (await pool.query(
      'SELECT * FROM zearn_users WHERE email=$1 OR (oauth_provider=$2 AND oauth_id=$3)',
      [profile.email, 'google', profile.id]
    )).rows[0];

    if (!user) {
      const r = await pool.query(
        `INSERT INTO zearn_users (email, display_name, oauth_provider, oauth_id, email_verified, password_hash)
         VALUES ($1,$2,'google',$3,TRUE,'oauth') RETURNING *`,
        [profile.email, profile.name, profile.id]
      );
      user = r.rows[0];
      await logSecurityEvent(user.id, null, 'OAUTH_REGISTER', 'info', `Google OAuth signup: ${profile.email}`);
    } else {
      await pool.query('UPDATE zearn_users SET last_login=NOW() WHERE id=$1', [user.id]);
    }

    const fingerprint = buildDeviceFingerprint(req);
    const session = await createSession(user.id, fingerprint, getClientIp(req), req.headers['user-agent']);
    return { user: sanitizeUser(user), session, token: session.session_token };
  }
  throw new Error(`Unsupported OAuth provider: ${provider}`);
}

// ── Helpers ───────────────────────────────────────────────────
function sanitizeUser(user) {
  const { password_hash, mfa_secret, ...safe } = user;
  return safe;
}

function generateTempToken(userId) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET || 'zearn-temp')
    .update(userId + Date.now()).digest('hex');
}

export async function getUserById(userId) {
  const r = await pool.query('SELECT * FROM zearn_users WHERE id=$1', [userId]);
  return r.rows[0] ? sanitizeUser(r.rows[0]) : null;
}

export async function listUsers(adminUserId, limit = 50) {
  const isAdmin = await hasPermission(adminUserId, '*');
  if (!isAdmin) throw new Error('Admin permission required');
  const r = await pool.query(
    `SELECT id, email, phone, display_name, role, is_active, created_at, last_login
     FROM zearn_users ORDER BY created_at DESC LIMIT $1`, [limit]
  );
  return r.rows;
}

export { pool as secPool };
