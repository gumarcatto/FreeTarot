const CACHE_NAME = 'freetarot-rws-v5';
const CDN_PUBLIC_BASE = 'https://cdn.jsdelivr.net/gh/gumarcatto/FreeTarot@main/public/';

const SHELL_ASSETS = [
  './',
  './manifest.webmanifest',
  './cards/card-back.svg',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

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

function toAssetRelPath(urlStr) {
  try {
    const url = new URL(urlStr, self.location.href);
    const match = url.pathname.match(/\/(cards|icons)\/(.+)$/);
    return match ? `${match[1]}/${match[2]}` : null;
  } catch {
    return null;
  }
}

async function fetchNonEmpty(reqOrUrl, minBytes = 64) {
  const res = await fetch(reqOrUrl);
  if (!res.ok || res.status !== 200) {
    throw new Error(`HTTP ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength < minBytes) {
    throw new Error(`Truncated response (${buf.byteLength} bytes)`);
  }
  const headers = new Headers(res.headers);
  headers.set('Content-Length', String(buf.byteLength));
  return new Response(buf, {
    status: 200,
    statusText: res.statusText || 'OK',
    headers,
  });
}

async function fetchValidResponse(reqOrUrl, minBytes = 64) {
  const urlStr = typeof reqOrUrl === 'string' ? reqOrUrl : reqOrUrl.url;
  try {
    return await fetchNonEmpty(reqOrUrl, minBytes);
  } catch (err) {
    const rel = toAssetRelPath(urlStr);
    if (rel) {
      return await fetchNonEmpty(`${CDN_PUBLIC_BASE}${rel}`, minBytes);
    }
    throw err;
  }
}

async function getValidCached(cache, request) {
  const cached = await cache.match(request);
  if (!cached) return null;
  try {
    const blob = await cached.clone().blob();
    if (blob.size < 64) {
      await cache.delete(request);
      return null;
    }
    return cached;
  } catch {
    return null;
  }
}

async function warmCardCache() {
  const cache = await caches.open(CACHE_NAME);
  const batchSize = 6;
  for (let i = 0; i < CARD_ASSETS.length; i += batchSize) {
    const batch = CARD_ASSETS.slice(i, i + batchSize);
    await Promise.allSettled(
      batch.map(async (assetUrl) => {
        const existing = await getValidCached(cache, assetUrl);
        if (existing) return;
        const minSize = assetUrl.endsWith('.jpg') ? 1000 : 64;
        const valid = await fetchValidResponse(assetUrl, minSize);
        await cache.put(assetUrl, valid);
      }),
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        SHELL_ASSETS.map(async (asset) => {
          const valid = await fetchValidResponse(asset, 64);
          await cache.put(asset, valid);
        }),
      ),
    ),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
  void warmCardCache();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first with anti-0-byte validation for card & icon assets
  if (url.pathname.includes('/cards/') || url.pathname.includes('/icons/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await getValidCached(cache, event.request);
        if (cached) return cached;

        const minSize = url.pathname.endsWith('.jpg') ? 1000 : 64;
        const fresh = await fetchValidResponse(event.request, minSize);
        await cache.put(event.request, fresh.clone());
        return fresh;
      })(),
    );
    return;
  }

  // Network-first with validated cache fallback for app shell / navigation
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetchValidResponse(event.request, 64);
        await cache.put(event.request, fresh.clone());
        return fresh;
      } catch {
        const cached = await getValidCached(cache, event.request);
        if (cached) return cached;
        const fallback = await getValidCached(cache, './');
        if (fallback) return fallback;
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      }
    })(),
  );
});
