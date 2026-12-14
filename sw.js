/* Weaves service worker — hanya cache app shell, cover, dan lirik.
   File audio (assets/audio) TIDAK di-cache agar penyimpanan tidak penuh dan streaming (Range) tetap normal. */
const CACHE = "weaves-shell-v1";
const SHELL = [
  "./",
  "index.html",
  "styles.css?v=5",
  "app.js?v=5",
  "manifest.webmanifest",
  "logo.svg",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-192.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png",
  "favicon-32.png",
  "favicon.ico"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // font & CDN luar dilewati
  if (url.pathname.includes("/assets/audio/")) return;      // audio langsung ke jaringan
  if (req.headers.has("range")) return;

  // Halaman: jaringan dulu, cache saat offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put("index.html", copy));
          return res;
        })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  // Aset lokal (css, js, cover, lirik, ikon): cache dulu, perbarui di belakang
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
