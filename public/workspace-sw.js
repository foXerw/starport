const version = 'starport-offline-1';
const shell = ['/offline.html', '/offline.js', '/harbor.webp', '/starport-192.png', '/starport-512.png'];
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(shell))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('starport-offline-') && key !== version) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' && url.pathname === '/workspace/') {
    // Never cache personalized HTML or API responses.
    event.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
  } else if (shell.includes(url.pathname) && !url.search) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window' })
      .then((clients) => clients[0]?.focus() || self.clients.openWindow('/workspace/')),
  );
});
