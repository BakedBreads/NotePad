// Barcodes without internet: the list of Chinese products that comes with the
// app, and packs this phone has photographed itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../app/js/engine.js';
import { checkBarcode, checkPhotos } from '../app/js/check.js';
import { createSnacks, KNOWN } from '../app/js/snacks.js';
import { createStore } from '../app/js/store.js';
import { bestList, shelfOf, SHELVES } from '../tools/build-snacks.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(`../app/${path}`, import.meta.url)));
const engine = createEngine(read('data/ingredients.json'));
const memory = () => { const kept = new Map(); return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) }; };
const setup = ({ shelves, lookup, picture, settings = {} } = {}) => {
  const asked = [];
  const store = createStore(memory());
  const load = async (path) => { asked.push(path); return shelves ? shelves : read(path); };
  const snacks = createSnacks({ load, store });
  const none = { found: false, name: '', brand: '', image: '', lang: '', text: '', english: '', labels: { halal: false, vegan: false }, kinds: [], strength: null, edited: null, photo: '' };
  const products = { lookup: async (code) => { asked.push(`online ${code}`); return { code, ...none, ...lookup }; }, picture: async (url) => { asked.push(url); return { url }; } };
  const reader = { read: async () => picture };
  return { asked, store, snacks, ctx: { engine, snacks, products, reader, settings, ai: {} } };
};
const page = (rows, { w = 800 } = {}) => ({ width: 900, height: 700, alphabet: 'cjk', fits: 1, lines: rows.map((text, i) => ({ text, cx: 440, cy: 90 + i * 40, ux: 1, uy: 0, w, h: 26, bend: 0, score: 0.98 })) });

test('every shelf of the list is there, and each code stands on its own shelf', () => {
  let count = 0;
  for (let i = 0; i < SHELVES; i += 1) {
    for (const [code, [name, lang, text, more]] of Object.entries(read(`data/cn/${i}.json`))) {
      count += 1;
      assert.match(code, /^(?:69\d|489|471|958)\d{10}$/);
      assert.equal(shelfOf(code), i, code);
      assert.ok(typeof name === 'string' && lang && typeof text === 'string' && typeof more === 'object', code);
      assert.ok(text || more.k?.includes('drink'), `${code} says nothing`);
      assert.doesNotMatch(text, /<\/?(?:span|div|br|p|b|i|strong|em)\b/i, code);
    }
  }
  assert.equal(KNOWN, count, 'KNOWN in app/js/snacks.js');
});

test('no pack in the list that names pork comes out halal', async () => {
  const { ctx } = setup();
  let pork = 0;
  for (let i = 0; i < SHELVES; i += 1) {
    for (const [code, [, , text]] of Object.entries(read(`data/cn/${i}.json`))) {
      if (!/猪肉|猪油|豬肉|豬油|猪骨|\bpork\b|\blard\b/i.test(text) || /non.?pork|no pork|也加工|還生產|还生产/i.test(text)) continue;
      pork += 1;
      const { findings } = await checkBarcode(code, { ...ctx, products: { lookup: async () => { throw new Error('offline'); } } });
      assert.ok(findings.some((found) => ['haram', 'doubtful'].includes(found.status)), `${code}: ${text.slice(0, 200)}`);
    }
  }
  assert.ok(pork > 60, `${pork}`);
});

const SHELF = { 6901668005755: ['奥利奥', 'zh', '小麦粉，白砂糖，食用植物油，可可粉，淀粉，食用盐', { b: 'Oreo' }], 6900000000014: ['辣条', 'zh', '小麦粉、植物油、辣椒、食用盐', { r: 2 }], 6900000000021: ['啤酒', 'zh', '', { k: ['drink'], a: 4 }] };

test('a product people typed in is answered without internet', async () => {
  const { ctx, asked } = setup({ shelves: SHELF });
  const result = await checkBarcode('6901668005755', ctx);
  assert.deepEqual([result.status, result.name, result.brand, result.complete, result.from], ['done', '奥利奥', 'Oreo', true, 'list']);
  assert.ok(asked.every((what) => !what.startsWith('online')), asked.join());
});

test('a list read by a machine has to be compared with the pack first', async () => {
  const { ctx, asked } = setup({ shelves: SHELF });
  const result = await checkBarcode('6900000000014', ctx);
  assert.deepEqual([result.status, result.complete, result.from], ['done', false, 'machine']);
  assert.ok(asked.includes('online 6900000000014'), 'the database may have better by now');
});

