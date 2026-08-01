const CACHE_PREFIX = "pdf-mask-app-";
const CACHE_NAME = `${CACHE_PREFIX}v34`;

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./style.css?v=34",
  "./app.js?v=34",
  "./manifest.json",
  "./pdf.mjs",
  "./pdf.worker.mjs",
  "./src/app-core.js",
  "./src/backup.js",
  "./src/db.js",
  "./src/utils.js"
];

const PRECACHE_PATHS = new Set(
  PRECACHE_URLS.map((assetUrl) => new URL(assetUrl, self.location.href).pathname)
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;

  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // このアプリと同じオリジンの通信だけを扱う。
  if (url.origin !== self.location.origin) return;

  // HTMLナビゲーションは network-first
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put("./index.html", copy);
          });
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // 事前キャッシュした静的ファイルは cache-first。
  if (PRECACHE_PATHS.has(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;

        return fetch(req).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(req, copy);
          });
          return response;
        });
      })
    );
    return;
  }

  // その他は network-first fallback
  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});
