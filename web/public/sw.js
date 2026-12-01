// QueueLess Offline Resilient Service Worker
const CACHE_NAME = 'queueless-offline-v2';
const OFFLINE_FALLBACK_URL = '/offline.html';

const PRECACHE_ASSETS = [
  OFFLINE_FALLBACK_URL,
  '/favicon.ico',
  '/favicon.png',
];

// Install: Pre-cache offline fallback page and critical brand assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate: Clean up any stale legacy caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Intercept same-origin navigation and static asset requests
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  const requestUrl = new URL(event.request.url);
  // Do not intercept cross-origin requests (e.g., Google Fonts, Cashfree SDK, external APIs)
  if (requestUrl.origin !== self.location.origin || requestUrl.pathname.startsWith('/api/')) {
    return;
  }

  // 1. Navigation requests (User reloading or navigating pages)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => {
        // Device is offline or server unreachable - serve the branded offline page
        const cache = await caches.open(CACHE_NAME);
        const cachedFallback = await cache.match(OFFLINE_FALLBACK_URL);
        return cachedFallback || Response.error();
      })
    );
    return;
  }

  // 2. Static asset requests: Network first with cache fallback
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) {
          return cachedResponse;
        }
        // If image request fails while offline, fallback gracefully
        if (event.request.destination === 'image') {
          return caches.match('/favicon.png');
        }
        return Response.error();
      })
  );
});
