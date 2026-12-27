// Written by tools/build-sw.mjs. Do not edit by hand.
const VERSION = 'halal-c219b83483f5';
const FILES = [
  "./",
  "css/app.css",
  "data/cn/0.json",
  "data/cn/1.json",
  "data/cn/10.json",
  "data/cn/11.json",
  "data/cn/12.json",
  "data/cn/13.json",
  "data/cn/14.json",
  "data/cn/15.json",
  "data/cn/2.json",
  "data/cn/3.json",
  "data/cn/4.json",
  "data/cn/5.json",
  "data/cn/6.json",
  "data/cn/7.json",
  "data/cn/8.json",
  "data/cn/9.json",
  "data/flags.json",
  "data/ingredients.json",
  "data/names/id.json",
  "data/names/zh.json",
  "data/places.json",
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
  "js/download.js",
  "js/engine.js",
  "js/errors.js",
  "js/i18n.js",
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
  "js/snacks.js",
  "js/sources.js",
  "js/store.js",
  "js/ui.js",
  "js/words.js",
  "lang/en.txt",
  "lang/id.txt",
  "lang/zh.txt",
  "manifest.webmanifest",
  "vendor/onnx/ort-wasm-simd-threaded.mjs",
  "vendor/onnx/ort.wasm.min.mjs",
  "vendor/zxing/reader/index.js",
  "vendor/zxing/share.js",
  "vendor/zxing/zxing_reader.wasm"
];
// With these the photo reader may use more of the phone's processor. Not every
// web host can send them, so files from the phone's store always get them.
const HEADERS = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };

// "no-cache" asks whether a file changed. The page has just fetched most of
// them, so on a slow line nothing is downloaded twice.
async function keep() {
  const cache = await caches.open(VERSION);
  const waiting = [...FILES];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (waiting.length) {
      const file = waiting.shift();
      const reply = await fetch(new Request(file, { cache: 'no-cache' }));
      if (!reply.ok) throw new Error(file + ': ' + reply.status);
      const headers = new Headers(reply.headers);
      for (const [name, value] of Object.entries(HEADERS)) headers.set(name, value);
      headers.delete('Content-Encoding');
      await cache.put(file, new Response(await reply.blob(), { headers }));
    }
  }));
}

self.addEventListener('install', (event) => { event.waitUntil(keep().then(() => self.skipWaiting())); });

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
