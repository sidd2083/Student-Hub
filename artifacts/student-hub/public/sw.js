const CACHE_NAME = "student-hub-v11";
const SHELL_ASSETS = [
  "/",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.svg",
];

// These are proxied to the backend — never intercept them in the SW
const BYPASS_PATHS = [
  "/sitemap.xml",
  "/sitemap-index.xml",
  "/robots.txt",
  "/api/",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isHashedAsset(url) {
  return (
    url.pathname.startsWith("/assets/") &&
    /\.[a-f0-9]{8,}\.(js|css|woff2?|png|jpg|svg|webp)$/.test(url.pathname)
  );
}

function shouldBypass(url) {
  if (request => request.method !== "GET") return false;
  return BYPASS_PATHS.some((p) => url.pathname.startsWith(p)) ||
    url.pathname.startsWith("/@") ||
    url.pathname.includes("__vite") ||
    url.pathname.includes("hot-update");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;
  if (BYPASS_PATHS.some((p) => url.pathname.startsWith(p))) return;
  if (url.pathname.startsWith("/@") || url.pathname.includes("__vite") || url.pathname.includes("hot-update")) return;

  // ── Hashed assets — cache-first forever (content hash guarantees freshness)
  if (isHashedAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            caches.open(CACHE_NAME).then((c) => c.put(request, res.clone()));
          }
          return res;
        });
      })
    );
    return;
  }

  // ── Navigation requests — network-first with cache fallback:
  //    Always fetch the fresh HTML from the server first so deploys are instant.
  //    Fall back to cached shell ONLY when completely offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put("/", clone));
          }
          return res;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // ── Static shell assets — cache-first
  if (
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.svg" ||
    url.pathname === "/icon-192.png" ||
    url.pathname === "/icon-512.png" ||
    url.pathname === "/opengraph.jpg"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) caches.open(CACHE_NAME).then((c) => c.put(request, res.clone()));
          return res;
        });
      })
    );
    return;
  }

  // ── Everything else — network-first with cache fallback
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          caches.open(CACHE_NAME).then((c) => c.put(request, res.clone()));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});
