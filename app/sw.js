// Written by tools/build-sw.mjs. Do not edit by hand.
const VERSION = 'halal-5bf668c64e68';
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
  "js/alphabets.js",
  "js/bars.js",
  "js/check.js",
  "js/dom.js",
  "js/engine.js",
  "js/errors.js",
  "js/icons.js",
  "js/identity.js",
  "js/label-words.js",
  "js/label.js",
  "js/lines.js",
  "js/main.js",
  "js/misread.js",
  "js/photo.js",
  "js/products.js",
  "js/reader-worker.js",
  "js/reader.js",
  "js/scanner.js",
  "js/sources.js",
  "js/store.js",
  "js/ui.js",
  "js/words.js",
  "manifest.webmanifest",
  "vendor/onnx/ort-wasm-simd-threaded.mjs",
  "vendor/onnx/ort.wasm.min.mjs",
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
    .then((names) => Promise.all(names.filter((name) => name !== VERSION && !name.startsWith('halal-reader')).map((name) => caches.delete(name))))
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
