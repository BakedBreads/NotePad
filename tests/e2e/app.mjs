// Runs the real app in a phone-sized browser with a fake camera and fake
// replies from the food database and the AIs.
//   npm run test:app                 all tests
//   npm run test:app -- --shots dir  also save a picture of every screen
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../', import.meta.url).pathname;
const fixture = (name) => join(root, 'tests/e2e/fixtures', name);
const saved = (name) => readFileSync(join(root, 'tests/fixtures', name), 'utf8');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
if (shots) mkdirSync(shots, { recursive: true });

// --- a server that sends the same headers as the live site --------------------------

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
const headers = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')).headers[0].headers;
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** `hits` collects what was asked for. With `slow`, big files take about that many ms. */
const serve = async ({ hits = [], slow = 0 } = {}) => {
  const server = createServer(async (request, reply) => {
    const path = new URL(request.url, 'http://x').pathname;
    const file = join(root, 'app', path === '/' ? 'index.html' : path);
    if (!existsSync(file) || statSync(file).isDirectory()) { reply.writeHead(404).end(); return; }
    for (const { key, value } of headers) reply.setHeader(key, value);
    reply.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
    hits.push(path);
    const bytes = readFileSync(file);
    if (slow && /\/reader\/|\/onnx\/.*wasm$/.test(path)) {
      for (let i = 0; i < 10; i += 1) { reply.write(bytes.subarray(Math.floor(bytes.length * i / 10), Math.floor(bytes.length * (i + 1) / 10))); await pause(slow / 10); }
      reply.end();
    } else reply.end(bytes);
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  return { address: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
};
const server = await serve();

// --- fake replies ----------------------------------------------------------------------

const gemini = (answer) => ({ status: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] }, finishReason: 'STOP' }] }) });
const glm = (...opinions) => ({ status: 200, body: JSON.stringify({ model: 'z-ai/glm-5.3:free', choices: [{ message: { content: JSON.stringify({ results: opinions.map((opinion, i) => ({ number: i + 1, english: 'x', opinion, why: 'It is made from plants' })) }) } }] }) });
const item = (original, english, opinion = 'halal', why = 'Made from plants') => ({ original, english, opinion, why });
const label = (ingredients, extra = {}) => ({ found: 'ingredients', complete: true, language: 'ko', product: 'Spicy rice snack', ingredients, warnings: [], halal_logo: '', vegan_logo: false, ...extra });
const KOREAN = [item('설탕', 'sugar'), item('소맥분', 'wheat flour'), item('젤라틴', 'gelatine', 'doubtful'), item('구연산', 'citric acid'), item('지크사민', 'zyxamine', 'halal', 'A plant fibre')];
const product = (fields) => ({ status: 200, body: JSON.stringify({ status: 1, product: { code: '4001686301265', product_name: 'Test snack', lang: 'en', labels_tags: [], last_modified_t: 1790000000, ...fields } }) });

// --- running a test ------------------------------------------------------------------------