test('what people typed in later is better than what a machine read', async () => {
  const { ctx } = setup({ shelves: SHELF, lookup: { found: true, name: '辣条', lang: 'zh', text: '小麦粉、猪油、食用盐' } });
  const result = await checkBarcode('6900000000014', ctx);
  assert.equal(result.from, 'database');
  assert.ok(result.findings.some((found) => found.status === 'haram'));
});

test('beer in the list is haram although it lists nothing', async () => {
  const { ctx } = setup({ shelves: SHELF });
  assert.ok((await checkBarcode('6900000000021', ctx)).findings.some((found) => found.status === 'haram'));
});

test('without internet the list still answers, and other codes say what is wrong', async () => {
  const { ctx } = setup({ shelves: SHELF });
  const offline = { ...ctx, products: { lookup: async () => { throw Object.assign(new Error('No connection.'), { kind: 'offline' }); } } };
  assert.equal((await checkBarcode('6900000000014', offline)).status, 'done');
  await assert.rejects(checkBarcode('6900000000038', offline), /No connection/);
});

test('when the database only has a photo of the list, the phone reads that photo', async () => {
  const { ctx, asked } = setup({ shelves: {}, lookup: { found: true, name: '旺旺雪饼', lang: 'zh', photo: 'https://images.openfoodfacts.org/x/ingredients_zh.5.full.jpg' }, picture: page(['配料：大米、棕榈油、白砂糖、猪油、', '食用盐。生产日期：见包装']) });
  const result = await checkBarcode('6900000000045', ctx);
  assert.deepEqual([result.status, result.from, result.complete, result.name], ['done', 'machine', false, '旺旺雪饼']);
  assert.ok(result.findings.some((found) => found.status === 'haram'));
  assert.ok(asked.includes('https://images.openfoodfacts.org/x/ingredients_zh.5.full.jpg'));
});

test('a photo in the database that cannot be read still leads to an own photo', async () => {
  const { ctx } = setup({ shelves: {}, lookup: { found: true, name: 'X', photo: 'https://images.openfoodfacts.org/x.jpg' }, picture: { ...page([]), fits: 0 } });
  assert.equal((await checkBarcode('6900000000045', ctx)).status, 'no_ingredients');
  const broken = { ...ctx, products: { ...ctx.products, picture: async () => { throw new Error('gone'); } } };
  assert.equal((await checkBarcode('6900000000045', broken)).status, 'no_ingredients');
});

test('a pack photographed once is known by its barcode from then on', async () => {
  const { ctx, store, asked } = setup({ shelves: {}, picture: page(['配料：小麦粉、白砂糖、植物油、', '食用盐。生产日期：见包装']) });
  assert.equal((await checkBarcode('6900000000052', ctx)).status, 'not_found');
  const photo = await checkPhotos([{}], { ...ctx, code: '6900000000052' });
  assert.equal(photo.code, '6900000000052');
  assert.equal(store.learned('6900000000052').text, photo.printed);
  asked.length = 0;
  const later = await checkBarcode('6900000000052', ctx);
  assert.deepEqual([later.status, later.from, later.complete], ['done', 'mine', photo.complete]);
  assert.deepEqual(asked, [], 'no internet needed');
});

test('codes from other countries do not look at the Chinese list', async () => {
  const { ctx, asked } = setup({ shelves: SHELF });
  await checkBarcode('4001686301265', ctx);
  assert.deepEqual(asked, ['online 4001686301265']);
});

test('the machine-read words of a pack photo become its ingredient list', () => {
  const line = (text, y, w = 600) => [text, [[100, y], [100 + w, y], [100 + w, y + 24], [100, y + 24]]];
  const raw = { w: 900, h: 900, l: [line('旺旺仙贝', 100), line('配料：大米、棕榈油、白砂糖、', 200), line('食用盐、味精。', 236, 300), line('生产日期：见包装', 300)] };
  const upright = bestList([raw], engine);
  assert.match(upright.text, /^大米、棕榈油、白砂糖、\s?食用盐、味精/);
  const turned = { w: 900, h: 900, l: raw.l.map(([text, corners]) => [text, corners.map(([x, y]) => [900 - y, x])]) };
  assert.equal(bestList([turned], engine).text, upright.text, 'a photo taken sideways');
  assert.equal(bestList([{ w: 900, h: 900, l: [line('旺旺仙贝', 100)] }], engine), undefined);
});
