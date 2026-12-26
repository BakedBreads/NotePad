// Looks a barcode up in Open Food Facts, a free food database that anyone can
// edit. Its data can be wrong or old, so the app always says where it came from.
import { AppError, request } from './errors.js';

const FIELDS = ['code', 'product_name', 'product_name_en', 'brands', 'lang', 'ingredients_text', 'ingredients_text_en', 'labels_tags', 'image_front_small_url', 'last_modified_t'];
const HALAL = /(^|:)(.*-)?halal(-.*)?$/;
const NOT_HALAL = /non-halal|not-halal/;
const VEGAN = /(^|:)(vegan|certified-vegan|the-vegan-society|vegan-society|european-vegetarian-union-vegan)$/;

const empty = (code) => ({ found: false, code, name: '', brand: '', image: '', lang: '', text: '', english: '', labels: { halal: false, vegan: false }, edited: null });

function toProduct(code, raw) {
  const labels = raw.labels_tags ?? [];
  const image = String(raw.image_front_small_url ?? '');
  return {
    found: true,
    code,
    name: (raw.product_name_en || raw.product_name || '').trim(),
    brand: (raw.brands ?? '').split(',')[0].trim(),
    image: image.startsWith('https://images.openfoodfacts.org/') ? image : '',
    lang: raw.lang ?? '',
    text: (raw.ingredients_text ?? '').trim(),
    english: (raw.ingredients_text_en ?? '').trim(),
    labels: {
      halal: labels.some((label) => HALAL.test(label) && !NOT_HALAL.test(label)),
      vegan: labels.some((label) => VEGAN.test(label)),
    },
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
