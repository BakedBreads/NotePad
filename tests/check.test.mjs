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

function context({ ai = {}, product, keys = { google: 'g', openrouter: 'o' } } = {}) {
  const steps = [];
  const calls = { readLabel: 0, askGemini: 0, askGlm: 0 };
  const counted = (name, fallback) => async (...args) => { calls[name] += 1; return (ai[name] ?? fallback)(...args); };
  return {
    engine, steps, calls, settings: { strict: false, keys }, onStep: (step) => steps.push(step),
    ai: {
      readLabel: counted('readLabel', label([])),
      judges: (have) => [have.google && { name: 'Gemini', ask: counted('askGemini', says('Gemini', 'halal')) }, have.openrouter && { name: 'GLM-5.3', ask: counted('askGlm', says('GLM-5.3', 'halal')) }].filter(Boolean),
      judgeWith: (judge, items) => judge.ask(items),
    },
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
  const ctx = context({ keys: {} });
  assert.equal(outcome(await checkText('sugar, salt', ctx)), 'halal');
  const result = await checkText('sugar, Zyxamine', ctx);
  assert.equal(outcome(result), 'doubtful');
  assert.deepEqual([result.notices[0].kind, result.notices[0].action.screen], ['no-ai', 'ai']);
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
  const result = await checkPhotos([photo], context({ ai: { readLabel: label([seen('lard', 'halal'), seen('sugar', 'doubtful')]) } }));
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

// --- photos without any code: the phone reads them itself ------------------------------------

const print = (...texts) => ({ width: 1000, height: 800, alphabet: 'latin', fits: 0.98, lines: texts.map((text, i) => ({ text, score: 0.99, cx: 100 + text.length * 5, cy: 100 + i * 26, w: text.length * 10, h: 20, ux: 1, uy: 0 })) });
const reader = (...pages) => { const asked = []; return { asked, read: async (photo, options = {}) => { asked.push(options.alphabet); const page = pages[Math.min(asked.length, pages.length) - 1]; if (page instanceof Error) throw page; return page; } }; };
const noCodes = (pages, extra = {}) => ({ ...context({ keys: {} }), reader: reader(...pages), ...extra });

test('a photo works without any code', async () => {
  const ctx = noCodes([print('Ingredients: sugar, wheat flour, lard, salt.')]);
  const result = await checkPhotos([photo], ctx);
  assert.equal(outcome(result), 'haram');
  assert.equal(result.reader, 'phone');
  assert.equal(result.printed, 'sugar, wheat flour, lard, salt.');
  assert.equal(result.name, 'sugar, wheat flour, lard, salt.');
  const long = await checkPhotos([photo], noCodes([print('Ingredients: sugar, wheat flour, palm oil, raising agent (E500), cocoa butter, salt.')]));
  assert.equal(long.name, 'sugar, wheat flour, palm oil, raising agent (E500) …', 'no half words');
  assert.deepEqual(ctx.calls, { readLabel: 0, askGemini: 0, askGlm: 0 });
});

test('without codes an unknown ingredient in a photo stays doubtful', async () => {
  const result = await checkPhotos([photo], noCodes([print('Ingredients: sugar, zyxamine, salt.')]));
  assert.equal(outcome(result), 'doubtful');
  assert.equal(statusOf(result, 'zyxamine'), 'unknown');
});

test('a second photo is read with the same letters', async () => {
  const ctx = noCodes([{ ...print('Ingredients: sugar, salt,'), alphabet: 'korean' }, print('gelatine, water.')]);
  await checkPhotos([photo, photo], ctx);
  assert.deepEqual(ctx.reader.asked, [undefined, 'korean']);
});

test('letters the phone cannot read lead to a question', async () => {
  const strange = { ...print('zq xq'), fits: 0.4 };
  strange.lines[0].score = 0.4;
  const result = await checkPhotos([photo], noCodes([strange]));
  assert.equal(result.status, 'unreadable');
  assert.equal(result.askLetters, true);
  const chosen = noCodes([print('원재료명: 설탕, 돼지기름, 소금')], { alphabet: 'korean' });
  assert.equal(outcome(await checkPhotos([photo], chosen)), 'haram');
  assert.deepEqual(chosen.reader.asked, ['korean']);
  assert.equal((await checkPhotos([photo], noCodes([print('HARIBO', 'Kids and grown-ups love it so')]))).askLetters, false);
});

test('a bottle without a list still shows its alcohol', async () => {
  const result = await checkPhotos([photo], noCodes([print('Vino Spumante', '11,5% vol 750 ml')]));
  assert.equal(outcome(result), 'haram');
  assert.match(result.findings[0].why, /11\.5%/);
  assert.equal((await checkPhotos([photo], noCodes([print('Malt drink', '0,0% vol')]))).status, 'no_ingredients');
});

test('with a Google code Gemini reads the photo, and the phone steps in when Gemini cannot', async () => {
  const good = { ...context({ ai: { readLabel: label([seen('sugar')]) } }), reader: reader(print('Ingredients: lard.')) };
  assert.equal((await checkPhotos([photo], good)).reader, 'gemini');
  assert.equal(good.reader.asked.length, 0);
  for (const kind of ['limit', 'busy', 'offline', 'region', 'verify', 'bad-key', 'unclear']) {
    const ctx = { ...context({ ai: { readLabel: async () => { throw new AppError(kind, 'Gemini cannot.'); } } }), reader: reader(print('Ingredients: sugar, lard.')) };
    const result = await checkPhotos([photo], ctx);
    assert.equal(outcome(result), 'haram', kind);
    assert.equal(result.reader, 'phone');
    assert.equal(result.notices[0].message, 'Gemini cannot.');
  }
});

test('when neither can read it, the first problem is told', async () => {
  const ctx = { ...context({ ai: { readLabel: async () => { throw new AppError('limit', 'Used up.'); } } }), reader: reader(new AppError('reader', 'No room.')) };
  await assert.rejects(checkPhotos([photo], ctx), { kind: 'limit' });
  await assert.rejects(checkPhotos([photo], noCodes([new AppError('reader', 'No room.')])), { kind: 'reader' });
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
  const findings = readProduct({ lang: 'it', text: 'zucchero, strutto', english: 'sugar, fat' }, engine);
  assert.ok(findings.some((found) => found.status === 'haram'), JSON.stringify(findings));
});

test('the real Haribo record is doubtful because of gelatine', async () => {
  const { product } = JSON.parse(readFileSync(new URL('./fixtures/off-4001686301265.json', import.meta.url), 'utf8'));
  const findings = readProduct({ lang: product.lang, text: product.ingredients_text, english: product.ingredients_text_en }, engine);
  assert.ok(findings.some((found) => found.group === 'gelatine' && found.status === 'doubtful'));
});

// --- saved on the phone -----------------------------------------------------------------------

function memory() {
  const map = new Map();
  return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}

test('settings are kept, and a damaged save does not break the app', () => {
  const storage = memory();
  const none = { keys: {}, strict: false, letters: '', language: '', place: '', calm: false };
  createStore(storage).saveSettings({ keys: { deepseek: 'abc' }, strict: true });
  assert.deepEqual(createStore(storage).settings(), { ...none, keys: { deepseek: 'abc' }, strict: true });
  storage.setItem('halal.settings', '{broken');
  assert.deepEqual(createStore(storage).settings(), none);
  storage.setItem('halal.settings', JSON.stringify({ googleCode: 'g', routerCode: 'r', strict: true, letters: 'korean' }));
  assert.deepEqual(createStore(storage).settings(), { ...none, keys: { google: 'g', openrouter: 'r' }, strict: true, letters: 'korean' }, 'keys from the old app');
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

test('a cleared history comes back under what was checked since', () => {
  const kept = new Map();
  const store = createStore({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) });
  for (let i = 0; i < 100; i += 1) store.remember({ name: `old ${i}` });
  const all = store.history();
  store.clearHistory();
  assert.deepEqual(store.history(), []);
  store.remember({ name: 'new' });
  store.restoreHistory(all);
  assert.deepEqual(store.history().slice(0, 3).map(({ name }) => name), ['new', 'old 99', 'old 98']);
  assert.equal(store.history().length, 100);
});

test('history never holds the AI codes', () => {
  const storage = memory();
  const store = createStore(storage);
  store.saveSettings({ keys: { google: 'top-secret' } });
  store.remember({ name: 'x', findings: [] });
  assert.ok(!storage.getItem('halal.history').includes('top-secret'));
});

test('a full phone does not stop a check', () => {
  const store = createStore({ getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: () => {} });
  assert.doesNotThrow(() => store.remember({ name: 'x', findings: [] }));
});

test('an English version that leaves things out is not trusted', () => {
  const findings = readProduct({ lang: 'de', text: 'Zucker, Weizenmehl, Zyxamin, Palmöl, Salz, Glukosesirup', english: 'sugar, salt' }, engine);
  assert.ok(findings.some((found) => found.status === 'unknown'), 'the unknown German word must still count');
});
