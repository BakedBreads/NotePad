// Run `npm run sw` after any change in app/. It writes
// - app/js/app.js: all scripts in one small file, so a slow line has to wait only once
// - app/index.html: the first picture, there before any script is
// - app/sw.js, which keeps the whole app on the phone so it opens instantly and
//   works without a connection. The version comes from the file contents, so a
//   change of any file makes phones fetch the new set.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { firstBao } from './logo.mjs';

const app = new URL('../app/', import.meta.url);
// The photo reader is big and rarely changes, so js/reader-worker.js keeps it by itself.
const NOT_NEEDED = /^(sw\.js|index\.html|icons\/(screen-.*|icon-maskable.*)|reader\/.*|vendor\/onnx\/.*\.wasm|.*(LICENSE|NOTICE|OFL\.txt))$/;

// Only one language, and only some of these, are needed on a phone. They are kept once they have been used.
const LATER = /^(lang\/(?!en\.txt)|data\/names\/|data\/cn\/|data\/snack-guide\.json|fonts\/(?!(?:rubik|crisis)-latin\.woff2))/;

/** Every file of the app, with "./" for the page itself. */
export function allFiles() {
  const files = readdirSync(app, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.slice(app.pathname.length).replace(/^\/+/, ''));
  const packed = startScripts().filter((file) => !workerScripts().includes(file)); // they are inside js/app.js
  return ['./', ...files.filter((file) => !NOT_NEEDED.test(file) && !packed.includes(file)).sort()];
}
/** The files every phone needs, and those that are kept when they are used for the first time. */
export const appFiles = () => allFiles().filter((file) => !LATER.test(file));
export const laterFiles = () => allFiles().filter((file) => LATER.test(file));

/** `changed` stands in for edited files, for the tests. */
export function buildWorker(changed = {}) {
  const files = appFiles();
  const hash = createHash('sha256');
  for (const file of allFiles()) hash.update(file).update(changed[file] ?? readFileSync(new URL(file === './' ? 'index.html' : file, app)));
  return `// Written by tools/build-sw.mjs. Do not edit by hand.
const VERSION = 'halal-${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(files, null, 2)};
// Languages, Chinese barcodes and the like: kept once they have been used.
const LATER = new Set(${JSON.stringify(laterFiles(), null, 2)});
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

// The texts of the phone's language, so that a new version can start in it without a connection.
function speech() {
  for (const tag of self.navigator.languages ?? []) {
    const low = tag.toLowerCase();
    const code = /^zh-(?:hant|tw|hk|mo)/.test(low) ? 'zh-Hant' : low.split('-')[0];
    if (code === 'en') return [];
    if (LATER.has('lang/' + code + '.txt')) return ['lang/' + code + '.txt', 'data/names/' + code + '.json'];
  }
  return [];
}

async function keep() {
  const cache = await caches.open(VERSION);
  // What this phone used in the version before, it needs in this one too.
  const used = [];
  for (const name of await caches.keys()) if (/^halal-[0-9a-f]{12}$/.test(name) && name !== VERSION) for (const { url } of await (await caches.open(name)).keys()) if (LATER.has(nameOf(url))) used.push(nameOf(url));
  const waiting = [...new Set([...FILES, ...used, ...speech()])];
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
`;
}

/** These files and all they import, in the order they are found. */
function graph(...starts) {
  const found = [];
  const visit = (file) => {
    if (found.includes(file)) return;
    found.push(file);
    for (const [, next] of readFileSync(new URL(file, app), 'utf8').matchAll(/^import [^'"]*['"](\.[^'"]+)['"]/gm)) visit(new URL(next, new URL(file, 'http://app/')).pathname.slice(1));
  };
  starts.forEach(visit);
  return found;
}
/** Every script the page needs to start. */
export const startScripts = () => graph('js/main.js');
/** What runs in the background comes as files of its own. */
const workerScripts = () => graph('js/reader-worker.js', 'js/scan-worker.js');

/** The first line of js/app.js. It tells which sources are in it, so a test can see if it is out of date. */
export function packedFrom() {
  const hash = createHash('sha256');
  for (const file of startScripts()) hash.update(file).update(readFileSync(new URL(file, app)));
  return `// js/main.js and everything it imports, made by "npm run sw". Do not edit by hand. ${hash.digest('hex').slice(0, 16)}\n`;
}

async function pack() {
  const { build } = await import('esbuild').catch(() => { throw new Error('Run "npm install" once. esbuild makes one file of all scripts.'); });
  const { outputFiles: [{ text }] } = await build({ entryPoints: [fileURLToPath(new URL('js/main.js', app))], bundle: true, minify: true, format: 'esm', target: ['chrome94', 'safari15.4', 'firefox100'], charset: 'utf8', legalComments: 'none', write: false });
  return packedFrom() + text;
}

/** index.html with Bao as he is drawn now. */
export const buildPage = (page = readFileSync(new URL('index.html', app), 'utf8')) => page.replace(/<svg class="bao".*?<\/svg>/s, firstBao());

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = await pack();
  writeFileSync(new URL('js/app.js', app), all);
  writeFileSync(new URL('index.html', app), buildPage());
  writeFileSync(new URL('sw.js', app), buildWorker());
  console.log(`js/app.js has ${Math.round(all.length / 1000)} KB, sw.js keeps ${appFiles().length} files`);
}
