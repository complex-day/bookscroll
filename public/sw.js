const CACHE_NAME = 'bookscroll-shell-v2';

function getAppShellUrls() {
  const scope = self.registration.scope;
  return [
    new URL('./', scope).toString(),
    new URL('./index.html', scope).toString(),
    new URL('./manifest.webmanifest', scope).toString(),
    new URL('./icon.svg', scope).toString(),
  ];
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(getAppShellUrls())),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const indexUrl = new URL('./index.html', self.registration.scope).toString();

  // Navigation requests: network-first with offline cache fallback to scoped index.html.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(indexUrl, copy));
          return response;
        })
        .catch(() => caches.match(indexUrl)),
    );
    return;
  }

  // Static assets: cache-first, populating cache dynamically (including lazy EPUB/PDF chunks).
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