const browsers = {};
function browserWith(video) {
  browsers[video] ??= chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${fixture(video)}`] });
  return browsers[video];
}

const queue = [];
const results = new Map();
const test = (name, setup, run) => { if (!only || name.includes(only)) queue.push(() => runTest(name, setup, run)); };
async function runTest(name, { video = 'blank.mjpeg', keys, size = { width: 390, height: 844 }, camera = true, food, google, router, reduced = true, offline = false, locale = 'en-GB', zone = 'Europe/London', before, early, site = server.address }, run) {
  const browser = await browserWith(video);
  const context = await browser.newContext({ locale, timezoneId: zone, viewport: size, isMobile: true, hasTouch: true, deviceScaleFactor: shots ? 2 : 1, serviceWorkers: offline ? 'allow' : 'block', reducedMotion: reduced ? 'reduce' : 'no-preference', permissions: camera ? ['camera'] : [] });
  const page = await context.newPage();
  const problems = [];
  const asked = { food: [], google: [], router: [] };
  page.on('console', (message) => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) problems.push(message.text()); });
  page.on('pageerror', (error) => problems.push(String(error)));
  const answer = (kind, reply) => async (route) => {
    asked[kind].push(route.request().postDataJSON() ?? route.request().url());
    const next = typeof reply === 'function' ? await reply(asked[kind].length) : reply;
    if (!next) await route.abort('internetdisconnected');
    else await route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, ...next });
  };
  await page.route('https://world.openfoodfacts.org/**', answer('food', food));
  await page.route('https://generativelanguage.googleapis.com/**', answer('google', google));
  await page.route('https://openrouter.ai/**', answer('router', router));
  await page.route('https://images.openfoodfacts.org/**', (route) => route.fulfill({ path: fixture('label.jpg'), contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' } }));
  if (!camera) await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  if (keys) await page.addInitScript((have) => localStorage.setItem('halal.settings', JSON.stringify({ keys: have })), keys);
  const shot = async (label2) => { if (shots) { await page.waitForTimeout(700); await page.screenshot({ path: join(shots, `${label2}.png`) }); } };
  await before?.(page);
  try {
    if (early) { await page.goto(site, { waitUntil: 'commit' }); await early(page); } else await page.goto(site);
    await run({ page, asked, shot });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(wide <= 0, `the page is ${wide}px too wide`);
    assert.deepEqual(problems, [], 'errors in the browser');
    results.set(name, [true]);
  } catch (error) {
    results.set(name, [false, error.message.split('\n').slice(0, 6).join('\n      ')]);
    if (shots) await page.screenshot({ path: join(shots, `FAILED ${name.slice(0, 40)}.png`) }).catch(() => {});
  } finally {
    await context.close();
  }
}

const [TYPE, GALLERY, BOTH] = ['Type the ingredients or a barcode number', 'Choose a photo from the gallery', { google: 'g-code', openrouter: 'o-code' }];
const button = (page, name) => page.getByRole('button', { name });
/** Taps something that moves, like a finger does. */
const tap = async (page, locator) => { await locator.waitFor(); const box = await locator.boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); };
// A product whose list was read from a photo and holds nothing doubtful.
const MACHINE = Object.entries(Object.assign({}, ...Array.from({ length: 16 }, (_, i) => JSON.parse(readFileSync(join(root, `app/data/cn/${i}.json`), 'utf8'))))).find(([, [, lang, text, more]]) => more.r === 2 && lang === 'zh' && /^(?:[小麦粉白砂糖水食用盐花生芝麻大米]+[、，]?\s*)+[。.]?$/.test(text))?.[0];
const answerOf = (page) => page.getByRole('heading', { level: 1 });
const takePhoto = (page, name = 'Photo of the ingredients') => button(page, name).click().then(() => page.locator('input[type=file][capture]').setInputFiles(fixture('label.jpg')));
const shown = (locator, timeout = 9000) => locator.waitFor({ state: 'visible', timeout });

/** Prints a food label and takes a picture of it, for the real photo reader. */
async function photoOf(text, { width = 900, height = 520, size = 34, turn = 0, crop } = {}) {
  const browser = await browserWith('blank.mjpeg');
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<body style="margin:0;background:#b9b2a3"><div style="margin:40px;padding:30px;background:#fbfaf5;color:#222;font:${size}px/1.4 'DejaVu Sans',sans-serif;transform:rotate(${turn}deg)"></div>`);
  await page.locator('div').evaluate((node, words) => { node.textContent = words; }, text);
  const buffer = await page.screenshot({ type: 'jpeg', quality: 88, ...(crop ? { clip: { x: 0, y: 0, width, height: crop } } : {}) });
  await page.close();
  return { name: 'label.jpg', mimeType: 'image/jpeg', buffer };
}
const givePhoto = (page, photo, name = 'Photo of the ingredients') => button(page, name).click().then(() => page.locator('input[type=file][capture]').setInputFiles(photo));
const READING = 40000; // the real reader takes a few seconds, more when all tests run at once

// --- the tests -----------------------------------------------------------------------------------

test('the camera reads a barcode and the answer fills the screen', { video: 'barcode.mjpeg', food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page, asked, shot }) => {
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
  assert.match(asked.food[0], /4001686301265/);
  await shown(page.getByText(/Gelatine/).first());
  await shown(page.getByText('As printed on the pack'));
  await shown(page.getByText(/^Sciroppo di glucosio/));
  await shown(page.locator('.thumb'));
  await shown(page.getByText(/anyone can edit/));
  for (const name of ['Use a photo', 'Scan another']) assert.ok((await button(page, name).boundingBox()).height < 64, `"${name}" fits on one line`);
  await shot('result-doubtful');
  await page.mouse.wheel(0, 700);
  await shot('result-doubtful-list');
});

test('halal pepperoni can be settled by the logo on the pack', { video: 'barcode.mjpeg', food: product({ product_name: 'Pepperoni pizza', ingredients_text: 'Wheat flour, tomatoes, pepperoni, salt' }) }, async ({ page }) => {
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
  await button(page, 'Halal logo').click();
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }));
});

test('a beer is haram although its ingredients are harmless', { video: 'barcode.mjpeg', food: product({ product_name: 'Pale Ale', ingredients_text: 'Water, malted barley, hops, yeast', categories_tags: ['en:beverages', 'en:alcoholic-beverages', 'en:beers'], nutriments: { alcohol: 5 } }) }, async ({ page, shot }) => {
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
  await shown(page.getByText('This is an alcoholic drink (5%).').first());
  await shot('result-beer');
});

test('a photo of a can without any ingredient list still shows it is alcohol', { keys: BOTH, google: gemini(label([], { found: 'no_ingredients', product: 'Golden', alcoholic_drink: true, alcohol_percent: 4.8 })) }, async ({ page }) => {
  await takePhoto(page);
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
  await shown(page.getByText('This is an alcoholic drink (4.8%).').first());
});

test('it says truthfully what leaves the phone', {}, async ({ page }) => {
  await button(page, 'Settings').click();
  await button(page, 'About and privacy').click();
  await shown(page.getByText(/Photos are read on this phone and are not sent anywhere, unless you add a Google key/));
  await shown(page.getByText(/Barcodes go to Open Food Facts/));
  await shown(page.getByText(/your questions and rare ingredients go to it/));
});

test('the waiting camera screen offers a photo and typing', {}, async ({ page, shot }) => {
  await shown(page.getByText('Point me at a barcode'));
  await shown(button(page, 'Photo of the ingredients'));
  await shown(button(page, GALLERY));
  await shown(button(page, TYPE));
  await shot('scan');
});

test('a barcode nobody knows leads to the photo', { video: 'barcode.mjpeg', food: { status: 404, body: saved('off-unknown.json') } }, async ({ page, shot }) => {
  await shown(answerOf(page).filter({ hasText: 'Not in the database' }));
  await shown(button(page, 'Photo of the ingredients'));
  await shot('not-found');
});

