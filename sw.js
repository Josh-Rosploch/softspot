const SHELL_VERSION = '2.7.2';
const SHELL_MARKER = '/* softspot-shell: ' + SHELL_VERSION + ' */';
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
  './logo/icon-512-maskable.png',
  './logo/og-preview.png'
];

function isPrivacyPath(pathname) {
  return /\/privacy(\.html|\/)?$/i.test(String(pathname || ''));
}

function isTermsPath(pathname) {
  return /\/terms(\.html|\/)?$/i.test(String(pathname || ''));
}

function isVerifiedHtmlForPath(assetPath, htmlText) {
  const txt = String(htmlText || '');
  if (isPrivacyPath(assetPath) || isTermsPath(assetPath)) {
    return txt.includes('src/style.css?v=' + SHELL_VERSION);
  }
  return (
    txt.includes('src/style.css?v=' + SHELL_VERSION) &&
    txt.includes('src/apis.js?v=' + SHELL_VERSION) &&
    txt.includes('src/app.js?v=' + SHELL_VERSION)
  );
}

function isVerifiedCodeAsset(text) {
  return String(text || '').includes(SHELL_MARKER);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    // C09: Fetch and verify ALL release markers & HTML version links BEFORE committing to cache.
    // Let active tabs finish cleanly on the current release without forcing immediate activation.
    const verifiedPairs = [];
    for (const asset of SHELL_ASSETS) {
      const res = await fetch(asset, { cache: 'no-cache' });
      if (!res || !res.ok) {
        throw new Error('SW install failed fetching ' + asset + ' (HTTP ' + (res ? res.status : 'ERR') + ')');
      }
      const text = await res.clone().text();
      if (asset.includes('/src/')) {
        if (!isVerifiedCodeAsset(text)) {
          throw new Error('SW install aborted: missing release marker in ' + asset);
        }
      } else {
        if (!isVerifiedHtmlForPath(asset, text)) {
          throw new Error('SW install aborted: HTML version mismatch in ' + asset);
        }
      }
      verifiedPairs.push([asset, res]);
    }

    const cache = await caches.open(CACHE_NAME);
    for (const [asset, res] of verifiedPairs) {
      await cache.put(asset, res);
    }
    await Promise.all(
      OPTIONAL_LOGO_ASSETS.map((asset) => cache.add(asset).catch(() => {}))
    );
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
  '/logo/icon-512-maskable.png',
  '/logo/og-preview.png'
];

function isShellRequest(request, url) {
  if (!url.pathname.startsWith(SCOPE_PATH)) return false;
  if (request.mode === 'navigate') return true;
  const p = url.pathname || '';
  return p === SCOPE_PATH ||
    p.endsWith('/index.html') ||
    isPrivacyPath(p) ||
    isTermsPath(p) ||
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

  // Strictly ignore third-party API origins (Gemini, Discogs, Google, iTunes, Deezer)
  if (url.origin !== self.location.origin) return;
  if (!isShellRequest(req, url)) return;

  // Network-first with scope-isolated cache, verified marker/version checks,
  // clean extensionless legal route mapping (/privacy, /terms), and 5xx outage fallback.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const p = url.pathname || '';
    const isPrivacyNav = isPrivacyPath(p);
    const isTermsNav = isTermsPath(p);

    const serveFallback = async () => {
      if (req.mode === 'navigate' || isPrivacyNav || isTermsNav) {
        if (isPrivacyNav) {
          const cachedPrivacy = await cache.match('./privacy.html');
          if (cachedPrivacy) return cachedPrivacy;
        }
        if (isTermsNav) {
          const cachedTerms = await cache.match('./terms.html');
          if (cachedTerms) return cachedTerms;
        }
        const exactNav = await cache.match(req);
        if (exactNav) return exactNav;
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
      // If a static host doesn't rewrite extensionless /privacy or /terms (404), serve the cached legal page cleanly
      if (networkRes.status === 404 && (isPrivacyNav || isTermsNav)) {
        const cachedLegal = await cache.match(isPrivacyNav ? './privacy.html' : './terms.html');
        if (cachedLegal) return cachedLegal;
      }
      if (networkRes.ok && (networkRes.type === 'basic' || networkRes.type === 'default')) {
        if (req.mode === 'navigate') {
          const textCopy = networkRes.clone();
          const cacheCopy = networkRes.clone();
          if (isPrivacyNav) {
            textCopy.text().then((htmlText) => {
              if (isVerifiedHtmlForPath('./privacy.html', htmlText)) {
                cache.put('./privacy.html', cacheCopy).catch(() => {});
              }
            }).catch(() => {});
          } else if (isTermsNav) {
            textCopy.text().then((htmlText) => {
              if (isVerifiedHtmlForPath('./terms.html', htmlText)) {
                cache.put('./terms.html', cacheCopy).catch(() => {});
              }
            }).catch(() => {});
          } else {
            textCopy.text().then((htmlText) => {
              if (isVerifiedHtmlForPath('./index.html', htmlText)) {
                cache.put('./index.html', cacheCopy).catch(() => {});
              }
            }).catch(() => {});
          }
        } else if (isMatchingVersionedAsset(url)) {
          const isCode = p.endsWith('/src/style.css') || p.endsWith('/src/apis.js') || p.endsWith('/src/app.js');
          if (isCode) {
            const textCopy = networkRes.clone();
            const cacheCopy = networkRes.clone();
            textCopy.text().then((codeText) => {
              if (isVerifiedCodeAsset(codeText)) {
                cache.put(req, cacheCopy).catch(() => {});
              }
            }).catch(() => {});
          } else {
            cache.put(req, networkRes.clone()).catch(() => {});
          }
        }
      }
      return networkRes;
    } catch (_) {
      return await serveFallback();
    }
  })());
});
