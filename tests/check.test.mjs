import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { checkBarcode, checkPhotos, checkText, readProduct } from '../app/js/check.js';
import { createStore } from '../app/js/store.js';
import { AppError } from '../app/js/errors.js';

const engine = createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8')));
const photo = { mime: 'image/jpeg', base64: 'QUJD' };

const says = (model, ...list) => async (items) => ({ model, opinions: items.map((item, i) => ({ english: item.english || 'translated', opinion: list[i] ?? list.at(-1), why: `${model} reason` })) });
const label = (items, extra = {}) => async () => ({ found: 'ingredients', complete: true, language: 'en', product: 'Test pack', items, warnings: [], halalLogo: '', veganLogo: false, model: 'Gemini', ...extra });
const seen = (original, opinion = 'doubtful', english = original) => ({ original, english, opinion, why: 'Gemini reason' });

function context({ ai = {}, product, codes = { googleCode: 'g', routerCode: 'o' } } = {}) {
  const steps = [];
  const calls = { readLabel: 0, askGemini: 0, askGlm: 0 };
  const counted = (name, fallback) => async (...args) => { calls[name] += 1; return (ai[name] ?? fallback)(...args); };
  return {
    engine, steps, calls, settings: { strict: false, ...codes }, onStep: (step) => steps.push(step),
    ai: { readLabel: counted('readLabel', label([])), askGemini: counted('askGemini', says('Gemini', 'halal')), askGlm: counted('askGlm', says('GLM-5.3', 'halal')) },
    products: { lookup: async (code) => ({ found: true, code, name: 'Thing', brand: '', image: '', lang: 'en', text: '', english: '', labels: { halal: false, vegan: false }, edited: null, ...product }) },
  };
}
const outcome = (result, options = {}) => verdict(result.findings, { complete: result.complete, ...options }).verdict;
const statusOf = (result, name) => result.findings.find((found) => found.original === name)?.status;

// --- what the AIs may decide ----------------------------------------------------------

test('an unknown ingredient is only fine when both AIs say halal', async () => {
  const table = [
    ['halal', 'halal', 'ok'], ['haram', 'haram', 'haram'], ['doubtful', 'doubtful', 'doubtful'], ['halal', 'doubtful', 'doubtful'], ['doubtful', 'halal', 'doubtful'],
    ['halal', 'haram', 'doubtful'], ['haram', 'halal', 'doubtful'], ['haram', 'doubtful', 'doubtful'], ['halal', 'not_an_ingredient', 'ok'], ['haram', 'not_an_ingredient', 'doubtful'],
  ];
  for (const [first, second, want] of table) {
    const ctx = context({ ai: { askGemini: says('Gemini', first), askGlm: says('GLM-5.3', second) } });
    const result = await checkText('Zyxamine', ctx);
    assert.equal(statusOf(result, 'Zyxamine'), want, `${first} + ${second}`);
  }
});

test('text both AIs call "not an ingredient" is dropped', async () => {
  const ctx = context({ ai: { askGemini: says('Gemini', 'not_an_ingredient'), askGlm: says('GLM-5.3', 'not_an_ingredient') } });
  const result = await checkText('sugar, Zyxland', ctx);
  assert.deepEqual(result.findings.map((found) => found.original), ['sugar']);
});

test('one missing AI answer keeps it doubtful and says why', async () => {
  const broken = async () => { throw new AppError('limit', "Today's 50 free checks by the second AI are used up."); };
  const result = await checkText('Zyxamine', context({ ai: { askGlm: broken } }));
  assert.equal(statusOf(result, 'Zyxamine'), 'doubtful');
  assert.match(result.findings[0].why, /only gemini/i);
  assert.match(result.notices[0].message, /used up/);
  assert.equal(outcome(result), 'doubtful');
});

test('with both AIs down nothing turns green', async () => {
  const broken = async () => { throw new AppError('offline', 'No connection.'); };
  const result = await checkText('sugar, Zyxamine', context({ ai: { askGemini: broken, askGlm: broken } }));
  assert.equal(statusOf(result, 'Zyxamine'), 'unknown');
  assert.equal(outcome(result), 'doubtful');
  assert.equal(result.notices.length, 1, 'the same message is only shown once');
});