/** A phone with its own barcode reader. `detect` is what that reader does with a picture. */
const ownReader = (detect) => (page) => page.addInitScript(`globalThis.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code']; } async detect(picture) { ${detect} } };`);
const fetchesOf = (page, part) => { const found = []; page.on('request', (request) => { if (request.url().includes(part)) found.push(request.url()); }); return found; };

let scannerFiles;
test('a phone with its own barcode reader downloads no other', { before: async (page) => { scannerFiles = fetchesOf(page, '/zxing/'); await ownReader(`return picture.width > 100 ? [{ rawValue: '4001686301265', format: 'ean_13' }] : [];`)(page); }, food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page, asked }) => {
  await shown(answerOf(page).filter({ hasText: /^(?:Halal|Doubtful|Haram)$/ }));
  assert.match(asked.food[0], /4001686301265/);
  assert.deepEqual(scannerFiles, []);
});

test('a phone whose own barcode reader does not work gets the other one', { video: 'barcode.mjpeg', before: ownReader(`throw new DOMException('Barcode detection service unavailable.', 'NotSupportedError');`), food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page, asked }) => {
  await shown(answerOf(page).filter({ hasText: /^(?:Halal|Doubtful|Haram)$/ }));
  assert.match(asked.food[0], /4001686301265/);
});

test('a phone whose own barcode reader stops working goes on with the other one', { video: 'barcode.mjpeg', before: ownReader(`if (picture.width > 100) throw new DOMException('gone', 'InvalidStateError'); return [];`), food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page, asked }) => {
  await shown(answerOf(page).filter({ hasText: /^(?:Halal|Doubtful|Haram)$/ }), 12000);
  assert.match(asked.food[0], /4001686301265/);
});

let listBroken = true;
test('an ingredient list that did not arrive is fetched again, and says so', { before: (page) => page.route('**/data/ingredients.json', (route) => (listBroken ? route.abort('connectionreset') : route.continue())) }, async ({ page }) => {
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill('sugar, lard');
  await button(page, 'Check').click();
  await shown(page.getByText('Getting the ingredient list'));
  listBroken = false;
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), 15000);
});

test('something is on the screen before the app has arrived', { before: (page) => page.route('**/js/*.js', async (route) => { await new Promise((resolve) => { setTimeout(resolve, 1500); }); await route.continue(); }), early: async (page) => { await shown(page.getByText('Getting the app ready')); } }, async ({ page }) => {
  await shown(page.getByText('Point me at a barcode'));
  assert.equal(await page.getByText('Getting the app ready').count(), 0);
});

const hits = [];
const slowServer = await serve({ hits, slow: 1200 });
test('a photo taken while the reader is still arriving does not fetch it twice', { offline: true, site: slowServer.address }, async ({ page }) => {
  const big = () => hits.filter((path) => /\.onnx$|\/onnx\/.*wasm$/.test(path));
  for (let i = 0; i < 150 && !big().length; i += 1) await pause(100);
  assert.ok(big().length > 0, 'it is fetched ahead');
  await givePhoto(page, await photoOf('Ingredients: sugar, wheat flour, lard, salt.'));
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
  assert.deepEqual(big().sort(), [...new Set(big())].sort());
});

for (const [what, file] of [['program', '/zxing/reader/index.js'], ['engine', 'zxing_reader.wasm']]) {
  let broken = true;
  test(`a scanner whose ${what} did not arrive says so and tries again by itself`, { video: 'barcode.mjpeg', before: (page) => page.route((url) => url.href.includes(file), (route) => (broken ? route.abort('connectionreset') : route.continue())), food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page }) => {
    await shown(page.getByText('The scanner is not here yet. Trying again.'));
    broken = false;
    await shown(answerOf(page).filter({ hasText: /^(?:Halal|Doubtful|Haram)$/ }), 15000);
  });
}

test('a Chinese barcode leads straight to a photo of 配料', { food: { status: 404, body: saved('off-unknown.json') } }, async ({ page, asked, shot }) => {
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill('6 900000 000069');
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: 'New to me!' }));
  assert.match(asked.food[0], /6900000000069/);
  await shown(button(page, 'Photo of 配料'));
  await shot('chinese-barcode');
});

test('a scanner that finds nothing says what to do', {}, async ({ page }) => {
  await shown(page.getByText('Point me at a barcode'));
  await shown(page.getByText(/a hand away/), 12000);
});

test('a phone in China reads a Chinese label with one model', { zone: 'Asia/Shanghai' }, async ({ page, shot }) => {
  const fetched = []; page.on('request', (request) => { if (/\.onnx$/.test(request.url())) fetched.push(request.url().split('/').at(-1)); });
  await givePhoto(page, await photoOf('清真 配料：小麦粉、食用植物油、白砂糖、猪油、食用盐、食品添加剂（碳酸氢钠）。生产日期：见包装', { width: 1000 }));
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
  await shown(page.getByText('Comes from pigs.').first());
  assert.deepEqual([...new Set(fetched)].sort(), ['cjk.onnx', 'lines.onnx']);
  await shot('china-photo');
});

test('a known product without ingredients leads to the photo', { video: 'barcode.mjpeg', food: { status: 200, body: saved('off-4902777323176.json') } }, async ({ page }) => {
  await shown(page.getByText(/not what is in it/));
  await shown(button(page, 'Photo of the ingredients'));
});

