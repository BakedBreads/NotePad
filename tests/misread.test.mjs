// Letters the camera gets wrong. Respelling may only make the app more useful,
// never less careful.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { normalize } from '../app/js/words.js';

const data = JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8'));
const engine = createEngine(data);
const photo = (text, lang = 'en') => verdict(engine.judgeText(text, lang, { photo: true }), { complete: true }).verdict;
const typed = (text, lang = 'en') => verdict(engine.judgeText(text, lang), { complete: true }).verdict;
const wrong = (list, want, lang) => list.filter((text) => photo(text, lang) !== want);

test('accents the camera adds or drops do not matter', () => {
  assert.deepEqual(wrong(['SODÍUM BICARBONATE', 'SOYBÈAN OIL', 'wheat flöur'], 'halal'), []);
  assert.deepEqual(wrong(['créme fraiche', 'huile de mais', 'œufs, blé'], 'halal', 'fr'), []);
});

test('words that ran together are taken apart', () => {
  assert.deepEqual(wrong(['WHEATFLOUR', 'Vitamin DYeast', 'sugar, palmoil, cornstarch'], 'halal'), []);
  assert.deepEqual(wrong(['Buğdayunu, ayçiçekyağı, tuz'], 'halal', 'tr'), []);
  assert.deepEqual(wrong(['porkfat'], 'haram'), []);
});

test('one wrong letter is forgiven', () => {
  assert.deepEqual(wrong(['citric acld', 'wheat fIour', 'sunflower oll', 'glucose syrop', 'skimmed mllk powder'], 'halal'), []);
  assert.deepEqual(wrong(['Sonnenblumenol', 'Weizenrnehl', 'Traubenzuoker'], 'halal', 'de'), []);
  assert.deepEqual(wrong(['biatko sojowe', 'mąka pszenna, cukler'], 'halal', 'pl'), []);
  assert.deepEqual(wrong(['gelatlne', 'gelatme', 'mono- and diglycerldes'], 'doubtful'), []);
  assert.deepEqual(wrong(['Schweineflelsch', 'Schwelneschmalz'], 'haram', 'de'), []);
});

test('a short word that may say pork is a question, not an answer', () => {
  const [found] = engine.judgeText('1ard', 'en', { photo: true });
  assert.equal(found.status, 'doubtful');
  assert.match(found.why, /may say .lard./i);
});

test('a guess stays a guess when more words on the line are misread', () => {
  const [found] = engine.judgeText('nasiona inu 2 nasiona sezamu tuszczonego', 'pl', { photo: true });
  assert.notEqual(found.status, 'haram', found.why);
  assert.equal(engine.judgeText('Schwelnefett, tuszczonego', 'de', { photo: true })[0].status, 'haram', 'a long word is no guess');
});

test('E-numbers with a letter for a digit are read', () => {
  assert.deepEqual(wrong(['E47l', 'E 47I, sugar', 'EI20'], 'doubtful'), []);
  assert.deepEqual(wrong(['E33O', 'E3OO', 'E 4Z1'], 'halal'), []);
});

test('Chinese and Japanese characters that look alike are the same', () => {
  assert.deepEqual(wrong(['加エデンプン', '砂糖、食塩、ココアバタ一', 'バン粉'], 'halal', 'ja'), []);
  assert.deepEqual(wrong(['砂糖、ラ一ド', '豚肉エキス'], 'haram', 'ja'), []);
  assert.deepEqual(wrong(['砂糖、オレンジピール', 'オレンジビール'], 'halal', 'ja'), ['オレンジビール'], 'peel is peel, beer is beer');
});

test('look-alike characters never hide a dangerous word', () => {
  const status = (index) => data.groups[data.items[index][2]].status;
  const LOOKS = [['ー', '一'], ['エ', '工'], ['パ', 'バ'], ['バ', 'パ'], ['ポ', 'ボ'], ['ビ', 'ピ'], ['ッ', 'ツ'], ['カ', '力'], ['ロ', '口'], ['ハ', '八'], ['ニ', '二']];
  const bad = []; let tried = 0;
  for (const lang of ['ja', 'zh']) for (const [word, index] of Object.entries(data.names[lang])) {
    if (!['haram', 'doubtful'].includes(status(index)) || word.length < 2) continue;
    for (const [from, to] of LOOKS) if (word.includes(from)) { const text = word.replace(from, to); if (typed(text, lang) === 'halal') continue; tried += 1; if (photo(text, lang) === 'halal') bad.push(`${word} read as ${text}`); }
  }
  assert.ok(tried > 250, `only ${tried} tried`);
  assert.deepEqual(bad, []);
});

