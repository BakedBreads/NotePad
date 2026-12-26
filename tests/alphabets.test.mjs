import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ALPHABETS, likelyAlphabets } from '../app/js/alphabets.js';

test('the phone\'s language and place say which letters to expect', () => {
  assert.deepEqual(likelyAlphabets({ languages: ['ko-KR', 'en'], zone: 'Asia/Seoul' }), ['korean']);
  assert.deepEqual(likelyAlphabets({ languages: ['en-US'], zone: 'Asia/Seoul' }), ['korean'], 'an English phone in Korea');
  assert.deepEqual(likelyAlphabets({ languages: ['ar', 'fr'], zone: 'Asia/Bangkok' }), ['arabic', 'thai']);
  assert.deepEqual(likelyAlphabets({ languages: ['en-GB', 'id'], zone: 'Europe/London' }), []);
  assert.deepEqual(likelyAlphabets({ languages: ['zh-Hant-TW'], zone: 'Asia/Taipei' }), ['cjk']);
  assert.deepEqual(likelyAlphabets({ languages: ['en-US'], zone: 'Asia/Shanghai' }), ['cjk'], 'an English phone in China');
  assert.deepEqual(likelyAlphabets({ languages: ['vi'], zone: 'Asia/Ho_Chi_Minh' }), [], 'no model knows the Vietnamese marks');
  assert.deepEqual(likelyAlphabets({}), []);
});

test('the letters chosen last time come first', () => {
  assert.deepEqual(likelyAlphabets({ languages: ['ko'], zone: 'Asia/Seoul', last: 'thai' }), ['thai', 'korean']);
  assert.deepEqual(likelyAlphabets({ languages: ['ko'], zone: 'Asia/Seoul', last: 'korean' }), ['korean']);
  assert.deepEqual(likelyAlphabets({ languages: ['ko'], zone: 'Asia/Seoul', last: 'nonsense' }), ['korean']);
});

test('every alphabet has its files in the app', () => {
  for (const name of Object.keys(ALPHABETS)) {
    assert.ok(existsSync(new URL(`../app/reader/v1/${name}.onnx`, import.meta.url)), `${name}.onnx`);
    const letters = JSON.parse(readFileSync(new URL(`../app/reader/v1/${name}.json`, import.meta.url), 'utf8'));
    assert.ok(letters.length > 300 && letters.every((letter) => typeof letter === 'string' && letter), name);
  }
  const own = (name, letter) => assert.ok(JSON.parse(readFileSync(new URL(`../app/reader/v1/${name}.json`, import.meta.url), 'utf8')).includes(letter), `${name} has ${letter}`);
  for (const [name, letters] of [['latin', 'ßéğłøñ'], ['korean', '돼지젤라틴'], ['cjk', '豚酒猪ラード'], ['arabic', 'خنزير'], ['cyrillic', 'свинина'], ['thai', 'หมู'], ['greek', 'χοιρινό']]) for (const letter of letters) own(name, letter);
});
