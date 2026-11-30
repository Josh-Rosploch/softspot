const SHELL_VERSION = '2.5.0';
const SCOPE_PATH = new URL(self.registration.scope).pathname;

function hashScopePath(str) {
  const s = String(str || '/');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

const SCOPE_ID = 's_' + hashScopePath(SCOPE_PATH);
const CACHE_PREFIX = 'softspot-shell-' + SCOPE_ID + '-';
const CACHE_NAME = CACHE_PREFIX + 'v' + SHELL_VERSION;

const SHELL_ASSETS = [
  './',
  './index.html',
  './privacy.html',
  './terms.html',
  './src/style.css?v=' + SHELL_VERSION,
  './src/apis.js?v=' + SHELL_VERSION,
  './src/app.js?v=' + SHELL_VERSION
];

const OPTIONAL_LOGO_ASSETS = [
  './logo/logo.svg',
  './logo/favicon.svg',
  './logo/favicon-32.png',
  './logo/apple-touch-icon.png',
  './logo/icon-192.png',
  './logo/icon-512.png',
  './logo/icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_ASSETS);
    await Promise.all(
      OPTIONAL_LOGO_ASSETS.map((asset) => cache.add(asset).catch(() => {}))
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

const LOGO_SUFFIXES = [
  '/logo/logo.svg',
  '/logo/favicon.svg',
  '/logo/favicon-32.png',
  '/logo/apple-touch-icon.png',
  '/logo/icon-192.png',
  '/logo/icon-512.png',
  '/logo/icon-512-maskable.png'
];

function isShellRequest(request, url) {
  if (!url.pathname.startsWith(SCOPE_PATH)) return false;
  if (request.mode === 'navigate') return true;
  const p = url.pathname || '';
  return p === SCOPE_PATH ||
    p.endsWith('/index.html') ||
    p.endsWith('/privacy.html') ||
    p.endsWith('/terms.html') ||
    p.endsWith('/src/style.css') ||
    p.endsWith('/src/apis.js') ||
    p.endsWith('/src/app.js') ||
    LOGO_SUFFIXES.some((suf) => p.endsWith(suf));
}

function isMatchingVersionedAsset(url) {
  const p = url.pathname || '';
  if (p.endsWith('/src/style.css') || p.endsWith('/src/apis.js') || p.endsWith('/src/app.js')) {
    return url.searchParams.get('v') === SHELL_VERSION;
  }
  if (LOGO_SUFFIXES.some((suf) => p.endsWith(suf))) {
    return true;
  }
  return false;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Strictly ignore third-party API origins (Gemini, Discogs, Spotify, Google, iTunes, Deezer)
  if (url.origin !== self.location.origin) return;
  if (!isShellRequest(req, url)) return;

  // Network-first with collision-free scope-isolated cache, 5xx outage fallback,
  // page-accurate legal route caching, and atomic version-locked caching.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const p = url.pathname || '';
    const isPrivacyNav = p.endsWith('/privacy.html');
    const isTermsNav = p.endsWith('/terms.html');

    const serveFallback = async () => {
      if (req.mode === 'navigate') {
        const exactNav = await cache.match(req);
        if (exactNav) return exactNav;
        if (isPrivacyNav) {
          const cachedPrivacy = await cache.match('./privacy.html');
          if (cachedPrivacy) return cachedPrivacy;
        }
        if (isTermsNav) {
          const cachedTerms = await cache.match('./terms.html');
          if (cachedTerms) return cachedTerms;
        }
        const cachedIndex = await cache.match('./index.html') || await cache.match('./');
        if (cachedIndex) return cachedIndex;
      } else {
        const exact = await cache.match(req);
        if (exact) return exact;
      }
      return new Response('Offline — Soft Spot app shell not cached yet.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    };

    try {
      const networkRes = await fetch(req);
      if (!networkRes || networkRes.status >= 500) {
        return await serveFallback();
      }
      if (networkRes.ok && (networkRes.type === 'basic' || networkRes.type === 'default')) {
        if (req.mode === 'navigate') {
          const textCopy = networkRes.clone();
          const cacheCopy = networkRes.clone();
          if (isPrivacyNav) {
            textCopy.text().then((htmlText) => {
              if (htmlText.includes('src/style.css?v=' + SHELL_VERSION)) {
                cache.put('./privacy.html', cacheCopy).catch(() => {});
              }
            }).catch(() => {});
          } else if (isTermsNav) {
            textCopy.text().then((htmlText) => {
              if (htmlText.includes('src/style.css?v=' + SHELL_VERSION)) {
                cache.put('./terms.html', cacheCopy).catch(() => {});
              }
            }).catch(() => {});
          } else {
            textCopy.text().then((htmlText) => {
              if (
                htmlText.includes('src/app.js?v=' + SHELL_VERSION) &&
                htmlText.includes('src/apis.js?v=' + SHELL_VERSION) &&
                htmlText.includes('src/style.css?v=' + SHELL_VERSION)
              ) {
                cache.put('./index.html', cacheCopy).catch(() => {});
              }
            }).catch(() => {});
          }
        } else if (isMatchingVersionedAsset(url)) {
          cache.put(req, networkRes.clone()).catch(() => {});
        }
      }
      return networkRes;
    } catch (_) {
      return await serveFallback();
    }
  })());
});