test('pork is haram, whatever the logo says', { video: 'barcode.mjpeg', food: product({ product_name: 'Bacon crisps', ingredients_text: 'Potatoes, sunflower oil, lard, salt', ingredients_text_en: 'Potatoes, sunflower oil, lard, salt', labels_tags: ['en:halal'] }) }, async ({ page, shot }) => {
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
  await shown(page.getByText(/Comes from pigs/).first());
  assert.equal(await button(page, /halal logo/i).count(), 0, 'no way to talk a haram result away');
  await shot('result-haram');
});

test('the same product is not scanned again while it is still in view', { video: 'barcode.mjpeg', food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page, asked }) => {
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
  await button(page, 'Scan another').click();
  await shown(page.getByText('Point me at a barcode'));
  await page.waitForTimeout(3000);
  await shown(page.getByText('Point me at a barcode'));
  assert.equal(asked.food.length, 1);
});

test('plain food is halal and is remembered in history', { video: 'barcode.mjpeg', food: product({ product_name: 'Potato crisps', ingredients_text: 'Potatoes, sunflower oil, salt', ingredients_text_en: 'Potatoes, sunflower oil, salt' }) }, async ({ page, shot }) => {
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }));
  await shown(page.getByText(/not a halal certificate/i));
  await shot('result-halal');
  await button(page, 'Close').click();
  await button(page, 'History').click();
  await shown(page.getByText('Potato crisps'));
  await shot('history');
  await page.getByText('Potato crisps').click();
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }));
});

test('a photo is read, translated and checked by both AIs', { keys: BOTH, google: gemini(label(KOREAN)), router: glm('halal') }, async ({ page, asked, shot }) => {
  await takePhoto(page);
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
  for (const words of ['젤라틴', '설탕', '지크사민']) await shown(page.getByText(words).first());
  await shown(page.getByText(/Gemini, GLM-5.3/));
  assert.equal(asked.google.length, 1);
  assert.ok(asked.google[0].contents[0].parts.some((part) => part.inlineData?.data.length > 1000), 'the photo was sent');
  assert.equal(asked.router.length, 1);
  assert.ok(!JSON.stringify(asked.router[0]).includes('젤라틴'), 'only unknown ingredients are sent on');
  await shot('photo-result');
});

test('the wait shows what is happening', { keys: BOTH, google: async () => { await new Promise((resolve) => { setTimeout(resolve, 1500); }); return gemini(label(KOREAN)); }, router: glm('halal') }, async ({ page, shot }) => {
  await takePhoto(page);
  await shown(page.getByText('Reading the label'));
  await shown(button(page, 'Cancel'));
  await shot('working');
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
});

test('cancel goes back to the camera and no result appears later', { keys: BOTH, google: async () => { await new Promise((resolve) => { setTimeout(resolve, 900); }); return gemini(label(KOREAN)); }, router: glm('halal') }, async ({ page }) => {
  await takePhoto(page);
  await button(page, 'Cancel').click();
  await page.waitForTimeout(1600);
  await shown(page.getByText('Point me at a barcode'));
  assert.equal(await page.getByText('Doubtful').count(), 0);
});

test('a halal logo on the pack turns yellow to green, and back', { keys: BOTH, google: gemini(label(KOREAN, { halal_logo: 'JAKIM' })), router: glm('halal') }, async ({ page, shot }) => {
  await takePhoto(page);
  await shown(page.getByText(/JAKIM/));
  await button(page, 'Halal logo').click();
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }));
  await shown(page.getByText('Covered by the halal logo on the pack.').first());
  await shot('halal-logo');
  await button(page, 'Halal logo').click();
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
});

test('a cut-off list is never halal and asks for the rest', { keys: BOTH, google: (n) => gemini(label(n === 1 ? [item('설탕', 'sugar')] : [item('설탕', 'sugar'), item('소금', 'salt')], { complete: n > 1 })) }, async ({ page, asked }) => {
  await takePhoto(page);
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
  await takePhoto(page, 'Add a photo of the rest');
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }));
  assert.equal(asked.google[1].contents[0].parts.filter((part) => part.inlineData).length, 2, 'both photos are sent');
});

test('a blurry photo and a photo without a list ask for another', { keys: BOTH, google: (n) => gemini(label([], { found: n === 1 ? 'unreadable' : 'no_ingredients' })) }, async ({ page, shot }) => {
  await takePhoto(page);
  await shown(answerOf(page).filter({ hasText: 'hard to read' }));
  await shot('unreadable');
  await takePhoto(page, 'Take another photo');
  await shown(answerOf(page).filter({ hasText: 'No list in that photo' }));
});

// --- photos without any code, read by the real AI in the app ---------------------------------------

test('a photo works without any code', {}, async ({ page, asked, shot }) => {
  await givePhoto(page, await photoOf('Crispy crackers. Ingredients: Wheat flour, palm oil, lard, sugar, salt, raising agent (E500), emulsifier (soya lecithin). May contain milk. Store in a cool, dry place.'));
  await shown(page.getByText('Reading the label').or(page.getByText('Getting the photo reader ready')).first());
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
  await shown(page.getByText('Contains lard. Comes from pigs.'));
  await shown(page.getByText(/This phone read these ingredients/));
  await shown(page.locator('.printed', { hasText: /^Wheat flour, palm oil, lard, sugar, salt/ }));
  assert.equal(await page.getByText(/cool, dry place/).count(), 0, 'advice is not part of the list');
  assert.deepEqual([asked.google.length, asked.router.length, asked.food.length], [0, 0, 0], 'nothing leaves the phone');
  await shot('phone-photo-haram');
  await page.mouse.wheel(0, 900);
  await shot('phone-photo-list');
});

