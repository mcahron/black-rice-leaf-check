// Service worker: keeps the app, its models and the LiteRT.js runtime on the
// phone so classification works with Wi-Fi and mobile data turned off.
// Bump CACHE_VERSION whenever app files or models change.

const CACHE_VERSION = 'brl-v0.6.3';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/config.js', './js/camera.js', './js/engine.js', './js/preprocess.js', './js/store.js', './js/recommendations.js', './js/simple_text.js', './js/i18n.js',
  './js/zip.js',
  './js/xlsx.js',
  './models/models.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
];
const RUNTIME_HOSTS = ['cdn.jsdelivr.net'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    await cache.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    // Pre-cache every bundled model file listed in models.json.
    try {
      const cfg = await (await fetch('./models/models.json', { cache: 'reload' })).json();
      const files = cfg.models.map(m => m.file).filter(Boolean);
      await cache.addAll(files.map(f => new Request(f, { cache: 'reload' })));
    } catch (e) { console.warn('Model pre-cache failed', e); }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Keep the LiteRT.js runtime from the old cache, so the app still works
    // offline right after an update.
    const fresh = await caches.open(CACHE_VERSION);
    for (const key of await caches.keys()) {
      if (key === CACHE_VERSION) continue;
      try {
        const old = await caches.open(key);
        for (const req of await old.keys()) {
          if (RUNTIME_HOSTS.includes(new URL(req.url).hostname) && !(await fresh.match(req))) {
            const res = await old.match(req);
            if (res) await fresh.put(req, res);
          }
        }
      } catch { /* ignore */ }
      await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !RUNTIME_HOSTS.includes(url.hostname)) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      try {
        const fresh = await fetch(req);
        // Keep only a real copy of the app page: a 404 or error page for a
        // mistyped address must not replace the offline copy.
        const path = new URL(req.url).pathname;
        const scope = new URL(self.registration.scope).pathname;
        if (fresh.ok && (path === scope || path === scope + 'index.html')) cache.put('./index.html', fresh.clone());
        return fresh;
      } catch {
        return (await cache.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  // Model files and the LiteRT.js runtime never change under the same name:
  // cache first, then network (and keep a copy for offline use).
  if (!sameOrigin || url.pathname.endsWith('.tflite')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      const hit = await cache.match(req, { ignoreSearch: sameOrigin });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
      return res;
    })());
    return;
  }

  // App files and models.json: network first so an update is seen at once
  // (an old models.json naming removed model files caused v0.3.1's load error),
  // cached copy when offline.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) { cache.put(req, res.clone()); return res; }
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) || Response.error();
    }
  })());
});

// The page sends the LiteRT.js runtime files it used (its variant depends on
// the phone: iPhones get the "compat" build). On the very first visit the
// worker was not yet in control when they downloaded, so keep a copy now;
// otherwise the model would not load later without internet.
self.addEventListener('message', event => {
  const msg = event.data || {};
  if (msg.type !== 'cache-runtime' || !Array.isArray(msg.urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    for (const u of msg.urls) {
      try {
        if (!RUNTIME_HOSTS.includes(new URL(u).hostname) || await cache.match(u)) continue;
        const res = await fetch(u, { mode: 'cors', credentials: 'omit' });
        if (res.ok) await cache.put(u, res);
      } catch (e) { console.warn('Runtime cache failed', u, e); }
    }
  })());
});
