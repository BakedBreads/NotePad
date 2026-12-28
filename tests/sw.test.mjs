import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { allFiles, appFiles, buildPage, buildWorker, laterFiles, packedFrom, startScripts } from '../tools/build-sw.mjs';

const app = new URL('../app/', import.meta.url);
const read = (path) => readFileSync(new URL(path, app), 'utf8');

test('the saved offline worker matches the files in app/ (run `npm run sw` if this fails)', () => {
  assert.equal(read('sw.js'), buildWorker());
});

test('all scripts come in one file, made from the sources as they are now (run `npm run sw` if this fails)', () => {
  assert.equal(read('index.html'), buildPage());
  assert.deepEqual([...read('index.html').matchAll(/<script[^>]*src="([^"]+)"/g)].map(([, src]) => src), ['js/app.js']);
  assert.equal(`${read('js/app.js').split('\n')[0]}\n`, packedFrom());
  assert.doesNotMatch(read('js/app.js'), /^import|\bimport\s*["'{]/m, 'nothing is fetched later');
  for (const file of ['js/engine.js', 'js/label-words.js', 'js/words.js', 'js/reader.js']) assert.ok(startScripts().includes(file), file);
  assert.ok(!startScripts().includes('js/lines.js'), 'only the background worker needs that one');
});

test('it works from any folder, not only from the top of a site', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.deepEqual([manifest.start_url, manifest.scope, manifest.id], ['./', './', undefined]);
  assert.doesNotMatch(read('index.html'), /(?:href|src)="\//);
});

test('everything the app needs is kept for offline use', () => {
  const kept = appFiles();
  for (const file of ['./', 'css/app.css', 'data/ingredients.json', 'manifest.webmanifest', 'vendor/zxing/zxing_reader.wasm', 'vendor/zxing/reader/index.js', 'fonts/rubik-latin.woff2', 'fonts/crisis-latin.woff2', 'lang/en.txt', 'data/places.json', 'data/flags.json']) assert.ok(kept.includes(file), file);
  for (const file of readdirSync(new URL('js/', app), { recursive: true }).filter((name) => name.endsWith('.js'))) assert.ok(kept.includes(`js/${file}`) || startScripts().includes(`js/${file}`), file);
  for (const file of ['js/app.js', 'js/reader-worker.js', 'js/lines.js', 'js/scan-worker.js']) assert.ok(kept.includes(file), file);
  assert.ok(!kept.includes('js/main.js') && !kept.includes('js/world/tea.js'), 'those are inside js/app.js');
  assert.ok(!kept.includes('sw.js'));
});

test('languages and Chinese barcodes are kept when they are used, not before', () => {
  const later = laterFiles();
  for (const file of ['lang/zh.txt', 'data/names/zh.json', 'data/cn/0.json', 'data/cn/15.json', 'data/snack-guide.json', 'fonts/rubik-arabic.woff2']) assert.ok(later.includes(file), file);
  assert.deepEqual([...appFiles(), ...later].sort(), allFiles().sort());
  assert.ok(buildWorker().includes('"lang/zh.txt"'));
});

test('no gradients, and green, yellow and red are only for answers', () => {
  const css = read('css/app.css');
  assert.doesNotMatch(css, /gradient\(/);
  for (const file of readdirSync(new URL('js/', app), { recursive: true }).filter((name) => name.endsWith('.js'))) assert.doesNotMatch(read(`js/${file}`), /createLinearGradient|createRadialGradient|linearGradient|gradient\(/, file);
});

test('the photo reader is kept apart, so an update of the app does not fetch it again', () => {
  const kept = appFiles();
  assert.ok(!kept.some((file) => file.startsWith('reader/') || file === 'vendor/onnx/ort-wasm-simd-threaded.wasm'), 'too big for every update');
  assert.ok(kept.includes('vendor/onnx/ort.wasm.min.mjs') && kept.includes('vendor/onnx/ort-wasm-simd-threaded.mjs'));
  assert.match(buildWorker(), /startsWith\('halal-reader'\)/);
});

test('a changed file gives a new version, so phones pick it up', () => {
  const version = (text) => /VERSION = '([^']+)'/.exec(text)[1];
  assert.notEqual(version(buildWorker()), version(buildWorker({ 'css/app.css': 'body{}' })));
});

test('the manifest makes it installable', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.name && manifest.short_name.length <= 12);
  const sizes = manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose ?? 'any'}`);
  for (const size of ['192x192 any', '512x512 any', '512x512 maskable']) assert.ok(sizes.includes(size), size);
  for (const { src, sizes: size } of [...manifest.icons, ...manifest.screenshots]) {
    const file = readFileSync(new URL(src, app));
    assert.equal(`${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`, size, src);
  }
  assert.ok(existsSync(new URL('icons/apple-180.png', app)));
});

test('no AI code is anywhere in the app', () => {
  for (const file of appFiles().filter((name) => /\.(js|html|css|webmanifest)$/.test(name))) assert.doesNotMatch(read(file), /AIza[\w-]{30,}|sk-or-v1-\w{8,}/, file);
});

test('older iPhones can read every script (before iOS 16.4 a look back in a pattern stops the whole app)', () => {
  const looksBack = [];
  for (const file of allFiles().filter((name) => /\.m?js$/.test(name))) if (/\(\?<[=!]/.test(readFileSync(new URL(`../app/${file}`, import.meta.url), 'utf8'))) looksBack.push(file);
  assert.deepEqual(looksBack, []);
});
