// Looks a barcode up in Open Food Facts, a free food database that anyone can
// edit. Its data can be wrong or old, so the app always says where it came from.
import { AppError, request } from './errors.js';

const FIELDS = ['code', 'product_name', 'product_name_en', 'brands', 'lang', 'ingredients_text', 'ingredients_text_en', 'labels_tags', 'categories_tags', 'nutriments', 'image_front_small_url', 'image_ingredients_url', 'last_modified_t'];
const HALAL = /(^|:)(.*-)?halal(-.*)?$/;
const NOT_HALAL = /non-halal|not-halal/;
const VEGAN = /(^|:)(vegan|certified-vegan|the-vegan-society|vegan-society|european-vegetarian-union-vegan)$/;

// The database files every product in a tree of categories, parents included.
const KINDS = [
  ['drink', /^en:alcoholic-beverages$/], ['alcohol-free', /^en:non-alcoholic-(?!beverages$)/], ['cheese', /^en:cheeses$/],
  ['pork', /^en:(pork|pork-and-its-products|hams|bacon)$/], ['meat', /^en:meats-and-their-products$/],
];
const NOT_MEAT = /^en:meat-(alternatives|analogues)$/;
export function kindsOf(categories = []) {
  const kinds = KINDS.filter(([, pattern]) => categories.some((tag) => pattern.test(tag))).map(([kind]) => kind);
  const wrong = new Set([
    ...(kinds.includes('alcohol-free') ? ['drink'] : []), // alcohol-free beer is filed under beer too
    ...(categories.some((tag) => NOT_MEAT.test(tag)) ? ['pork', 'meat'] : []), // and veggie burgers under meat
  ]);
  return kinds.filter((kind) => !wrong.has(kind));
}

// Some records hold a broken word instead of a list.
const listOf = (text) => (/^\s*(?:undefined|null|none|n\/?a|[-.]*)\s*$/i.test(text ?? '') ? '' : text.trim());

const empty = (code) => ({ found: false, code, name: '', brand: '', image: '', lang: '', text: '', english: '', labels: { halal: false, vegan: false }, kinds: [], strength: null, edited: null, photo: '' });

const ownPicture = (url) => (String(url ?? '').startsWith('https://images.openfoodfacts.org/') ? String(url) : '');

function toProduct(code, raw) {
  const labels = raw.labels_tags ?? [];
  return {
    found: true,
    code,
    name: (raw.product_name_en || raw.product_name || '').trim(),
    brand: (raw.brands ?? '').split(',')[0].trim(),
    image: ownPicture(raw.image_front_small_url),
    photo: ownPicture(raw.image_ingredients_url).replace(/\.\d+\.jpg$/, '.full.jpg'), // of the ingredient list, large enough to read
    lang: raw.lang ?? '',
    text: listOf(raw.ingredients_text),
    english: listOf(raw.ingredients_text_en),
    labels: {
      halal: labels.some((label) => HALAL.test(label) && !NOT_HALAL.test(label)),
      vegan: labels.some((label) => VEGAN.test(label)),
    },
    kinds: kindsOf(raw.categories_tags),
    strength: Number.isFinite(raw.nutriments?.alcohol) ? raw.nutriments.alcohol : null, // percent
    edited: raw.last_modified_t ? new Date(raw.last_modified_t * 1000) : null,
  };
}

export async function lookup(code, { fetch = globalThis.fetch.bind(globalThis), timeoutMs = 8000 } = {}) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS.join(',')}`;
  const { reply, text } = await request(fetch, url, {}, timeoutMs);
  let body;
  try {
    body = JSON.parse(text);
  } catch { /* an error page instead of data */ }
  if (reply.status === 404 || (body && body.status === 0)) return empty(code);
  if (!reply.ok || !body?.product) throw new AppError('busy', 'The food database is busy. Try again, or take a photo of the ingredients.');
  return toProduct(code, body.product);
}
