const CACHE_NAME = 'obywatel-cache-v23';
const APP_SHELL = ["", "index.html", "manifest.json", "icon.png"];

// Podczas instalacji Service Workera zapisujemy podstawowe pliki do pami�ci podr�cznej
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(
        APP_SHELL.map(
          (path) =>
            new Request(new URL(path, self.registration.scope), {
              cache: "reload",
            })
        )
      )
    )
  );
});

// Aktywacja i czyszczenie starych cache
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (
            cacheName.startsWith("obywatel-cache-") &&
            cacheName !== CACHE_NAME
          ) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Aktualizacje czekają na zgodę użytkownika.
self.addEventListener("message", (event) => {
  if (!event.data || !event.data.type) return;

  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (event.data.type === "REFRESH_CONTENT") {
    event.waitUntil(
      (async () => {
        await caches.delete(CACHE_NAME);
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(
          APP_SHELL.map(
            (path) =>
              new Request(new URL(path, self.registration.scope), {
                cache: "reload",
              })
          )
        );
        if (event.ports[0]) {
          event.ports[0].postMessage({ type: "CONTENT_REFRESHED" });
        }
      })().catch((error) => {
        console.error("[SW] Could not refresh the app shell:", error);
        if (event.ports[0]) {
          event.ports[0].postMessage({ type: "CONTENT_REFRESH_FAILED" });
        }
      })
    );
  }
});

// Wymagany Fetch Handler - to on "odblokowuje" opcj� instalacji w przegl�darce
self.addEventListener('fetch', (event) => {
  if (
    event.request.method !== "GET" ||
    new URL(event.request.url).origin !== self.location.origin
  ) {
    return;
  }

  event.respondWith(
    fetch(new Request(event.request, { cache: "no-cache" })).catch(async () => {
      const cachedResponse = await caches.match(event.request);
      return cachedResponse || Response.error();
    })
  );
});