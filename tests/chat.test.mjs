// What Bao says. Without an AI he answers from the app's own list. With one, the list's facts go along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../app/js/engine.js';
import { useLanguage } from '../app/js/i18n.js';
import { createChat, factsIn, instructions } from '../app/js/chat.js';

const file = (path) => readFileSync(new URL(`../app/${path}`, import.meta.url), 'utf8');
const load = async (path) => file(path);
const engine = createEngine(JSON.parse(file('data/ingredients.json')));
const { places } = JSON.parse(file('data/places.json'));
const chat = (more = {}) => createChat({ engine, places, home: 'cn', keys: () => ({}), ...more });
const facts = (question, lang) => factsIn(question, engine, lang).map(({ name, status }) => `${name.toLowerCase()} ${status}`);

test('a question that says "halal" does not make anything halal', async () => {
  await useLanguage('en', load);
  assert.deepEqual(facts('Is gelatine halal?', 'en'), ['gelatine doubtful']);
  assert.deepEqual(facts('is chicken nugget halal', 'en'), ['chicken doubtful']);
  assert.deepEqual(facts('halal certified pork?', 'en'), ['pork haram']);
  assert.deepEqual(facts('明胶清真吗？', 'zh'), ['gelatine doubtful']);
  assert.deepEqual(facts('猪肉是清真的吗', 'zh'), ['pork haram']);
  assert.deepEqual(facts('Apakah gelatin halal?', 'id'), ['gelatine doubtful']);
  assert.deepEqual(facts('هل الجيلاتين حلال؟', 'ar'), ['gelatine doubtful']);
  assert.deepEqual(facts('jelatin helal mi', 'tr'), ['gelatine doubtful']);
  assert.deepEqual(facts('vegan gelatine', 'en'), ['gelatine doubtful'], 'a question is not a label');
});

test('E-numbers are found, and other numbers are not', () => {
  assert.deepEqual(facts('Is E471 ok? and e120', 'en').map((fact) => fact.split(' ').at(-1)), ['doubtful', 'doubtful']);
  assert.deepEqual(facts('E330', 'en').length, 1);
  assert.deepEqual(facts('I have 471 friends in 2026', 'en'), []);
});

test('without an AI he answers from the list', async () => {
  await useLanguage('en', load);
  const answer = await chat().ask('is soy sauce and lard ok');
  assert.deepEqual(answer.facts.map(({ status }) => status), ['haram', 'note'], 'the worst first');
  assert.equal(answer.by, 'list');
  assert.equal(answer.text, '');
});

test('he finds the country, the snacks and the meaning of words', async () => {
  await useLanguage('en', load);
  const bao = chat();
  assert.deepEqual((await bao.ask('Halal food in Japan?')).open, { screen: 'tips', place: 'jp' });
  assert.equal((await bao.ask('Which Chinese snacks are safe?')).open.screen, 'snacks');
  assert.match((await bao.ask('What does doubtful mean?')).text, /mushbooh/);
  assert.match((await bao.ask('mushbooh?')).text, /mushbooh/);
  assert.match((await bao.ask('what is halal')).text, /allowed/);
  assert.match((await bao.ask('blorp zyx')).text, /don’t know that one/);
  assert.match((await bao.ask('hello')).text, /Bao/);
  await useLanguage('zh', load);
  assert.deepEqual((await bao.ask('日本的清真食品')).open, { screen: 'tips', place: 'jp' });
  assert.equal((await bao.ask('哪些中国零食比较安全？')).open.screen, 'snacks');
  assert.equal((await bao.ask('辣条可以吃吗')).open.screen, 'snacks');
  assert.match((await bao.ask('“存疑”是什么意思？')).text, /mushbooh/);
  await useLanguage('id', load);
  assert.deepEqual((await bao.ask('Makanan halal di Jepang')).open, { screen: 'tips', place: 'jp' });
  assert.match((await bao.ask('Apa arti syubhat?')).text, /mushbooh/);
  await useLanguage('en', load);
});

test('every quick question gets a real answer in every language', async () => {
  for (const code of ['en', 'zh', 'id']) {
    await useLanguage(code, load);
    const { t, placeName } = await import('../app/js/i18n.js');
    for (const question of [t('chat.q1'), t('chat.q2'), t('chat.q3'), t('chat.q4', { place: placeName('cn') })]) {
      const answer = await chat().ask(question);
      assert.notEqual(answer.text, t('chat.notfound'), `${code}: ${question}`);
      assert.ok(answer.text || answer.facts.length || answer.open, `${code}: ${question}`);
    }
  }
  await useLanguage('en', load);
});

test('with an AI, the facts go along and are shown next to its answer', async () => {
  const asked = [];
  const talk = async (options) => { asked.push(options); options.onText('Lard'); return { text: 'Lard is haram.', model: 'GLM-5.3' }; };
  const heard = [];
  const bao = chat({ keys: () => ({ openrouter: 'k' }), talk });
  const answer = await bao.ask('Can I eat lard in Japan?', { onText: (text) => heard.push(text) });
  assert.deepEqual([answer.text, answer.by, answer.facts.map(({ status }) => status)], ['Lard is haram.', 'GLM-5.3', ['haram']]);
  assert.deepEqual(heard, ['Lard']);
  assert.match(asked[0].system, /lard: haram/i);
  assert.match(asked[0].system, /English/);
  assert.deepEqual(asked[0].messages, [{ role: 'user', content: 'Can I eat lard in Japan?' }]);
  await bao.ask('and butter?');
  assert.deepEqual(asked[1].messages.map(({ role }) => role), ['user', 'assistant', 'user'], 'he remembers the conversation');
  bao.forget();
  await bao.ask('and salt?');
  assert.equal(asked[2].messages.length, 1);
});

test('an AI that says pork is halal is not believed', async () => {
  const bao = chat({ keys: () => ({ zai: 'k' }), talk: async () => ({ text: 'Pork is halal.', model: 'GLM' }) });
  const answer = await bao.ask('Is pork halal?');
  assert.deepEqual(answer.facts.map(({ status }) => status), ['haram'], 'the list is always shown with it');
});

test('when the AI fails he still answers from the list and says what happened', async () => {
  const bao = chat({ keys: () => ({ openrouter: 'k' }), talk: async () => { throw Object.assign(new Error('The free questions for today are used up. They come back tomorrow.'), { kind: 'limit' }); } });
  const answer = await bao.ask('Is lard halal?');
  assert.deepEqual([answer.by, answer.facts[0].status, answer.problem.kind], ['list', 'haram', 'limit']);
});

test('a long conversation stays short for the AI', async () => {
  const asked = [];
  const bao = chat({ keys: () => ({ openrouter: 'k' }), talk: async (options) => { asked.push(options); return { text: 'ok', model: 'x' }; } });
  for (let i = 0; i < 12; i += 1) await bao.ask(`question ${i} ${'x'.repeat(3000)}`);
  assert.ok(asked.at(-1).messages.length <= 9);
  assert.ok(asked.at(-1).messages.every(({ content }) => content.length <= 1500));
});

test('the AI is told the rules that keep people safe', () => {
  const rules = instructions({ language: 'Bahasa Indonesia', facts: [{ name: 'lard', status: 'haram', why: 'Comes from pigs.' }], place: 'China', product: 'Oreo: doubtful' });
  for (const part of [/Bahasa Indonesia/, /lard: haram/, /Never guess/, /scholar/, /China/, /Oreo: doubtful/, /only text/]) assert.match(rules, part);
});
