// Written by tools/build-sw.mjs. Do not edit by hand.
const VERSION = 'halal-63cac44c1a60';
const FILES = [
  "./",
  "css/app.css",
  "data/ingredients.json",
  "fonts/archivo-latin-ext.woff2",
  "fonts/archivo-latin.woff2",
  "icons/apple-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "js/ai.js",
  "js/bars.js",
  "js/check.js",
  "js/dom.js",
  "js/engine.js",
  "js/errors.js",
  "js/icons.js",
  "js/identity.js",
  "js/label-words.js",
  "js/main.js",
  "js/photo.js",
  "js/products.js",
  "js/scanner.js",
  "js/sources.js",
  "js/store.js",
  "js/ui.js",
  "js/words.js",
  "manifest.webmanifest",
  "vendor/zxing/reader/index.js",
  "vendor/zxing/share.js",
  "vendor/zxing/zxing_reader.wasm"
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name !== VERSION).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});

// The app's own files come from the phone. The food database and the AIs are
// other sites, so they always go to the network.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const kept = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return kept ?? fetch(request);
  })());
});