test('a slanted photo in German is halal, and a misread can be fixed by hand', {}, async ({ page, shot }) => {
  await givePhoto(page, await photoOf('Zutaten: Weizenmehl, Zucker, Sonnenblumenöl, Kakaobutter, Vollmilchpulver, Salz, Backtriebmittel: Natriumcarbonate.', { turn: -4 }));
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }), READING);
  await button(page, 'Fix a mistake').click();
  const box = page.getByRole('textbox');
  assert.match(await box.inputValue(), /^Weizenmehl, Zucker, Sonnenblumenöl/);
  await shot('fix-text');
  await box.fill(`${await box.inputValue()} Gelatine.`);
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
});

test('a photo that stops too early is yellow until the person says it is all there', {}, async ({ page, shot }) => {
  await givePhoto(page, await photoOf('Ingredients: sugar, wheat flour, palm oil, cocoa butter, milk powder, salt, sunflower oil, glucose syrup, water', { crop: 226 }));
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }), READING);
  await shown(page.getByText('The photo may not show the whole ingredient list.'));
  await shown(button(page, 'Add a photo of the rest'));
  await shot('phone-photo-part');
  await button(page, 'That is the whole list').click();
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }));
  assert.equal(await button(page, 'Add a photo of the rest').count(), 0);
});

test('unknown letters lead to a choice, and the choice is remembered', {}, async ({ page, shot }) => {
  const label = await photoOf('Состав: сахар, мука пшеничная, свинина, соль, вода питьевая, масло подсолнечное.');
  await givePhoto(page, label);
  await shown(button(page, 'Русский'), READING);
  await shot('letters');
  await button(page, 'Русский').click();
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
  await button(page, 'Close').click();
  await givePhoto(page, label);
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
});

test('a phone set to Russian reads Russian without asking', { locale: 'ru-RU', zone: 'Europe/Moscow' }, async ({ page }) => {
  await givePhoto(page, await photoOf('Состав: сахар, мука пшеничная, свинина, соль, вода питьевая, масло подсолнечное.'), 'Фото состава');
  await shown(answerOf(page).filter({ hasText: /^Харам$/ }), READING);
});

test('a photo without a list asks for another one', {}, async ({ page }) => {
  await givePhoto(page, await photoOf('HAPPY BEARS. The best sweets in the world! 200 g'));
  await shown(answerOf(page).filter({ hasText: 'No list in that photo' }), READING);
  assert.equal(await button(page, 'Русский').count(), 0, 'these letters were clear');
});

test('when Gemini is used up, the phone reads the photo', { keys: BOTH, google: { status: 429, body: JSON.stringify({ error: { code: 429, message: 'quota' } }) }, router: glm('halal') }, async ({ page }) => {
  await givePhoto(page, await photoOf('Ingredients: sugar, wheat flour, pork fat, salt.'));
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
  await shown(page.getByText(/free questions for today are used up/));
});

test('photos work without internet after the first one', { offline: true }, async ({ page }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; while (!(await caches.keys()).length || !navigator.serviceWorker.controller) await new Promise((resolve) => { setTimeout(resolve, 100); }); });
  const label = await photoOf('Ingredients: sugar, wheat flour, lard, salt.');
  await givePhoto(page, label);
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
  await page.context().setOffline(true);
  await page.reload();
  await givePhoto(page, label);
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
});

test('Settings: careful, calm, and nothing to set up', {}, async ({ page, shot }) => {
  await button(page, 'Settings').click();
  await shown(page.getByText('Plug in a free AI'));
  await page.getByLabel(/Strict/).check();
  await page.getByLabel(/Moving things/).uncheck();
  assert.deepEqual(await page.evaluate(() => { const { strict, calm } = JSON.parse(localStorage.getItem('halal.settings')); return [strict, calm]; }), [true, true]);
  await shot('settings');
});

