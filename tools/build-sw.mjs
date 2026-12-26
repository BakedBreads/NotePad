// Writes app/sw.js, which keeps the whole app on the phone so it opens
// instantly and works without a connection. Run `npm run sw` after any change
// in app/. The version comes from the file contents, so a change of any file
// makes phones fetch the new set.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const app = new URL('../app/', import.meta.url);
// The photo reader is big and rarely changes, so js/reader-worker.js keeps it by itself.
const NOT_NEEDED = /^(sw\.js|index\.html|icons\/(screen-.*|icon-maskable.*)|reader\/.*|vendor\/onnx\/.*\.wasm|.*(LICENSE|NOTICE|OFL\.txt))$/;

/** Every file the app needs, with "./" for the page itself. */
export function appFiles() {
  const files = readdirSync(app, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.slice(app.pathname.length).replace(/^\/+/, ''));
  return ['./', ...files.filter((file) => !NOT_NEEDED.test(file)).sort()];
}

/** `changed` stands in for edited files, for the tests. */
export function buildWorker(changed = {}) {
  const files = appFiles();
  const hash = createHash('sha256');
  for (const file of files) hash.update(file).update(changed[file] ?? readFileSync(new URL(file === './' ? 'index.html' : file, app)));
  return `// Written by tools/build-sw.mjs. Do not edit by hand.
const VERSION = 'halal-${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(files, null, 2)};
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
`;
}

/** Every script the page needs to start, in the order they are found. */
export function startScripts() {
  const found = [];
  const visit = (file) => {
    if (found.includes(file)) return;
    found.push(file);
    for (const [, next] of readFileSync(new URL(file, app), 'utf8').matchAll(/^import [^'"]*['"](\.[^'"]+)['"]/gm)) visit(new URL(next, new URL(file, 'http://app/')).pathname.slice(1));
  };
  visit('js/main.js');
  return found;
}

/** index.html with a line for each of those, so a slow line has to wait only once. */
export function buildPage(page = readFileSync(new URL('index.html', app), 'utf8')) {
  const lines = startScripts().slice(1).map((file) => `  <link rel="modulepreload" href="${file}">\n`).join('');
  return page.replace(/(?: *<link rel="modulepreload"[^>]*>\n)*(?= *<script type="module")/, lines);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL('index.html', app), buildPage());
  writeFileSync(new URL('sw.js', app), buildWorker());
  console.log(`sw.js keeps ${appFiles().length} files`);
}
