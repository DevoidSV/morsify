/**
 * Amber Key — Offline-first PWA Service Worker
 * Network-first for HTML/CSS/JS so updates go live immediately;
 * cache-first for static mnemonic illustrations and icons.
 */
const CACHE_NAME = "amberkey-cache-v1";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./morse-data.js",
  "./mnemonics.js",
  "./audio-engine.js",
  "./app.js",
  "./manifest.json",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/mnemonics/Archery.png",
  "./assets/mnemonics/Banjo.png",
  "./assets/mnemonics/Candy.png",
  "./assets/mnemonics/Dog.png",
  "./assets/mnemonics/Eye.png",
  "./assets/mnemonics/Firetruck.png",
  "./assets/mnemonics/Giraffe.png",
  "./assets/mnemonics/Hippo.png",
  "./assets/mnemonics/Insect.png",
  "./assets/mnemonics/Jet.png",
  "./assets/mnemonics/Kite.png",
  "./assets/mnemonics/Laboratory.png",
  "./assets/mnemonics/Mustache.png",
  "./assets/mnemonics/Net.png",
  "./assets/mnemonics/Orchestra.png",
  "./assets/mnemonics/Paddle.png",
  "./assets/mnemonics/Quarterback.png",
  "./assets/mnemonics/Robot.png",
  "./assets/mnemonics/Submarine.png",
  "./assets/mnemonics/Tape.png",
  "./assets/mnemonics/Unicorn.png",
  "./assets/mnemonics/Vacuum.png",
  "./assets/mnemonics/Wand.png",
  "./assets/mnemonics/X-ray.png",
  "./assets/mnemonics/Yard.png",
  "./assets/mnemonics/Zebra.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isImage = url.pathname.endsWith(".png") || url.pathname.endsWith(".svg");

  if (isImage) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first for HTML/CSS/JS with offline fallback
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((c) => c || caches.match("./index.html")))
  );
});
