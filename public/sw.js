/**
 * HB Pulse — Security-First Minimal Service Worker
 *
 * Strictly NEVER caches:
 * - Private news pages (/today, /news, /saved)
 * - Authenticated API endpoints (/api/*)
 * - HTML navigation documents
 * - User preferences or session cookies
 *
 * Only caches immutable brand/static assets so installability works cleanly
 * without risking private internal intelligence leaking offline on shared devices.
 */

const STATIC_CACHE = "hb-pulse-static-v1";
const STATIC_ASSETS = [
  "/brand/hb-logo-dark.svg",
  "/brand/hb-logo-white.svg",
  "/icons/hb-pulse-icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API routes, auth routes, or private document navigations
  if (
    url.pathname.startsWith("/api/") ||
    request.mode === "navigate" ||
    url.pathname.startsWith("/today") ||
    url.pathname.startsWith("/news") ||
    url.pathname.startsWith("/saved") ||
    url.pathname.startsWith("/sign-in") ||
    url.pathname.startsWith("/unauthorized")
  ) {
    return;
  }

  // Only allow static brand & icon assets through cache-first
  const isPublicStatic =
    url.pathname.startsWith("/brand/") || url.pathname.startsWith("/icons/");

  if (!isPublicStatic) return;

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
