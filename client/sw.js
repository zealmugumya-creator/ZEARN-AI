/**
 * ZEARN AI — Service Worker v4.1
 * KEY CHANGE: HTML pages now use NETWORK-FIRST (not cache-first).
 * This means every page load always gets the latest version from the server.
 * The cache only serves as a fallback when offline.
 * The version string is updated on every deploy via fix.cjs.
 */

<<<<<<< HEAD
const CACHE = 'zearn-v9';
const STATIC = ['/index.html', '/manifest.json', '/offline.html'];
=======
// SW_VERSION is injected by fix.cjs on every build — forces SW update
const SW_VERSION = 'zearn-v4-mrkhaa6w';
const CACHE_NAME = SW_VERSION;
>>>>>>> origin/main

// ── Install: skip waiting immediately so new SW activates right away ──
self.addEventListener('install', () => self.skipWaiting());

// ── Activate: delete all old caches, claim all clients immediately ──
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ── Fetch: network-first for HTML and API, cache-first for assets ──
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Never cache chrome-extension, websocket, or non-GET
  if (event.request.method !== 'GET') return;
  if (!url.protocol.startsWith('http')) return;

  // API calls: network only (no cache — always fresh)
  if (url.hostname.includes('onrender.com') || url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(JSON.stringify({ error: 'offline', offline: true }),
          { headers: { 'Content-Type': 'application/json' } })
      )
    );
    return;
  }

  // HTML pages: NETWORK FIRST — always try to get the latest version.
  // Only fall back to cache if the network fails (offline).
  if (event.request.destination === 'document' || url.pathname.endsWith('.html') || url.pathname === '/') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // JS/CSS/fonts: cache first (safe to cache, rarely change)
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return response;
      });
    })
  );
});

// ── Push notifications ──────────────────────────────────────────
self.addEventListener('push', event => {
  const data = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification(data.title || '🚨 ZEARN Alert', {
      body: data.body || 'ZEARN AI has a notification for you',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      vibrate: data.critical ? [200, 100, 200] : [100],
      tag: data.tag || 'zearn-notification',
      data: { url: data.url || '/' },
      requireInteraction: data.critical || false,
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
      for (const w of ws) {
        if (w.url.includes(self.location.origin) && 'focus' in w) {
          w.navigate(url); return w.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});
