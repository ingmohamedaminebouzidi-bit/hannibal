// Service worker : l'application fonctionne hors ligne et sur réseau faible.
// Changer CACHE_VERSION à chaque déploiement de fichiers statiques.
const CACHE_VERSION = 'om-v4';
const SHELL = [
  '/', '/index.html', '/css/app.css', '/js/app.js', '/js/ui.js', '/js/i18n.js', '/js/schema.js', '/js/engine.js',
  '/manifest.webmanifest', '/icons/logo-96.png', '/icons/watermark.webp', '/icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Administration et API privées : jamais en cache.
  if (url.pathname.startsWith('/admin') || (url.pathname.startsWith('/api/') && url.pathname !== '/api/content')) return;

  // Contenu et pages : réseau d'abord, cache si hors ligne.
  if (url.pathname === '/api/content' || req.mode === 'navigate') {
    event.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(url.pathname === '/api/content' ? req : '/', copy)); }
      return res;
    }).catch(() => caches.match(url.pathname === '/api/content' ? req : '/')));
    return;
  }

  // Fichiers statiques : cache d'abord, mise à jour en arrière-plan.
  event.respondWith(caches.match(req).then((cached) => {
    const network = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => cached);
    return cached || network;
  }));
});
