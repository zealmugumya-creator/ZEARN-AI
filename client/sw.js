// sw.js — ZEARN AI Service Worker v8.0
// Offline support + push notifications + cache management

const CACHE = 'zearn-v8';
const STATIC = ['/index.html', '/manifest.json', '/offline.html'];

// Install — cache static assets
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(STATIC).catch(() => {}))
  );
  self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch — network first, cache fallback
self.addEventListener('fetch', e => {
  // Skip non-GET and API requests
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('onrender.com')) return;
  if (e.request.url.includes('api.groq.com')) return;
  if (e.request.url.includes('googleapis.com')) return;

  e.respondWith(
    fetch(e.request)
      .then(res => {
        // Cache successful HTML/JS/CSS responses
        if (res.ok && ['text/html','text/javascript','text/css'].some(t =>
          res.headers.get('content-type')?.includes(t)
        )) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request).then(cached =>
          cached || caches.match('/offline.html')
        )
      )
  );
});

// Push notifications
self.addEventListener('push', e => {
  const data = e.data?.json() || { title: 'ZEARN AI', body: 'New message' };
  e.waitUntil(
    self.registration.showNotification(data.title || 'ZEARN AI', {
      body: data.body || 'You have a new message',
      icon: '/icon-192.png',
      badge: '/icon-96.png',
      vibrate: [200, 100, 200],
      data: { url: data.url || '/' },
    })
  );
});

// Notification click
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window' }).then(list => {
      for (const client of list) {
        if (client.url === '/' && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('/');
    })
  );
});
