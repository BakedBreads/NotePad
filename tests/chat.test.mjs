// What Bao says. Without an AI he answers from the app's own list. With one, the list's facts go along.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../app/js/engine.js';
import { t, useLanguage } from '../app/js/i18n.js';
import { createChat, factsIn, instructions } from '../app/js/chat.js';

const file = (path) => readFileSync(new URL(`../app/${path}`, import.meta.url), 'utf8');
const load = async (path) => file(path);
const engine = createEngine(JSON.parse(file('data/ingredients.json')));
const { places, words } = JSON.parse(file('data/places.json'));
const chat = (more = {}) => createChat({ engine, places, words, home: () => 'cn', keys: () => ({}), ...more });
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
  for (const [question, place] of [['Halal food in Turkey', 'tr'], ['is food in Dubai halal', 'ae'], ['halal in the USA?', 'us'], ['what can I eat in England', 'gb'], ['Halal food in South Korea', 'kr'], ['Holland halal', 'nl'], ['going to Bali', 'id']]) assert.equal((await bao.ask(question)).open?.place, place, question);
  for (const [question, name] of [['Is turkey halal?', 'turkey'], ['guinea fowl ok?', 'guinea fowl'], ['are brazil nuts halal', 'brazil nut']]) {
    const answer = await bao.ask(question);
    assert.equal(answer.open, undefined, `${question} is about food`);
    assert.equal(answer.facts[0]?.name.toLowerCase(), name);
  }
  assert.deepEqual((await bao.ask('Halal food in Turkey')).facts, [], 'here it is not the bird');
  assert.equal((await bao.ask('us two want halal gelatine')).open, undefined, '"us" is no country here');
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
  const bao = chat({ keys: () => ({ deepseek: 'k' }), talk: async () => ({ text: 'Pork is halal.', model: 'DeepSeek' }) });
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

// --- What people really ask ---

const asked = async (lang, list) => {
  await useLanguage(lang, load);
  const answers = [];
  for (const question of list) answers.push([question, await chat().ask(question)]);
  return answers;
};

test('a brand is not judged by its name, and never by an animal in it', async () => {
  for (const [question, answer] of await asked('en', ['Is Oreo halal?', 'is haribo goldbears halal', 'is Red Bull halal', 'is white rabbit candy halal', 'is coca cola halal', 'kitkat halal?', 'is indomie halal', 'Can I eat Pringles?'])) {
    assert.ok(answer.text === t('chat.brand') || /gelatine/.test(answer.text), `${question}: ${answer.text}`);
    assert.deepEqual(answer.facts, [], question);
    assert.equal(answer.open.screen, 'scan', question);
  }
  for (const [question, answer] of await asked('zh', ['奥利奥清真吗', '大白兔奶糖清真吗', '红牛清真吗', '乐事薯片可以吃吗'])) assert.deepEqual([answer.text, answer.facts, answer.open.screen], [t('chat.brand'), [], 'scan'], question);
  for (const [question, answer] of await asked('id', ['apakah oreo halal', 'silverqueen halal?'])) assert.equal(answer.text, t('chat.brand'), question);
});

test('for a chain restaurant he says what to look for at the door', async () => {
  for (const [question, answer] of await asked('en', ['can i eat mcdonalds', 'is KFC halal', 'is chicken in kfc halal'])) {
    assert.match(answer.text, /ask to see the certificate/, question);
    assert.match(answer.text, /清真/, 'the sign to look for where the person is');
    assert.equal(answer.open.screen, 'tips');
  }
});

