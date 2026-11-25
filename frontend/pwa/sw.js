// Essential public shell is atomic; other assets from this build are cached only when used.
const BUILD_VERSION = '__BUILD_VERSION__';
const CACHE_NAME = `ilm-shell-${BUILD_VERSION}`;
const PRECACHE_URLS = __PRECACHE_URLS__;
const PUBLIC_PATHS = new Set(__PUBLIC_URLS__);

async function isPublicResponse(path, response) {
  if (!response.ok || response.redirected) return false;
  const type = response.headers.get('content-type') || '';
  if (path.endsWith('.html')) {
    return type.includes('text/html') && (await response.clone().text()).includes(`<meta name="ilm-build" content="${BUILD_VERSION}">`);
  }
  if (path.endsWith('.js')) return /(?:javascript|ecmascript)/.test(type);
  if (path.endsWith('.css')) return type.includes('text/css');
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const results = await Promise.allSettled(PRECACHE_URLS.map(async (path) => {
        const response = await fetch(path, { cache: 'reload', credentials: 'omit' });
        if (!await isPublicResponse(path, response)) {
          await response.body?.cancel();
          throw new Error('Incomplete application shell');
        }
        // Consume each body immediately, freeing HTTP connections for the remaining files.
        await cache.put(path, response);
      }));
      const failure = results.find((result) => result.status === 'rejected');
      if (failure) throw failure.reason;
    } catch (error) {
      // All writes must have settled before removing an incomplete build's cache.
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('ilm-shell-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Only this static entry document may satisfy a navigation, never an API/private URL.
  const isShell = request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html');
  const path = isShell ? '/index.html' : url.pathname;
  if (!isShell && (url.search || !PUBLIC_PATHS.has(path))) return;

  event.respondWith((async () => {
    let cache;
    try {
      cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(path);
      if (cached) return cached;
    } catch { /* Storage may be unavailable; use the online public file. */ }
    const response = await fetch(path, { credentials: 'omit' });
    if (cache && await isPublicResponse(path, response)) {
      // Storage failures must not turn a successful network response into an error.
      try { await cache.put(path, response.clone()); } catch { /* Storage quota/private mode. */ }
    }
    return response;
  })());
});