test('a wrong key and a used-up limit say what to do', { keys: BOTH, google: (n) => (n === 1 ? { status: 400, body: JSON.stringify({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', details: [{ reason: 'API_KEY_INVALID' }] } }) } : { status: 429, body: JSON.stringify({ error: { code: 429, message: 'You exceeded your current quota' } }) }) }, async ({ page, shot }) => {
  await takePhoto(page);
  await shown(page.getByText(/does not accept your key any more/));
  await shown(button(page, 'Bao’s AI'));
  await shot('bad-code');
  await button(page, 'Try again').click();
  await shown(page.getByText(/used up/).first());
});

test('no signal gives a clear message, and typing still works', { video: 'barcode.mjpeg', food: null }, async ({ page, shot }) => {
  await shown(page.getByText(/Check your signal/));
  await shot('offline');
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill('Sugar, salt, pork gelatine');
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
});

test('typing a single additive works', {}, async ({ page, shot }) => {
  await button(page, TYPE).click();
  await shot('type');
  await page.getByRole('textbox').fill('E471');
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
});

test('a blocked camera still offers a photo and typing', { camera: false }, async ({ page, shot }) => {
  await shown(page.getByText(/camera is off/i));
  await shown(button(page, 'Photo of the ingredients'));
  await shown(button(page, TYPE));
  await shot('camera-off');
});

/** An AI that answers word by word, like the real ones. */
const speaks = (...words) => ({ status: 200, contentType: 'text/event-stream', body: `${words.map((word) => `data: ${JSON.stringify({ model: 'z-ai/glm-5.3:free', choices: [{ delta: { content: word } }] })}\n\n`).join('')}data: [DONE]\n\n` });

test('Bao answers without any AI, from the list', { zone: 'Asia/Jakarta' }, async ({ page, shot }) => {
  await button(page, 'Ask Bao').click();
  await button(page, 'Is gelatine halal?').click();
  await shown(page.getByText(/Doubtful\. Made from the skin and bones/));
  await page.getByRole('textbox').fill('is lard ok in E471 biscuits?');
  await page.keyboard.press('Enter');
  await shown(page.getByText('Haram. Comes from pigs.'));
  await shown(page.getByText(/I answered from my list/).first());
  await page.getByRole('textbox').fill('Halal food in Japan');
  await button(page, 'Send').click();
  await button(page, 'Halal in Japan').click();
  await shown(answerOf(page).filter({ hasText: 'Halal in Japan' }));
  await shown(page.getByText('ハラール').first());
  await shot('tips-japan');
  await page.goBack();
  await shown(page.getByRole('textbox'));
});

test('with a key Bao talks through an AI, and the list is shown with it', { keys: { openrouter: 'o-code' }, router: speaks('No. ', 'Lard is made ', 'from pigs.') }, async ({ page, asked, shot }) => {
  await button(page, 'Ask Bao').click();
  await page.getByRole('textbox').fill('Can I eat cookies with lard?');
  await page.keyboard.press('Enter');
  await shown(page.getByText('No. Lard is made from pigs.'));
  await shown(page.getByText('Haram. Comes from pigs.'));
  await shown(page.getByText(/Answered by GLM-5.3/));
  assert.match(asked.router[0].messages[0].content, /lard: haram/i);
  assert.equal(asked.router[0].messages.at(-1).content, 'Can I eat cookies with lard?');
  await shot('chat-ai');
});

test('when the AI is used up Bao still answers', { keys: { openrouter: 'o-code' }, router: { status: 429, body: JSON.stringify({ error: { message: 'Rate limit exceeded: free-models-per-day' } }) } }, async ({ page }) => {
  await button(page, 'Ask Bao').click();
  await page.getByRole('textbox').fill('lard?');
  await page.keyboard.press('Enter');
  await shown(page.getByText(/free questions for today are used up.*Here is what my list says/));
  await shown(page.getByText('Haram. Comes from pigs.'));
});

test('a key can be pasted, and a wrong one is explained', { router: (n) => (n === 1 ? { status: 401, body: JSON.stringify({ error: { message: 'User not found.' } }) } : { status: 200, body: JSON.stringify({ data: { label: 'x' } }) }) }, async ({ page, shot }) => {
  await button(page, 'Settings').click();
  await button(page, 'Bao’s AI').click();
  const field = page.getByLabel('Your key');
  await field.fill('hello');
  await button(page, 'Save and test').click();
  await shown(page.getByText(/does not look like a key/));
  await field.fill(`sk-or-v1-${'a1'.repeat(32)}`);
  await button(page, 'Save and test').click();
  await shown(page.getByText(/not accepted/));
  await button(page, 'Save and test').click();
  await shown(page.getByText('It works! Bao is plugged in.'));
  await shown(page.getByText('Plugged in: OpenRouter'));
  assert.equal(await page.getByRole('link', { name: 'OpenRouter' }).getAttribute('href'), 'https://openrouter.ai/settings/keys');
  await shot('ai');
  await button(page, 'Unplug').click();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('halal.settings')).keys), {});
});

test('one tap: sign in, come back, and it is plugged in', {
  before: (page) => page.route('https://openrouter.ai/auth?**', (route) => route.fulfill({ status: 302, headers: { location: `${new URL(route.request().url()).searchParams.get('callback_url')}?code=abc` } })),
  router: (n) => ({ status: 200, body: JSON.stringify(n === 1 ? { key: `sk-or-v1-${'a1'.repeat(32)}` } : { data: { label: 'x' } }) }),
}, async ({ page, asked }) => {
  await button(page, 'Settings').click();
  await button(page, 'Bao’s AI').click();
  await button(page, 'Connect in one tap').click();
  await shown(page.getByText('It works! Bao is plugged in.'));
  assert.equal(asked.router[0].code, 'abc');
  assert.doesNotMatch(page.url(), /code=/, 'the code does not stay in the address');
  await page.reload();
  await button(page, 'Ask Bao').click();
  assert.equal(await button(page, 'Plug in a free AI').count(), 0);
});

test('picking a country changes the language, and Shanghai grows out of the tea', { reduced: false }, async ({ page, shot }) => {
  await tap(page, button(page, 'Language and country'));
  await page.getByPlaceholder('Find a country').fill('china');
  await tap(page, page.locator('.place', { hasText: /^China$/ }));
  await shown(page.getByText('欢迎来到中国！'));
  await page.waitForTimeout(900);
  await shot('shanghai');
  await tap(page, page.locator('.go button'));
  await shown(page.getByText('把我对准条形码'));
  await page.locator('#stage').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'zh-Hans');
  await page.reload();
  await shown(page.getByText('把我对准条形码'));
});