test('one wrong stroke in a Korean word is forgiven, but never hides a dangerous word', () => {
  assert.deepEqual(wrong(['설탕, 잠올레인유', '식물성유자, 정제소금'], 'halal', 'ko'), []);
  assert.deepEqual(wrong(['설탕, 젤라튠'], 'doubtful', 'ko'), []);
  assert.deepEqual(wrong(['설탕, 돼지기룸', '돼지고가'], 'haram', 'ko'), []);
  const status = (index) => data.groups[data.items[index][2]].status;
  const bad = []; let tried = 0;
  for (const [word, index] of Object.entries(data.names.ko)) {
    if (!['haram', 'doubtful'].includes(status(index)) || !/^[가-힣]{3,}$/.test(word)) continue;
    for (let i = 0; i < word.length; i += 1) for (const step of [588, -588, 28, -28, 1, -1]) { // the first, middle or last stroke group of a syllable
      const other = String.fromCharCode(word.charCodeAt(i) + step);
      if (!/[가-힣]/.test(other)) continue;
      const text = word.slice(0, i) + other + word.slice(i + 1);
      if (typed(text, 'ko') === 'halal') continue;
      tried += 1;
      if (photo(text, 'ko') === 'halal') bad.push(`${word} read as ${text}`);
    }
  }
  assert.ok(tried > 1000, `only ${tried} tried`);
  assert.deepEqual(bad, []);
});

test('typed text is taken as it is', () => {
  assert.equal(typed('citric acld'), 'doubtful');
  assert.equal(typed('wheatflour, Zyxamine'), 'doubtful');
});

test('a word that is nothing like an ingredient stays unknown', () => {
  assert.deepEqual(wrong(['Zyxamine', 'sugar, Qwertzol', 'Bogurtin'], 'doubtful'), []);
});

test('a misread never makes a dangerous ingredient look harmless', () => {
  const status = (index) => data.groups[data.items[index][2]].status;
  const LOOKS = [['l', 'i'], ['i', 'l'], ['e', 'c'], ['c', 'e'], ['o', '0'], ['rn', 'm'], ['m', 'rn'], ['n', 'u'], ['u', 'n'], ['a', 'o'], ['o', 'a'], ['h', 'b'], ['t', 'f'], ['f', 't'], ['g', 'q'], ['v', 'y'], ['r', 't'], ['s', '5'], ['l', '1'], ['ł', 't'], ['ş', 's'], ['ı', 'i'], ['d', 'cl']];
  let tried = 0; const bad = [];
  for (const lang of ['en', 'de', 'fr', 'es', 'it', 'nl', 'pl', 'tr', 'id', 'pt', 'sv']) {
    const known = data.names[lang]; const safe = (word) => known[word] !== undefined && ['ok', 'note'].includes(status(known[word]));
    for (const [word, index] of Object.entries(known)) {
      if (word.includes(' ') || word.length < 4 || !['haram', 'doubtful'].includes(status(index))) continue;
      const damaged = new Set(LOOKS.flatMap(([from, to]) => { const at = word.indexOf(from); return at < 0 ? [] : [word.slice(0, at) + to + word.slice(at + from.length)]; }));
      for (let i = 0; i < word.length; i += 3) damaged.add(word.slice(0, i) + word.slice(i + 1)); // a letter that was not seen
      for (const text of damaged) {
        if (safe(normalize(text)) || typed(text, lang) === 'halal') continue; // really is another word
        tried += 1;
        if (photo(text, lang) === 'halal') bad.push(`${lang} ${word} read as ${text}`);
      }
    }
  }
  assert.ok(tried > 5000, `only ${tried} tried`);
  assert.deepEqual(bad, []);
});
