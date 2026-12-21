const CACHE_NAME = 'stacklivo-v6';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      return cached || new Response('', { status: 503, statusText: 'Offline' });
    })
  );
});

// Push banner on top of the phone/PC, for people who subscribed in the
// footer and tapped Allow. Payload is parsed safely: anything unexpected
// still shows a plain Stacklivo notification instead of breaking.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  if (!data || typeof data !== 'object') data = {};
  const title = typeof data.title === 'string' && data.title.trim()
    ? data.title.trim().slice(0, 120) : 'Stacklivo Solution';
  const body = typeof data.body === 'string' ? data.body.slice(0, 300) : '';
  const link = typeof data.link === 'string' ? data.link.slice(0, 500) : '';
  event.waitUntil(self.registration.showNotification(title, {
    body: body || 'You have a new notification from Stacklivo Solution.',
    icon: '/logo-192.png',
    badge: '/logo-192.png',
    data: { link }
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Open the link that was sent when it is a real http/https address,
  // otherwise the website itself.
  let target = self.location.origin + '/';
  try {
    const u = new URL((event.notification.data || {}).link || '', self.location.origin);
    if (u.protocol === 'https:' || u.protocol === 'http:') target = u.href;
  } catch { /* keep the website */ }
  event.waitUntil((async () => {
    const open = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of open) {
      if (client.url === target && 'focus' in client) return client.focus();
    }
    return clients.openWindow(target);
  })());
});
