// Written by tools/build-sw.mjs. Do not edit by hand.
const VERSION = 'halal-2dffc8c62370';
const FILES = [
  "./",
  "css/app.css",
  "data/flags.json",
  "data/ingredients.json",
  "data/places.json",
  "fonts/crisis-latin.woff2",
  "fonts/rubik-latin.woff2",
  "icons/apple-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "js/alphabets.js",
  "js/chat.js",
  "js/check.js",
  "js/dishes.js",
  "js/dom.js",
  "js/download.js",
  "js/engine.js",
  "js/errors.js",
  "js/gemini.js",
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
  "js/providers.js",
  "js/reader-worker.js",
  "js/reader.js",
  "js/scan-worker.js",
  "js/scanner.js",
  "js/screens/answer.js",
  "js/screens/chat.js",
  "js/screens/home.js",
  "js/screens/parts.js",
  "js/screens/places.js",
  "js/screens/settings.js",
  "js/screens/small.js",
  "js/snacks.js",
  "js/sources.js",
  "js/store.js",
  "js/support.js",
  "js/tips.js",
  "js/words.js",
  "js/world/bao.js",
  "js/world/city.js",
  "js/world/entrance.js",
  "js/world/jelly.js",
  "js/world/loop.js",
  "js/world/tea.js",
  "js/world/things.js",
  "lang/en.txt",
  "manifest.webmanifest",
  "vendor/onnx/ort-wasm-simd-threaded.mjs",
  "vendor/onnx/ort.wasm.min.mjs",
  "vendor/zxing/reader/index.js",
  "vendor/zxing/share.js",
  "vendor/zxing/zxing_reader.wasm"
];
// Languages, Chinese barcodes and the like: kept once they have been used.
const LATER = new Set([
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
  "data/names/ar.json",
  "data/names/bn.json",
  "data/names/de.json",
  "data/names/es.json",
  "data/names/fa.json",
  "data/names/fr.json",
  "data/names/hi.json",
  "data/names/id.json",
  "data/names/it.json",
  "data/names/ja.json",
  "data/names/ko.json",
  "data/names/ms.json",
  "data/names/nl.json",
  "data/names/pt.json",
  "data/names/ru.json",
  "data/names/th.json",
  "data/names/tr.json",
  "data/names/ur.json",
  "data/names/vi.json",
  "data/names/zh-Hant.json",
  "data/names/zh.json",
  "data/snack-guide.json",
  "fonts/crisis-cyrillic.woff2",
  "fonts/crisis-latin-ext.woff2",
  "fonts/rubik-arabic.woff2",
  "fonts/rubik-cyrillic.woff2",
  "fonts/rubik-latin-ext.woff2",
  "lang/ar.txt",
  "lang/bn.txt",
  "lang/de.txt",
  "lang/es.txt",
  "lang/fa.txt",
  "lang/fr.txt",
  "lang/hi.txt",
  "lang/id.txt",
  "lang/it.txt",
  "lang/ja.txt",
  "lang/ko.txt",
  "lang/ms.txt",
  "lang/nl.txt",
  "lang/pt.txt",
  "lang/ru.txt",
  "lang/th.txt",
  "lang/tr.txt",
  "lang/ur.txt",
  "lang/vi.txt",
  "lang/zh-Hant.txt",
  "lang/zh.txt"
]);
// With these the photo reader may use more of the phone's processor. Not every
// web host can send them, so files from the phone's store always get them.
const HEADERS = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };

// "no-cache" asks whether a file changed. The page has just fetched most of
// them, so on a slow line nothing is downloaded twice.
async function store(cache, file, reply) {
  const headers = new Headers(reply.headers);
  for (const [name, value] of Object.entries(HEADERS)) headers.set(name, value);
  headers.delete('Content-Encoding');
  await cache.put(file, new Response(await reply.blob(), { headers }));
}

const nameOf = (url) => new URL(url).pathname.slice(new URL('./', self.location).pathname.length);

async function keep() {
  const cache = await caches.open(VERSION);
  // What this phone used in the version before, it needs in this one too.
  const used = [];
  for (const name of await caches.keys()) if (/^halal-[0-9a-f]{12}$/.test(name) && name !== VERSION) for (const { url } of await (await caches.open(name)).keys()) if (LATER.has(nameOf(url))) used.push(nameOf(url));
  const waiting = [...new Set([...FILES, ...used])];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (waiting.length) {
      const file = waiting.shift();
      const reply = await fetch(new Request(file, { cache: 'no-cache' }));
      if (!reply.ok) throw new Error(file + ': ' + reply.status);
      await store(cache, file, reply);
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
    if (kept) return kept;
    const reply = await fetch(request);
    if (reply.ok && LATER.has(nameOf(request.url))) event.waitUntil(store(cache, nameOf(request.url), reply.clone()).catch(() => {})); // a full phone only means that it is fetched again
    return reply;
  })());
});
