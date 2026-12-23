// Canteen service worker. Caches the app shell and static files.
// API calls (orders, live events) are never cached, so status always stays live.
const VERSION = 'canteen-v11';
const SHELL = ['/', '/kitchen', '/delivery', '/admin', '/style.css', '/app.js', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => { caches.open(VERSION).then((c) => c.put(req, res.clone())); return res; })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('/'))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { caches.open(VERSION).then((c) => c.put(req, res.clone())); return res; })));
});

self.addEventListener('push', (e) => e.waitUntil(self.registration.showNotification('Canteen update', { body: 'Naya order, message ya status. Kholne ke liye tap karein.', icon: '/icons/icon-192.png', vibrate: [300, 100, 300], requireInteraction: true })));
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((w) => (w[0] ? w[0].focus() : self.clients.openWindow('/')))); });
