// Every language says everything, and the checker's sentences are understood.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { readProduct } from '../app/js/check.js';
import { LANGUAGES, language, nameIn, namesReady, pick, say, t, useLanguage } from '../app/js/i18n.js';

const file = (path) => readFileSync(new URL(`../app/${path}`, import.meta.url), 'utf8');
const load = async (path) => file(path);
const lines = (code) => new Map(file(`lang/${code}.txt`).split('\n').filter((line) => line && !line.startsWith('#')).map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
const gaps = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join();
const english = lines('en');
const others = Object.keys(LANGUAGES).filter((code) => code !== 'en');
const engine = createEngine(JSON.parse(file('data/ingredients.json')));

test('every language has every text, with the same gaps', () => {
  assert.deepEqual(readdirSync(new URL('../app/lang/', import.meta.url)).map((name) => name.slice(0, -4)).sort(), Object.keys(LANGUAGES).sort());
  for (const code of others) {
    const own = lines(code);
    assert.deepEqual([...own.keys()].sort(), [...english.keys()].sort(), code);
    for (const [key, text] of english) {
      assert.ok(own.get(key).trim(), `${code} ${key} is empty`);
      assert.equal(gaps(own.get(key)), gaps(text), `${code} ${key}`);
    }
    assert.ok(existsSync(new URL(`../app/data/names/${code}.json`, import.meta.url)), code);
  }
});

test('the words on the big buttons are short in every language', () => {
  for (const code of Object.keys(LANGUAGES)) for (const key of ['photo', 'gallery', 'type', 'history', 'tips', 'ask', 'halal', 'doubtful', 'haram']) assert.ok([...lines(code).get(key)].length <= 14, `${code} ${key}: ${lines(code).get(key)}`);
});

test('every reason of the checker is known in English, and said in every language', async () => {
  const known = new Set([...english].filter(([key]) => key.startsWith('why.')).map(([, text]) => text));
  for (const [name, { why }] of Object.entries(engine.groups)) if (!['shared', 'mentioned'].includes(name)) assert.ok(known.has(why), `why.${name} is missing or different: ${why}`);
  const records = JSON.parse(readFileSync(new URL('./fixtures/products.json', import.meta.url), 'utf8'));
  const whys = new Set();
  for (const product of Array.isArray(records) ? records : records.products) for (const found of readProduct({ kinds: [], strength: null, name: '', ...product }, engine)) if (found.why) whys.add(found.why);
  assert.ok(whys.size > 60, `${whys.size}`);
  for (const code of others) {
    await useLanguage(code, load);
    for (const why of whys) assert.notEqual(say(why), why, `${code} does not say: ${why}`);
  }
});

test('sentences with a gap keep what stands in it', async () => {
  await useLanguage('zh', load);
  assert.equal(say('This may say “porc”. Look at your pack.'), '这里可能写的是“porc”，请看包装。');
  assert.match(say('The name says “schinken” (ham), but the ingredient list names no pork.'), /“schinken” \(ham\).*没有写猪肉/);
  assert.match(say('The name says “ham”, but the ingredient list names no pork.'), /“ham”，/);
  assert.equal(say('This is an alcoholic drink (5.2%).'), '这是酒精饮料（5.2%）。');
  assert.equal(say('The two AIs disagree. GLM says halal, Gemma says doubtful.'), '两个 AI 意见不同。GLM 说清真，Gemma 说存疑。');
  assert.equal(say('Made from a bark that grows in Peru.'), 'Made from a bark that grows in Peru.', 'an AI’s own words stay');
  assert.equal(say(''), '');
});

test('ingredients have names in the chosen language', async () => {
  await useLanguage('zh', load);
  await namesReady();
  assert.deepEqual(['lard', 'Sugar', 'rice, lard', 'Alcohol, 5%', 'zyxamine', ''].map(nameIn), ['猪油', '白砂糖', '大米、猪油', '酒精 5%', 'zyxamine', '']);
  await useLanguage('id', load);
  await namesReady();
  assert.equal(nameIn('lard'), 'lemak babi');
  await useLanguage('en', load);
  assert.equal(nameIn('lard'), 'lard');
});

test('an unknown language becomes English, and a missing text falls back to English', async () => {
  assert.equal(await useLanguage('xx', load), 'en');
  assert.equal(language(), 'en');
  assert.equal(t('halal'), 'Halal');
  assert.equal(t('hi.4', { n: 8316 }), 'I know 8316 Chinese snacks and foods.');
  assert.equal(t('no.such.text'), 'no.such.text');
});

test('the phone’s languages lead to one the app speaks', () => {
  assert.equal(pick(['zh-CN', 'en']), 'zh');
  assert.equal(pick(['in-ID']), 'id');
  assert.equal(pick(['xx', 'en-US']), 'en');
  assert.equal(pick(['xx']), '');
});

test('the headline of an answer is not lost', () => {
  const { reason } = verdict(engine.judgeText('sugar, lard'), { complete: true });
  assert.deepEqual([reason.key, reason.found.group], ['head.contains', 'pork']);
  assert.equal(verdict(engine.judgeText('sugar, salt'), { complete: true }).reason.key, 'head.fine');
  assert.deepEqual([verdict(engine.judgeText('citric acid'), { complete: true }).reason.key, verdict(engine.judgeText('citric acid'), { complete: true }).reason.notes], ['head.notes', 1]);
  assert.equal(verdict(engine.judgeText('sugar'), { complete: false }).reason.key, 'head.part');
  assert.equal(verdict([], {}).reason.key, 'head.nothing');
  assert.equal(verdict(engine.judgeText('zyxamine'), { complete: true }).reason.key, 'head.unknown');
  assert.equal(verdict(engine.judgeText('gelatine'), { complete: true }).reason.key, 'head.first');
  assert.equal(verdict(engine.judgeText('gelatine'), { complete: true, halalLogo: true }).reason.key, 'head.logo');
});
