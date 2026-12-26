// 2,000 real products from 22 countries (Open Food Facts, Open Database
// Licence). `pork` and `drink` come from a separate word search and from the
// database's own tags, not from the checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { readProduct } from '../app/js/check.js';
import { kindsOf } from '../app/js/products.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const engine = createEngine(read('../app/data/ingredients.json'));
const products = read('./fixtures/products.json').map((product) => {
  const findings = readProduct({ ...product, kinds: kindsOf(product.categories), strength: product.alcohol }, engine);
  return { ...product, answer: verdict(findings, { complete: true }).verdict };
});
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

test('beer, wine, cider and spirits are haram, although their ingredients look harmless', () => {
  const alcoholFree = (product) => (product.categories ?? []).some((tag) => /^en:non-alcoholic-/.test(tag));
  const drinks = products.filter((product) => /^is-(beers|wines|ciders|liqueurs)$/.test(product.kind) && !alcoholFree(product) && !/0[.,]0|sans alcool|d[ée]salcoolis|alkoholfrei|alcohol.free|alcoholvrij|sin alcohol/i.test(`${product.name} ${product.text}`));
  assert.ok(drinks.length > 150);
  assert.deepEqual(named(drinks.filter((product) => product.answer !== 'haram')), []);
});

test('ham without a word about pork in its list is never halal', () => {
  assert.deepEqual(named(products.filter((product) => product.kind === 'is-hams' && product.answer === 'halal')), []);
});

test('a cheese is only halal when its list names a rennet that is not from calves, or no milk', () => {
  const halal = products.filter((product) => product.kind.startsWith('is-cheese') && product.answer === 'halal');
  const explained = /microb|mikrob|vegetar|vegetab|v[ée]g[ée]t|plant|non.animal|coconut|kokos|almond/i;
  assert.deepEqual(named(halal.filter((product) => !explained.test(`${product.name} ${product.text} ${product.english}`))), []);
});

test('real products that were once judged wrong stay right', () => {
  const wrong = read('./fixtures/tricky.json').filter((product) => verdict(readProduct(product, engine), { complete: true }).verdict === product.never);
  assert.deepEqual(wrong.map((product) => `${product.code} ${product.name} must not be ${product.never}`), []);
});