test('a language can be picked without a country, and calm phones get no show', {}, async ({ page }) => {
  await button(page, 'Language and country').click();
  await button(page, 'Bahasa Indonesia').click();
  await shown(page.getByText('Arahkan aku ke barcode'));
  assert.equal(await page.locator('#stage').count(), 0);
});

test('things can be pulled around and come back, and pulling is not pressing', { reduced: false }, async ({ page }) => {
  await shown(page.locator('.thing.camera'));
  await page.waitForTimeout(1200);
  const before = await page.locator('.thing.folder').boundingBox();
  await page.mouse.move(before.x + 40, before.y + 60);
  await page.mouse.down();
  await page.mouse.move(before.x + 110, before.y - 60, { steps: 8 });
  await page.waitForTimeout(250);
  const during = await page.locator('.thing.folder').boundingBox();
  assert.ok(during.y < before.y - 60, 'it follows the finger');
  await page.mouse.up();
  await page.waitForTimeout(1600);
  const after = await page.locator('.thing.folder').boundingBox();
  assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 40, 'it comes back');
  await tap(page, page.locator('.thing.receipt'));
  await shown(answerOf(page).filter({ hasText: 'History' }));
});

test('a moving button can be pressed, and the entrance can be skipped', { reduced: false }, async ({ page }) => {
  await page.locator('#stage').click({ force: true, timeout: 3000 }).catch(() => {});
  await shown(page.locator('.thing.key'));
  await page.waitForTimeout(900);
  await tap(page, page.locator('.thing.key'));
  await shown(page.getByRole('textbox'));
});

test('a snack from the built-in list is answered without the database', { food: null }, async ({ page, asked, shot }) => {
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill('6901668005755');
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^(?:Halal|Doubtful)$/ }));
  await shown(page.getByText(/奥利奥/).first());
  assert.equal(asked.food.length, 0);
  await shot('chinese-snack');
});

test('a list read by a machine is compared with the pack before it turns green', { food: { status: 404, body: saved('off-unknown.json') } }, async ({ page, shot }) => {
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill(MACHINE);
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
  await shown(page.getByText('Looks fine so far. Compare this list with your pack.'));
  await shot('compare');
  await button(page, 'Same as on my pack').click();
  await shown(answerOf(page).filter({ hasText: /^Halal$/ }));
});

test('a pack photographed once is known by its barcode', { zone: 'Asia/Shanghai', food: { status: 404, body: saved('off-unknown.json') } }, async ({ page, asked }) => {
  const scan = async () => { await button(page, TYPE).click(); await page.getByRole('textbox').fill('6900000000052'); await button(page, 'Check').click(); };
  await scan();
  await givePhoto(page, await photoOf('配料：小麦粉、白砂糖、猪油、食用盐。生产日期：见包装', { width: 1000 }), 'Photo of 配料');
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }), READING);
  await button(page, 'Scan another').click();
  await scan();
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
  await shown(page.getByText(/You photographed this pack before/));
  assert.equal(asked.food.length, 1, 'the second time needs no internet');
});

test('the snack guide shows real numbers', { zone: 'Asia/Shanghai' }, async ({ page, shot }) => {
  await button(page, 'Tips').click();
  await button(page, 'Chinese snacks').click();
  await shown(page.getByRole('img', { name: /Halal \d+%, Doubtful \d+%, Haram \d+%/ }).first());
  await shown(page.getByText('Latiao, spicy gluten strips'));
  await shot('snacks');
});

test('the card for the shop fills the screen', { zone: 'Europe/Paris' }, async ({ page, shot }) => {
  await button(page, 'Tips').click();
  await page.locator('.shop').click();
  await shown(page.getByRole('dialog').getByText(/Je ne mange pas de porc/));
  await shot('card');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  assert.equal(await page.getByRole('dialog').count(), 0);
});

test('strict turns a small doubt yellow', {}, async ({ page }) => {
  await button(page, 'Settings').click();
  await page.getByLabel(/Strict/).check();
  await button(page, 'Close').click();
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill('sugar, citric acid');
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
});

test('the phone back button returns to the camera', {}, async ({ page }) => {
  await button(page, 'Settings').click();
  await shown(page.getByRole('heading', { name: 'Settings' }));
  await page.goBack();
  await shown(page.getByText('Point me at a barcode'));
});

test('product names and AI text cannot run as code', { video: 'barcode.mjpeg', food: product({ product_name: '<img src=x onerror=alert(1)>', ingredients_text: 'sugar, <b>lard</b>', ingredients_text_en: 'sugar, <b>lard</b>' }) }, async ({ page }) => {
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
  assert.equal(await page.locator('main img[src="x"], main b').count(), 0);
  await shown(page.getByText('<img src=x onerror=alert(1)>').first());
});

test('after one visit the app opens and judges with no connection at all', { offline: true }, async ({ page }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; while (!(await caches.keys()).length || !navigator.serviceWorker.controller) await new Promise((resolve) => { setTimeout(resolve, 100); }); });
  await page.context().setOffline(true);
  await page.reload();
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill('sugar, 돼지고기');
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^Haram$/ }));
  await shown(page.getByText('Pork', { exact: true }).first());
});