test('without AI codes the list still works and unknown things stay doubtful', async () => {
  const ctx = context({ codes: {} });
  assert.equal(outcome(await checkText('sugar, salt', ctx)), 'halal');
  const result = await checkText('sugar, Zyxamine', ctx);
  assert.equal(outcome(result), 'doubtful');
  assert.equal(result.notices[0].kind, 'no-code');
  assert.deepEqual(ctx.calls, { readLabel: 0, askGemini: 0, askGlm: 0 });
});

test('the AIs are not asked when the list knows everything', async () => {
  const ctx = context();
  await checkText('sugar, salt, gelatine', ctx);
  assert.deepEqual(ctx.calls, { readLabel: 0, askGemini: 0, askGlm: 0 });
});

test('the AIs only hear about the ingredients the list does not know', async () => {
  let heard;
  const ctx = context({ ai: { askGlm: async (items) => { heard = items.map((item) => item.original); return says('GLM-5.3', 'halal')(items); } } });
  await checkText('sugar, Zyxamine, lard', ctx);
  assert.deepEqual(heard, ['Zyxamine']);
});

// --- photos -----------------------------------------------------------------------------

test('the fixed list overrules an AI that calls pork halal', async () => {
  const result = await checkPhotos([photo], context({ ai: { readLabel: label([seen('lard', 'halal'), seen('sugar', 'haram')]) } }));
  assert.equal(statusOf(result, 'lard'), 'haram');
  assert.equal(statusOf(result, 'sugar'), 'ok');
  assert.equal(outcome(result), 'haram');
});

test('a wrong translation cannot hide pork', async () => {
  const result = await checkPhotos([photo], context({ ai: { readLabel: label([seen('돼지기름', 'halal', 'vegetable oil')], { language: 'ko' }) } }));
  assert.equal(outcome(result), 'haram');
});

test('a photo uses Gemini once, and GLM only for unknown ingredients', async () => {
  const known = context({ ai: { readLabel: label([seen('sugar')]) } });
  await checkPhotos([photo], known);
  assert.deepEqual(known.calls, { readLabel: 1, askGemini: 0, askGlm: 0 });
  const unknown = context({ ai: { readLabel: label([seen('Zyxamine', 'halal')]) } });
  const result = await checkPhotos([photo], unknown);
  assert.deepEqual(unknown.calls, { readLabel: 1, askGemini: 0, askGlm: 1 });
  assert.equal(statusOf(result, 'Zyxamine'), 'ok');
  assert.deepEqual(result.findings[0].opinions.map((o) => o.model), ['Gemini', 'GLM-5.3']);
});

test('a photo without a readable list gives no verdict', async () => {
  for (const found of ['no_ingredients', 'unreadable']) {
    const result = await checkPhotos([photo], context({ ai: { readLabel: label([], { found }) } }));
    assert.equal(result.status, found);
    assert.deepEqual(result.findings, []);
  }
  assert.equal((await checkPhotos([photo], context({ ai: { readLabel: label([]) } }))).status, 'no_ingredients');
});

test('a list that is cut off is never halal', async () => {
  const result = await checkPhotos([photo], context({ ai: { readLabel: label([seen('sugar')], { complete: false }) } }));
  assert.equal(outcome(result), 'doubtful');
});

test('a halal logo the AI sees is only a question for the person', async () => {
  const result = await checkPhotos([photo], context({ ai: { readLabel: label([seen('gelatine')], { halalLogo: 'JAKIM' }) } }));
  assert.equal(result.seen.halal, 'JAKIM');
  assert.equal(outcome(result), 'doubtful');
  assert.equal(outcome(result, { halalLogo: true }), 'halal');
});

test('a warning about pork in the factory becomes a note', async () => {
  const warnings = [{ original: '돼지고기를 사용한 제품과 같은 제조시설에서 제조', english: 'Made in the same facility as products using pork' }];
  const result = await checkPhotos([photo], context({ ai: { readLabel: label([seen('sugar')], { warnings, language: 'ko' }) } }));
  assert.equal(result.findings.find((found) => found.group === 'shared')?.status, 'note');
  assert.equal(outcome(result), 'halal');
  assert.equal(outcome(result, { strict: true }), 'doubtful');
});

