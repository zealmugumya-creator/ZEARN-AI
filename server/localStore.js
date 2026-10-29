/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN AI — Local Store (localStore.js)
 * Pure JavaScript in-memory + JSON file store.
 * Replaces better-sqlite3 which does NOT compile on Node.js 26.
 *
 * Used as fallback when PostgreSQL is unavailable.
 * Data persists to data/zearn-local.json between restarts.
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR  = path.join(__dirname, '..', 'data');
const DB_FILE   = path.join(DATA_DIR, 'zearn-local.json');

// ── In-memory store ───────────────────────────────────────────
const store = {
  conversations: [],
  messages:      [],
  knowledge:     [],
  visionEvents:  [],
  previews:      {},
  sessions:      {},
};

// ── Load from disk on startup ─────────────────────────────────
export function loadLocal() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      Object.assign(store, JSON.parse(raw));
      console.log(`[localStore] Loaded from ${DB_FILE}`);
    }
  } catch (e) {
    console.warn('[localStore] Could not load:', e.message);
  }
}

// ── Persist to disk ───────────────────────────────────────────
let _saveTimer = null;
export function saveLocal() {
  // Debounce — write at most once per second
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2));
    } catch (e) {
      console.warn('[localStore] Could not save:', e.message);
    }
  }, 1000);
}

// ── Knowledge (local fallback) ────────────────────────────────
export function localAddFact(fact, category = 'general', source = 'local', confidence = 1.0) {
  if (!fact || fact.length < 10) return false;
  const exists = store.knowledge.some(k => k.fact === fact);
  if (exists) return false;
  store.knowledge.push({
    id:         `fact_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fact,
    category,
    source,
    confidence,
    created_at: new Date().toISOString(),
  });
  saveLocal();
  return true;
}

export function localSearchFacts(message, limit = 8) {
  const words = String(message)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2);

  if (!words.length) return [];

  const BOOST = { 'zearn-system': 2, coding: 2, security: 2, uganda: 2, debugging: 2 };

  const seen = new Set();
  return store.knowledge
    .map(k => {
      const text  = (k.fact + ' ' + k.category).toLowerCase();
      const score = words.filter(w => text.includes(w)).length;
      return { ...k, score: score * (BOOST[k.category] || 1) };
    })
    .filter(k => {
      if (k.score === 0 || seen.has(k.fact)) return false;
      seen.add(k.fact);
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function localCountFacts() {
  return store.knowledge.length;
}

// ── Conversations (local fallback) ────────────────────────────
export function localSaveConversation(convId, sessionId, userMsg, aiMsg) {
  const existing = store.conversations.find(c => c.id === convId);
  if (!existing) {
    store.conversations.push({ id: convId, session_id: sessionId, created_at: new Date().toISOString() });
  }
  store.messages.push(
    { conversation_id: convId, role: 'user',      content: userMsg, created_at: new Date().toISOString() },
    { conversation_id: convId, role: 'assistant', content: aiMsg,   created_at: new Date().toISOString() }
  );
  // Keep max 1000 messages in memory
  if (store.messages.length > 1000) store.messages = store.messages.slice(-1000);
  saveLocal();
}

export function localGetConversations(sessionId, limit = 50) {
  return store.conversations
    .filter(c => c.session_id === sessionId)
    .slice(-limit)
    .reverse();
}

export function localGetMessages(convId) {
  return store.messages.filter(m => m.conversation_id === convId);
}

// ── Previews (local fallback) ─────────────────────────────────
export function localSavePreview(id, html) {
  store.previews[id] = html;
  // Keep max 100 previews
  const keys = Object.keys(store.previews);
  if (keys.length > 100) delete store.previews[keys[0]];
  saveLocal();
}

export function localGetPreview(id) {
  return store.previews[id] || null;
}

export { store };
