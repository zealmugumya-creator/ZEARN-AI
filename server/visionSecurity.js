/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

const MAX_IMAGE_BASE64_CHARS = Math.ceil((4 * 1024 * 1024) / 3) * 4;
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function createRequireVisionSession(validateSession, adminToken = '') {
  return async function requireVisionSession(req, res, next) {
    const auth = req.headers.authorization;
    const token = (auth?.startsWith('Bearer ') ? auth.slice(7) : null)
      || req.headers['x-zearn-token'];
    if (!token || token === adminToken) {
      return res.status(401).json({ error: 'Sign in to use camera analysis.' });
    }
    try {
      const session = await validateSession(token, req);
      if (!session) return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
      req.user = session;
      req.userId = session.uid;
      return next();
    } catch (error) {
      console.warn('[Vision auth] Session validation failed:', error.message);
      return res.status(401).json({ error: 'Unable to verify your session.' });
    }
  };
}

export function validateVisionPayload(req, res, next) {
  const { image, mime, mimeType, mode, question, prompt } = req.body || {};
  if (typeof image !== 'string' || image.length < 100) {
    return res.status(400).json({ error: 'A camera image is required.' });
  }
  const normalizedMime = mime || mimeType || 'image/jpeg';
  if (!ALLOWED_MIMES.has(normalizedMime)) {
    return res.status(415).json({ error: 'Use a JPEG, PNG, or WebP image.' });
  }
  if (image.length > MAX_IMAGE_BASE64_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
    return res.status(413).json({ error: 'Image is too large or invalid. Maximum decoded image size is 4 MiB.' });
  }
  const header = image.slice(0, 16);
  const matchesMime = normalizedMime === 'image/jpeg' ? header.startsWith('/9j/')
    : normalizedMime === 'image/png' ? header.startsWith('iVBORw0KGgo')
    : header.startsWith('UklGR');
  if (!matchesMime) return res.status(415).json({ error: 'Image content does not match its declared file type.' });

  const allowedModes = new Set(['security', 'learning', 'code', 'traffic', 'inventory', 'analysis', 'gesture']);
  if (mode && !allowedModes.has(mode)) return res.status(400).json({ error: 'Unknown camera analysis mode.' });
  if (question != null && (typeof question !== 'string' || question.length > 1000)) {
    return res.status(400).json({ error: 'Question must be 1,000 characters or fewer.' });
  }
  if (prompt != null && (typeof prompt !== 'string' || prompt.length > 1000)) {
    return res.status(400).json({ error: 'Prompt must be 1,000 characters or fewer.' });
  }
  req.visionMime = normalizedMime;
  return next();
}
