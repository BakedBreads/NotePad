// 1,500 real products from 22 countries (Open Food Facts, Open Database
// Licence). `pork` and `drink` come from a separate word search and from the
// database's own tags, not from the checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { readProduct } from '../app/js/check.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const engine = createEngine(read('../app/data/ingredients.json'));
const products = read('./fixtures/products.json').map((product) => ({ ...product, answer: verdict(readProduct(product, engine).findings, { complete: true }).verdict }));
const named = (list) => list.map((product) => `${product.code} ${product.name} [${product.lang}]`);

test('the sample is large enough to mean something', () => {
  assert.ok(products.length > 1400);
  assert.ok(products.filter((product) => product.pork).length > 900);
  assert.ok(new Set(products.map((product) => product.lang)).size >= 20);
});

test('no real product with pork is ever halal', () => {
  assert.deepEqual(named(products.filter((product) => product.pork && product.answer === 'halal')), []);
});

test('no real product with an alcoholic drink is ever halal', () => {
  assert.deepEqual(named(products.filter((product) => product.drink && product.answer === 'halal')), []);
});

test('pork is called haram, apart from turkey ham, bacon flavour and the like', () => {
  const pork = products.filter((product) => product.pork);
  const share = pork.filter((product) => product.answer === 'haram').length / pork.length;
  assert.ok(share > 0.99, `${(share * 100).toFixed(1)}%`);
});

test('no product with a halal label is called haram', () => {
  assert.deepEqual(named(products.filter((product) => product.halal && product.answer === 'haram')), []);
});

test('ordinary products are not all yellow', () => {
  const uk = products.filter((product) => product.kind === 'uk');
  assert.ok(uk.filter((product) => product.answer === 'halal').length / uk.length > 0.6);
});