test('while something is checked, nothing is written on the tea', { site: slowServer.address, size: { width: 320, height: 568 } }, async ({ page, shot }) => {
  await givePhoto(page, await photoOf('Ingredients: sugar, wheat flour, pork fat, salt.'));
  await shown(page.getByText('Getting the photo reader ready'));
  await shown(page.getByText(/This happens only once/));
  await page.waitForTimeout(600);
  const lowest = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.work .title, .work .more, .work progress')].map((node) => node.getBoundingClientRect().bottom)));
  const highest = await page.evaluate(() => document.querySelector('.work .bao').getBoundingClientRect().top);
  const tea = await page.evaluate(() => { const canvas = document.querySelector('#tea'); const pen = canvas.getContext('2d'); const scale = canvas.height / canvas.clientHeight; for (let y = 0; y < canvas.clientHeight; y += 1) if (pen.getImageData(canvas.width / 2, Math.round(y * scale), 1, 1).data[3] > 200) return y; return 0; });
  assert.ok(lowest < tea, `the text ends at ${Math.round(lowest)}, the tea starts at ${tea}`);
  assert.ok(highest >= 0, 'and Bao is not cut off');
  await shot('checking');
});

test('a mail to support is one tap away, and says which version it is about', {}, async ({ page, shot }) => {
  await button(page, 'Settings').click();
  const link = page.getByRole('link', { name: /Send an email/ });
  await shown(link);
  const mail = new URL(await link.getAttribute('href'));
  assert.equal(mail.protocol + mail.pathname, 'mailto:parkseoyeon2026@gmail.com');
  assert.match(decodeURIComponent(mail.search), /Is this halal\?/);
  assert.match(decodeURIComponent(mail.search), /2\.0/);
  await shot('support');
});

// --- A blocked address: requests hang and never answer ---

const kept = (page) => page.evaluate(async () => { await navigator.serviceWorker.ready; while (!(await caches.keys()).length || !navigator.serviceWorker.controller) await new Promise((resolve) => { setTimeout(resolve, 100); }); });
const hangs = (path) => (page) => page.route(path, () => {});

test('after one visit a Chinese phone opens in Chinese, and knows Chinese snacks, with no connection at all', { offline: true, locale: 'zh-CN', zone: 'Asia/Shanghai' }, async ({ page }) => {
  await kept(page);
  await page.waitForTimeout(2500);
  await page.context().setOffline(true);
  await page.reload();
  await shown(page.getByText('把我对准条形码'));
  await button(page, '输入配料或条形码数字').click();
  await page.getByRole('textbox').fill('6901668005755');
  await button(page, '检查').click();
  await shown(page.getByText(/奥利奥/).first());
  await shown(page.getByText('柠檬酸').first());
});

test('a language that does not arrive keeps nobody waiting', { locale: 'zh-CN', before: async (page) => { let free = false; await page.route('**/lang/zh.txt', async (route) => { while (!free) await new Promise((resolve) => { setTimeout(resolve, 100); }); await route.continue(); }); await page.exposeFunction('letItCome', () => { free = true; }); } }, async ({ page }) => {
  await shown(page.getByText('Point me at a barcode'), 9000);
  await page.evaluate(() => window.letItCome());
  await shown(page.getByText('把我对准条形码'), 20000);
});

test('picking a language without a connection says so and keeps the old one', { before: hangs('**/lang/ja.txt') }, async ({ page }) => {
  await button(page, 'Language and country').click();
  await button(page, '日本語').click();
  await shown(page.getByText(/No connection/), 12000);
  await shown(page.getByText('Point me at a barcode'));
  assert.notEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('halal.settings')).language), 'ja');
});

test('a Chinese barcode is looked up online when the list does not arrive', { before: hangs('**/data/cn/*.json'), food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page, asked }) => {
  await button(page, TYPE).click();
  await page.getByRole('textbox').fill('6901668005755');
  await button(page, 'Check').click();
  await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }), 14000);
  assert.equal(asked.food.length, 1);
});

for (const [name, size] of [['a small phone', { width: 320, height: 568 }], ['a phone on its side', { width: 844, height: 390 }], ['a tablet', { width: 820, height: 1180 }]]) {
  test(`nothing is cut off on ${name}`, { video: 'barcode.mjpeg', size, reduced: true, food: { status: 200, body: saved('off-4001686301265.json') } }, async ({ page, shot }) => {
    await shown(answerOf(page).filter({ hasText: /^Doubtful$/ }));
    const box = await answerOf(page).boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= size.width + 1, `the word is ${Math.round(box.width)}px wide on a ${size.width}px screen`);
    await shot(`size-${size.width}`);
    await button(page, 'Close').click();
    await shown(button(page, 'Photo of the ingredients'));
    for (const each of await page.getByRole('button').all()) {
      const { width, height } = (await each.boundingBox()) ?? { width: 44, height: 44 };
      assert.ok(width >= 44 && height >= 44, `${await each.innerText()} is ${Math.round(width)}x${Math.round(height)}, too small to tap`);
    }
    await shot(`size-${size.width}-scan`);
  });
}

// --- report ------------------------------------------------------------------------------------------

const next = async () => { while (queue.length) await queue.shift()(); };
await Promise.all(Array.from({ length: 6 }, next));
for (const [name, [ok, why]] of results) console.log(`${ok ? 'ok    ' : 'FAILED'} ${name}${why ? `\n      ${why}` : ''}`);
const failed = [...results.values()].filter(([ok]) => !ok).length;
console.log(`\n${results.size - failed} of ${results.size} app tests passed`);
await Promise.all(Object.values(browsers).map(async (browser) => (await browser).close()));
for (const each of [server, slowServer]) each.close();
process.exit(failed ? 1 : 0);
