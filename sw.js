const CACHE_PREFIX = 'nikon-live-meter-';
const CACHE = CACHE_PREFIX + 'v7-5-luminarie';
const ASSETS = [
  './', './index.html', './app.js', './navigation.js', './style.css',
  './guida.html', './manifest.webmanifest', './icon.svg',
  './pratica/', './pratica/index.html', './pratica/pratica.css',
  './pratica/pratica.js', './pratica/cards.js', './pratica/exposure.js',
  './pratica/scene.js', './pratica/assets/scena.jpg', './pratica/assets/schede-fotografiche.pdf',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.status === 200) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      const saved = await cache.match(request, { ignoreSearch: true });
      if (saved) return saved;
      throw error;
    }
  })());
});
