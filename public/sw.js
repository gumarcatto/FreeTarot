const CACHE_NAME = 'freetarot-rws-v1';

const CARD_ASSETS = (() => {
  const list = ['./cards/card-back.svg'];
  for (let i = 0; i <= 21; i++) {
    list.push(`./cards/major-${String(i).padStart(2, '0')}.jpg`);
  }
  for (const suit of ['wands', 'cups', 'swords', 'pentacles']) {
    for (let n = 1; n <= 14; n++) {
      list.push(`./cards/${suit}-${String(n).padStart(2, '0')}.jpg`);
    }
  }
  return list;
})();

const SHELL_ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.svg', './icons/icon-512.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([...SHELL_ASSETS, ...CARD_ASSETS])),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for static card assets & icons
  if (url.pathname.includes('/cards/') || url.pathname.includes('/icons/')) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((res) => {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // Network-first with cache fallback for HTML/JS/CSS bundles
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html'))),
  );
});
