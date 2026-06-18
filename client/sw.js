/**
 * ZEARN AI — Service Worker (PWA + Offline)
 * Enables: Install to home screen, offline chat, push notifications
 */

const CACHE_NAME = 'zearn-v3-' + '20260616';
const OFFLINE_CACHE = [
  '/',
  '/index.html',
  '/vision-panel.html',
  '/notebook.html',
  '/zearn-monitor.html',
  '/mcp-panel.html',
  '/admin.html',
  '/network.html',
];
const API_CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// ── Install ───────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(OFFLINE_CACHE.map(url => new Request(url, { cache: 'reload' })))
        .catch(() => {
          return Promise.allSettled(
            OFFLINE_CACHE.map(url => cache.add(url).catch(() => {}))
          );
        });
    }).then(() => self.skipWaiting())
  );
});

// ── Activate ──────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

// ── Fetch strategy ────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // API calls: network first, fall back to cached response
  if (url.hostname.includes('onrender.com') || url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request.clone())
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then(cached =>
          cached || new Response(JSON.stringify({
            error: 'offline',
            message: 'ZEARN is offline. Your message will be sent when connection is restored.',
            offline: true
          }), { headers: { 'Content-Type': 'application/json' } })
        ))
    );
    return;
  }

  // HTML pages: cache first for instant load, update in background
  if (event.request.destination === 'document') {
    event.respondWith(
      caches.match(event.request).then(cached => {
        const fetchPromise = fetch(event.request)
          .then(response => {
            if (response.ok) {
              caches.open(CACHE_NAME).then(cache => cache.put(event.request, response.clone()));
            }
            return response;
          }).catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Static assets: cache first
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});

// ── Push notifications ────────────────────────────────────────
self.addEventListener('push', event => {
  const data = event.data?.json() || {};
  const options = {
    body: data.body || 'ZEARN AI has a notification for you',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    vibrate: data.critical ? [200, 100, 200, 100, 200] : [100],
    tag: data.tag || 'zearn-notification',
    data: { url: data.url || '/' },
    actions: data.actions || [
      { action: 'open', title: 'Open ZEARN' },
      { action: 'dismiss', title: 'Dismiss' }
    ],
    requireInteraction: data.critical || false,
  };
  event.waitUntil(
    self.registration.showNotification(data.title || '🚨 ZEARN Alert', options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(url);
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});

// ── Background sync (send queued offline messages) ────────────
self.addEventListener('sync', event => {
  if (event.tag === 'zearn-offline-queue') {
    event.waitUntil(processOfflineQueue());
  }
});

async function processOfflineQueue() {
  const cache = await caches.open('zearn-offline-queue');
  const keys = await cache.keys();
  for (const key of keys) {
    try {
      const request = await cache.match(key);
      const response = await fetch(request.clone());
      if (response.ok) {
        await cache.delete(key);
        await self.clients.matchAll().then(clients =>
          clients.forEach(c => c.postMessage({ type: 'SYNC_SUCCESS', url: key.url }))
        );
      }
    } catch {}
  }
}
