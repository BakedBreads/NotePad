import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sourcesIn } from '../app/js/sources.js';

const has = (text, source) => sourcesIn(text).has(source);

test('finds what an ingredient is made from', () => {
  assert.ok(has('E471 (vegetable origin)', 'plant'));
  assert.ok(has('soya lecithin', 'plant'));
  assert.ok(has('Fish Gelatine', 'fish'));
  assert.ok(has('microbial rennet', 'microbe'));
  assert.ok(has('halal beef', 'halal'));
  assert.ok(has('vegan cheese', 'vegan'));
  assert.ok(has('turkey ham', 'othermeat'));
  assert.ok(has('mono- and diglycerides (of animal origin)', 'animal'));
});

test('finds it in other languages and scripts', () => {
  assert.ok(has('émulsifiant (végétal)', 'plant'));
  assert.ok(has('Emulgator, pflanzlich', 'plant'));
  assert.ok(has('유화제(대두)', 'plant'));
  assert.ok(has('ゼラチン（魚由来）', 'fish'));
  assert.ok(has('할랄 소고기', 'halal'));
  assert.ok(has('グリセリン脂肪酸エステル（植物由来）', 'plant'));
});

test('is not fooled by words inside other words', () => {
  assert.equal(has('eggplant', 'plant'), false);
  assert.equal(has('selfish', 'fish'), false);
  assert.equal(has('plain gelatine', 'plant'), false);
  assert.equal(has('peanut', 'plant'), false);
});

test('"non-animal" is not an animal source', () => {
  assert.equal(has('non-animal rennet', 'animal'), false);
  assert.ok(has('non-animal rennet', 'microbe'));
  assert.equal(has('not of animal origin', 'animal'), false);
});

test('short words from one language do not settle a doubt in another', () => {
  assert.equal(has('gelatine, ca. 5%', 'fish'), false);
  assert.equal(has('gelatina cod. E441', 'fish'), false);
  assert.equal(has('ham, vit. C', 'othermeat'), false);
  assert.equal(has('ham (Peru)', 'othermeat'), false);
  assert.ok(has('gelatin cá', 'fish'));
});
