const CACHE = 'evelyn-v48';
const ASSETS = ['./', './index.html', './hud.css', './hud.js', './manifest.json', './icon-192.png', './icon-512.png', './fonts/TwemojiCountryFlags.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {})); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Evelyn', {
    body: d.body || '', icon: './icon-192.png', badge: './icon-192.png', tag: d.tag || 'evelyn-' + Date.now(),
    renotify: true, vibrate: [300, 150, 300], data: { url: d.url || './?alert=1' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => 'focus' in x);
    if (c) { c.navigate ? c.navigate(url).catch(() => {}) : null; return c.focus(); }
    return clients.openWindow(url);
  }));
});