test('a photo without a Google code explains how to get one', async () => {
  await assert.rejects(checkPhotos([photo], context({ codes: {} })), (error) => error.kind === 'no-code' && error.action.screen === 'settings');
});

// --- barcodes ------------------------------------------------------------------------------

test('a barcode result carries the product and where it came from', async () => {
  const result = await checkBarcode('123', context({ product: { name: 'Nutella', text: 'sugar, palm oil, hazelnuts' } }));
  assert.equal(result.status, 'done');
  assert.equal(result.name, 'Nutella');
  assert.equal(result.kind, 'barcode');
  assert.equal(outcome(result), 'halal');
});

test('an unknown barcode and a product without ingredients ask for a photo', async () => {
  assert.equal((await checkBarcode('123', context({ product: { found: false } }))).status, 'not_found');
  const empty = await checkBarcode('123', context({ product: { name: 'Mystery', text: '' } }));
  assert.equal(empty.status, 'no_ingredients');
  assert.equal(empty.name, 'Mystery');
});

test('the original text is checked even when the database has an English version', () => {
  const { findings } = readProduct({ lang: 'it', text: 'zucchero, strutto', english: 'sugar, fat' }, engine);
  assert.ok(findings.some((found) => found.status === 'haram'), JSON.stringify(findings));
});

test('the real Haribo record is doubtful because of gelatine', async () => {
  const { product } = JSON.parse(readFileSync(new URL('./fixtures/off-4001686301265.json', import.meta.url), 'utf8'));
  const { findings } = readProduct({ lang: product.lang, text: product.ingredients_text, english: product.ingredients_text_en }, engine);
  assert.ok(findings.some((found) => found.group === 'gelatine' && found.status === 'doubtful'));
});

// --- saved on the phone -----------------------------------------------------------------------

function memory() {
  const map = new Map();
  return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}

test('settings are kept, and a damaged save does not break the app', () => {
  const storage = memory();
  createStore(storage).saveSettings({ googleCode: 'abc', strict: true });
  assert.deepEqual(createStore(storage).settings(), { googleCode: 'abc', routerCode: '', strict: true });
  storage.setItem('halal.settings', '{broken');
  assert.deepEqual(createStore(storage).settings(), { googleCode: '', routerCode: '', strict: false });
});

test('history keeps the newest first, updates in place and stops at 100', () => {
  const store = createStore(memory());
  const first = store.remember({ name: 'one', findings: [] });
  store.remember({ name: 'two', findings: [] });
  assert.deepEqual(store.history().map((item) => item.name), ['two', 'one']);
  store.remember({ ...first, halalLogo: true });
  assert.equal(store.history().length, 2);
  assert.equal(store.history().find((item) => item.name === 'one').halalLogo, true);
  for (let i = 0; i < 120; i += 1) store.remember({ name: `n${i}`, findings: [] });
  assert.equal(store.history().length, 100);
  store.forget(store.history()[0].id);
  assert.equal(store.history().length, 99);
  store.clearHistory();
  assert.equal(store.history().length, 0);
});

test('history never holds the AI codes', () => {
  const storage = memory();
  const store = createStore(storage);
  store.saveSettings({ googleCode: 'top-secret' });
  store.remember({ name: 'x', findings: [] });
  assert.ok(!storage.getItem('halal.history').includes('top-secret'));
});

test('a full phone does not stop a check', () => {
  const store = createStore({ getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: () => {} });
  assert.doesNotThrow(() => store.remember({ name: 'x', findings: [] }));
});

test('an English version that leaves things out is not trusted', () => {
  const { findings } = readProduct({ lang: 'de', text: 'Zucker, Weizenmehl, Zyxamin, Palmöl, Salz, Glukosesirup', english: 'sugar, salt' }, engine);
  assert.ok(findings.some((found) => found.status === 'unknown'), 'the unknown German word must still count');
});
