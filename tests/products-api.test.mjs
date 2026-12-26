import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lookup } from '../app/js/products.js';

const saved = (name) => readFileSync(new URL(`./fixtures/off-${name}.json`, import.meta.url), 'utf8');
const replies = (body, status = 200) => async () => new Response(body, { status });

test('a known product comes back with its name, picture and ingredients', async () => {
  const product = await lookup('3017620422003', { fetch: replies(saved('3017620422003')) });
  assert.equal(product.found, true);
  assert.equal(product.name, 'Nutella');
  assert.match(product.image, /^https:\/\/images\.openfoodfacts\.org\//);
  assert.match(product.text, /sug/i);
  assert.ok(product.edited instanceof Date);
});

test('asks the food database for exactly this barcode', async () => {
  let asked;
  await lookup('3017620422003', { fetch: async (url) => { asked = String(url); return new Response(saved('3017620422003')); } });
  assert.match(asked, /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/3017620422003\.json\?fields=/);
});

test('keeps the original text and its language next to the English', async () => {
  const product = await lookup('4001686301265', { fetch: replies(saved('4001686301265')) });
  assert.equal(product.lang, 'it');
  assert.match(product.text, /gelatine/);
  assert.match(product.english, /glucose syrup/);
});

test('a barcode nobody has added is not found', async () => {
  assert.equal((await lookup('7350000000014', { fetch: replies(saved('unknown'), 404) })).found, false);
  assert.equal((await lookup('7350000000014', { fetch: replies('{"status":0}') })).found, false);
});

test('a product without ingredients says so', async () => {
  const product = await lookup('4902777323176', { fetch: replies(saved('4902777323176')) });
  assert.equal(product.found, true);
  assert.equal(product.text, '');
});

test('reads halal and vegan labels', async () => {
  const body = JSON.stringify({ status: 1, product: { code: '1', product_name: 'x', labels_tags: ['en:halal', 'en:vegan'] } });
  assert.deepEqual((await lookup('1', { fetch: replies(body) })).labels, { halal: true, vegan: true });
});

test('ignores pictures that are not from the food database', async () => {
  const body = JSON.stringify({ status: 1, product: { code: '1', product_name: 'x', image_front_small_url: 'https://evil.example/x.jpg' } });
  assert.equal((await lookup('1', { fetch: replies(body) })).image, '');
});

test('no signal, a slow reply and a busy server each say what is wrong', async () => {
  await assert.rejects(lookup('1', { fetch: async () => { throw new TypeError('Failed to fetch'); } }), { kind: 'offline' });
  const never = (url, { signal }) => new Promise((resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); });
  await assert.rejects(lookup('1', { fetch: never, timeoutMs: 20 }), { kind: 'offline' });
  await assert.rejects(lookup('1', { fetch: replies('nope', 503) }), { kind: 'busy' });
  await assert.rejects(lookup('1', { fetch: replies('<html>') }), { kind: 'busy' });
});

test('reads what kind of product it is, and how strong it is', async () => {
  const kind = async (categories, alcohol) => { const { kinds, strength } = await lookup('1', { fetch: replies(JSON.stringify({ status: 1, product: { product_name: 'x', categories_tags: categories, nutriments: alcohol === undefined ? {} : { alcohol } } })) }); return [kinds, strength]; };
  assert.deepEqual(await kind(['en:beverages', 'en:alcoholic-beverages', 'en:beers'], 5), [['drink'], 5]);
  assert.deepEqual(await kind(['en:alcoholic-beverages', 'en:beers', 'en:non-alcoholic-beers'], 0), [['alcohol-free'], 0]);
  assert.deepEqual(await kind(['en:beverages', 'en:non-alcoholic-beverages', 'en:sodas']), [[], null]);
  assert.deepEqual(await kind(['en:dairies', 'en:cheeses', 'en:goudas']), [['cheese'], null]);
  assert.deepEqual(await kind(['en:meats-and-their-products', 'en:hams']), [['pork', 'meat'], null]);
  assert.deepEqual(await kind(['en:meats-and-their-products', 'en:meats', 'en:meat-alternatives']), [[], null], 'veggie burgers are filed under meat too');
  assert.deepEqual(await kind(undefined, 'oops'), [[], null]);
});
