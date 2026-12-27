// Every country and every language: flags, tips, the words for the shop, and whether Bao understands the questions he offers himself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../app/js/engine.js';
import { LANGUAGES, pick, placeName, t, useLanguage } from '../app/js/i18n.js';
import { createChat } from '../app/js/chat.js';
import { tipText } from '../app/js/tips.js';

const file = (path) => readFileSync(new URL(`../app/${path}`, import.meta.url), 'utf8');
const load = async (path) => file(path);
const { words, places, zones } = JSON.parse(file('data/places.json'));
const flags = JSON.parse(file('data/flags.json'));
const texts = Object.fromEntries(file('lang/en.txt').split('\n').filter((line) => /^t\./.test(line)).map((line) => [line.slice(2, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));

test('every country has a flag, tips, and words in its own language', () => {
  assert.ok(Object.keys(places).length > 200);
  for (const [code, { l, m, t: tips = [], k = [] }] of Object.entries(places)) {
    assert.ok(flags[code], `flag of ${code}`);
    assert.ok(['most', 'many', 'some', 'few'].includes(m), `${code}: ${m}`);
    assert.ok(tips.length >= 1, `${code} has tips`);
    assert.ok(words[l[0]], `words for ${code} in ${l[0]}`);
    for (const key of ['halal', 'pork', 'lard', 'ham', 'gelatine', 'alcohol', 'wine', 'card']) assert.ok(words[l[0]][key], `${l[0]} ${key}`);
    for (const [key, word] of tips) {
      assert.ok(texts[key], `${code}: tip ${key}`);
      assert.equal(Boolean(word), texts[key].includes('{x}'), `${code}: ${key} ${word}`);
    }
    assert.equal(new Set(tips.map(([key]) => key)).size, tips.length, `${code} says nothing twice`);
    assert.equal(new Set(k).size, k.length);
  }
  for (const [zone, code] of Object.entries(zones)) assert.ok(places[code], `${zone} is in ${code}`);
});

test('no shop is called halal by name, and the app never says that a whole kind of place is', () => {
  for (const text of Object.values(texts)) assert.doesNotMatch(text, /\b(?:always|all) halal\b/i);
});

test('every language belongs to a country that speaks it', () => {
  for (const [code, { place }] of Object.entries(LANGUAGES)) assert.equal(pick(places[place].l), code, code);
});

for (const code of Object.keys(LANGUAGES)) {
  test(`${code}: tips read well, and Bao understands his own questions`, async () => {
    await useLanguage(code, load);
    for (const [place, { l, m, t: tips = [] }] of Object.entries(places)) for (const one of [[m], ...tips]) {
      const text = tipText(one, l[0]);
      assert.doesNotMatch(text, /\{|\(\s*\)|（\s*）|\s{2,}|undefined/u, `${place}: ${text}`);
    }
    const engine = createEngine(JSON.parse(file('data/ingredients.json')));
    const bao = createChat({ engine, places, words, home: () => 'cn', keys: () => ({}) });
    const gelatine = await bao.ask(t('chat.q1'));
    assert.deepEqual(gelatine.facts.map(({ name, status }) => `${name} ${status}`.toLowerCase()), ['gelatine doubtful'], t('chat.q1'));
    assert.equal((await bao.ask(t('chat.q2'))).open?.screen, 'snacks', t('chat.q2'));
    assert.equal((await bao.ask(t('chat.q3'))).text, t('chat.meaning'), t('chat.q3'));
    for (const place of ['cn', 'jp', 'fr', 'us', 'id']) assert.deepEqual((await bao.ask(t('chat.q4', { place: placeName(place) }))).open, { screen: 'tips', place }, t('chat.q4', { place: placeName(place) }));
    assert.deepEqual((await bao.ask(t('type.example'))).facts.filter(({ status }) => status === 'doubtful').length, 2, t('type.example'));
  });
}
