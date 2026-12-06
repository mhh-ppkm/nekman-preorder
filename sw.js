// Service worker ringkas: rangkaian dahulu, cache sebagai sandaran luar talian.
const CACHE = 'nekman-20261206a';
const SHELL = ['./', './index.html', './css/style.css', './js/app.js', './js/store.js', './js/config.js', './assets/logo.svg', './assets/ayam.jpg', './assets/teh.jpg', './assets/ayam-thumb.jpg', './assets/teh-thumb.jpg', './assets/qr.jpg', './assets/icon-192.png', './assets/icon-512.png', './assets/apple-touch-icon.png', './manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Firebase, peta & fon terus ke rangkaian
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)).catch(() => {}); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