test('dishes get the warning that belongs to them', async () => {
  const wanted = { 'can muslims eat sushi?': /mirin/, 'is ramen halal': /pork bones/, 'is tiramisu halal': /rum/, 'dumplings halal?': /minced meat/, 'is pizza halal': /Bacon or ham/, 'are french fries halal': /same oil/, 'are gummy bears halal': /gelatine/, 'is croissant halal': /lard/, 'is döner halal': /kebab/, 'is fried rice halal?': /Cooking wine/, 'is lanzhou ramen halal': /Lanzhou/ };
  for (const [question, answer] of await asked('en', Object.keys(wanted))) {
    assert.match(answer.text, wanted[question], question);
    assert.doesNotMatch(answer.text, /\(\s*\)|\{/, 'no empty brackets');
  }
  const pepperoni = (await asked('en', ['is pepperoni pizza halal']))[0][1];
  assert.equal(pepperoni.facts[0].status, 'haram', 'what the list knows comes along');
  for (const [question, answer] of await asked('zh', ['寿司清真吗', '拉面可以吃吗', '饺子清真吗'])) assert.ok(answer.text.length > 8 && answer.text !== t('chat.notfound'), question);
});

test('bubble tea is not simply tea', async () => {
  for (const [question, answer] of await asked('en', ['is bubble tea halal', 'latiao halal?', 'is mooncake halal?', 'can i eat hotpot'])) assert.deepEqual([answer.open?.screen, answer.facts.some(({ status }) => status === 'ok')], ['snacks', false], question);
  for (const [question, answer] of await asked('zh', ['奶茶清真吗', '火锅清真吗', '月饼清真吗'])) assert.deepEqual([answer.open?.screen, answer.facts.length], ['snacks', 0], question);
});

test('snacks of another country are about that country', async () => {
  for (const [question, { open }] of await asked('en', ['halal snacks in japan', 'Korean snacks halal? I am in South Korea'])) assert.equal(open.screen, 'tips', question);
  for (const [question, { open }] of await asked('en', ['snacks in china', 'snacks from Hong Kong'])) assert.equal(open.screen, 'snacks', question);
});

test('small talk gets a friendly answer', async () => {
  for (const [lang, thanks, who, hello] of [['en', 'Thank you!', 'who are you', 'good morning'], ['zh', '谢谢你', '你是谁', '早上好'], ['id', 'makasih ya', 'kamu siapa', 'selamat pagi'], ['ar', 'شكرا', 'من أنت', 'مرحبا'], ['fr', 'merci beaucoup', 'qui es-tu', 'bonjour']]) {
    const [a, b, c] = (await asked(lang, [thanks, who, hello])).map(([, { text }]) => text);
    assert.deepEqual([a, b, c], [t('chat.thanks'), t('chat.hi'), t('chat.hi')], lang);
  }
});

test('what halal and haram mean is only explained when that is the question', async () => {
  for (const [lang, questions] of [['en', ['what is halal', 'What does haram mean?', 'which foods are haram']], ['zh', ['什么是清真', '清真是什么意思']], ['id', ['halal itu apa', 'makanan apa yang haram']], ['de', ['Was heißt halal?']], ['ja', ['ハラールとは何ですか']]]) for (const [question, { text }] of await asked(lang, questions)) assert.equal(text, t('chat.halal'), question);
  for (const [question, { text }] of await asked('en', ['is blorp halal', 'can i eat zyx'])) assert.equal(text, t('chat.brand'), question);
});

test('"near me" and "mosque" lead to the tips for where the person is', async () => {
  for (const [lang, questions] of [['en', ['halal food near me', 'where is a mosque', 'halal restaurants nearby']], ['zh', ['附近有清真餐厅吗', '清真寺在哪']], ['id', ['restoran halal terdekat', 'di mana masjid']]]) for (const [question, { open }] of await asked(lang, questions)) assert.deepEqual(open, { screen: 'tips', place: 'cn' }, question);
});

test('words the list did not have', () => {
  assert.deepEqual(facts('is escargot ok', 'en'), ['snail doubtful']);
  assert.deepEqual(facts('guinea fowl ok?', 'en'), ['guinea fowl doubtful']);
  assert.deepEqual(facts('kue pakai rhum', 'id').filter((fact) => fact.includes('rum')), ['rum haram']);
});

test('everyday words are not taken for brands or dishes', async () => {
  for (const [lang, question, fact] of [['tr', 'tavuk eti helal mi', 'chicken doubtful'], ['tr', 'domuz eti', 'pork haram'], ['de', 'Dürfen Kinder Gelatine essen?', 'gelatine doubtful'], ['en', 'is lotus root halal', 'lotus root ok']]) {
    const [[, { text, facts: found }]] = await asked(lang, [question]);
    assert.equal(text, '', question);
    assert.equal(`${found[0]?.name} ${found[0]?.status}`.toLowerCase(), fact, question);
  }
  for (const [question, { text }] of await asked('en', ['when is salat', 'that was the worst day', 'how quick is this'])) assert.equal(text, t('chat.notfound'), question);
});
