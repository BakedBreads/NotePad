import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, fold, hasNoSpaces } from '../app/js/words.js';

test('normalize lowers case, drops punctuation and joins spaces', () => {
  assert.equal(normalize('  Mono- and  Di-glycerides* (E471), 2%'), 'mono and di glycerides e471 2');
  assert.equal(normalize("Cera d’api"), 'cera d api');
  assert.equal(normalize('ＷＨＥＹ　Powder'), 'whey powder');
});

test('normalize keeps every script readable', () => {
  assert.equal(normalize('돼지고기(국산)'), '돼지고기 국산');
  assert.equal(normalize('ゼラチン・豚由来'), 'ゼラチン 豚由来');
  assert.equal(normalize('น้ำมันหมู'), 'น้ำมันหมู'.normalize('NFKC'));
  assert.equal(normalize('जिलेटिन'), 'जिलेटिन');
});

test('fold removes accents from Latin and Greek but leaves other scripts alone', () => {
  assert.equal(fold('jamón'), 'jamon');
  assert.equal(fold('ζελατίνη'), 'ζελατινη');
  assert.equal(fold('돼지고기'), '돼지고기');
  assert.equal(fold('น้ำมันหมู'), 'น้ำมันหมู');
  assert.equal(fold('ゼラチン'), 'ゼラチン');
});

test('hasNoSpaces spots scripts written without spaces between words', () => {
  for (const text of ['豚肉', '돼지고기', '猪油', 'น้ำมันหมู']) assert.equal(hasNoSpaces(text), true, text);
  for (const text of ['pork fat', 'свинина', 'لحم الخنزير', 'gelatina']) assert.equal(hasNoSpaces(text), false, text);
});
