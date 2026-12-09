// CAASUC 3 RCAF 2026 — Offline-First Service Worker
// - Cache-First for static venue map & logos (instant load in Closed Gym)
// - Network-First with Cache Fallback for public pages & /api/standings
// - Never caches /encode, /admin, or write APIs

const STATIC_CACHE = "caasuc3-static-v10";
const DATA_CACHE = "caasuc3-data-v10";

const PRECACHE_URLS = [
  "/",
  "/arcade",
  "/manifest.webmanifest",
  "/neust-venue-map.jpg",
  "/logos/rcaf-2026-logo.png",
  "/logos/clsu-cao-white.png",
  "/logos/clsu-cao-green.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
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
            .filter((k) => k !== STATIC_CACHE && k !== DATA_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept private staff/admin portals or streaming/presence endpoints
  if (
    url.pathname.startsWith("/encode") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/api/encode") ||
    url.pathname.startsWith("/api/admin") ||
    url.pathname.startsWith("/api/stream") ||
    url.pathname.startsWith("/api/presence")
  ) {
    return;
  }

  // Public standings API: Network-First, fallback to cached JSON when offline
  if (url.pathname === "/api/standings") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(DATA_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req)),
    );
    return;
  }

  // Static logos, 32-bit mascots & venue map: Cache-First with background refresh
  if (
    url.pathname.startsWith("/logos/") ||
    url.pathname.startsWith("/mascots/") ||
    url.pathname === "/neust-venue-map.jpg" ||
    url.pathname === "/icon.png"
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      }),
    );
    return;
  }

  // HTML navigations: Network-First with cached shell fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match("/"))),
    );
  }
});
