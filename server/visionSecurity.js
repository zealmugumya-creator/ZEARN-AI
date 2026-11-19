/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

import { safeEqual } from './authUtils.js';

const MAX_IMAGE_BASE64_CHARS = Math.ceil((4 * 1024 * 1024) / 3) * 4;
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_MESSAGE_CHARS = 1000;
const MAX_HISTORY_CHARS = 6000;

export function createRequireVisionSession(validateSession, adminToken = '') {
  return async function requireVisionSession(req, res, next) {
    const auth = req.headers.authorization;
    const token = (auth?.startsWith('Bearer ') ? auth.slice(7) : null)
      || req.headers['x-zearn-token'];
    if (!token || safeEqual(token, adminToken)) {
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
  const { image, mime, mimeType, mode, question, prompt, history } = req.body || {};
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
  if (history != null && (!Array.isArray(history) || history.length > MAX_HISTORY_MESSAGES)) {
    return res.status(400).json({ error: `Conversation context must contain no more than ${MAX_HISTORY_MESSAGES} messages.` });
  }
  const safeHistory = [];
  let historyChars = 0;
  for (const item of history || []) {
    if (!item || !['user', 'assistant'].includes(item.role)
      || typeof item.content !== 'string' || !item.content.trim()
      || item.content.length > MAX_HISTORY_MESSAGE_CHARS) {
      return res.status(400).json({ error: 'Conversation context contains an invalid or oversized message.' });
    }
    historyChars += item.content.length;
    if (historyChars > MAX_HISTORY_CHARS) {
      return res.status(400).json({ error: 'Conversation context is too long.' });
    }
    safeHistory.push({ role: item.role, content: item.content.trim() });
  }
  req.visionMime = normalizedMime;
  req.visionHistory = safeHistory;
  return next();
}
