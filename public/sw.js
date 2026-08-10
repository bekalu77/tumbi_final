const CACHE_NAME = 'tumbi-cache-v5';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  'https://pub-f4faac6ec4e94df08e2c56afbf983bf1.r2.dev/icon-192.png',
  'https://pub-f4faac6ec4e94df08e2c56afbf983bf1.r2.dev/icon-512.png',
  'https://pub-f4faac6ec4e94df08e2c56afbf983bf1.r2.dev/icon.png'
];

// Install: cache the app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

// Activate: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch: network-first with cache fallback for app shell, network-only for API
self.addEventListener('fetch', (event) => {
  const request = event.request;
  
  // Let API requests go to network always (no caching for dynamic data)
  if (request.url.includes('/api/') || request.method !== 'GET') {
    return;
  }

  // Only intercept same-origin requests.
  // Cross-origin requests (e.g. R2 image URLs) must go directly to the network
  // because the service worker's fetch() enforces CORS, and the R2 bucket
  // does not send Access-Control-Allow-Origin headers — causing images to fail.
  if (!request.url.startsWith(self.location.origin)) {
    return;
  }

  // Network-first for navigation and app shell
  event.respondWith(
    fetch(request)
      .then((response) => {
        // Cache successful same-origin responses
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => {
        // Fall back to cache when offline
        return caches.match(request).then((cached) => {
          // For navigation requests, serve the cached index.html
          if (request.mode === 'navigate' && !cached) {
            return caches.match('./index.html');
          }
          return cached;
        });
      })
  );
});
