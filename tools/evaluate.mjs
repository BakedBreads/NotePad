// Runs the checker over real products and looks for mistakes.
//   npm run evaluate            use the saved sample (tests/fixtures/products.json)
//   npm run evaluate -- --fetch download a new sample first (about 90 seconds)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { readProduct } from '../app/js/check.js';
import { kindsOf } from '../app/js/products.js';

const at = (path) => new URL(path, import.meta.url);
const sampleFile = at('../tests/fixtures/products.json');
const FIELDS = 'code,product_name,product_name_en,brands,lang,ingredients_text,ingredients_text_en,labels_tags,ingredients_tags,countries_tags,categories_tags,nutriments';

// The database allows 10 searches a minute.
const SEARCHES = [
  ['halal-label', 'labels_tags=en:halal'], ['halal-malaysia', 'labels_tags=en:halal&countries_tags=en:malaysia'], ['halal-indonesia', 'countries_tags=en:indonesia'],
  ['pork', 'ingredients_tags=en:pork-meat'], ['pork-fat', 'ingredients_tags=en:lard'], ['wine', 'ingredients_tags=en:wine'], ['spirits', 'ingredients_tags=en:rum'],
  ['gelatine', 'ingredients_tags=en:e428'], ['usa', 'countries_tags=en:united-states'], ['uk', 'countries_tags=en:united-kingdom'],
  ['germany', 'countries_tags=en:germany'], ['korea', 'countries_tags=en:south-korea'], ['japan', 'countries_tags=en:japan'], ['france', 'countries_tags=en:france'], ['turkey', 'countries_tags=en:turkey'],
  // the same danger in the languages people meet in shops
  ...['germany', 'spain', 'italy', 'poland', 'sweden', 'netherlands', 'portugal', 'south-korea', 'japan', 'thailand', 'vietnam', 'china', 'russia', 'czech-republic', 'hungary', 'romania', 'denmark', 'finland', 'greece', 'croatia', 'bulgaria', 'norway']
    .map((country) => [`pork-${country}`, `ingredients_tags=en:pork-meat&countries_tags=en:${country}`]),
  // products whose ingredients look harmless: what they are is the problem
  ...['beers', 'wines', 'ciders', 'liqueurs', 'cocktails', 'non-alcoholic-beers', 'hams']
    .map((category) => [`is-${category}`, `categories_tags=en:${category}&states_tags=en:ingredients-completed`]),
  ...['united-states', 'united-kingdom', 'france', 'germany', 'netherlands', 'italy']
    .map((country) => [`is-cheese-${country}`, `categories_tags=en:cheeses&countries_tags=en:${country}&states_tags=en:ingredients-completed`]),
];
// The only categories the app looks at.
const CATEGORY = /^en:(alcoholic-beverages|non-alcoholic-(?!beverages).+|cheeses|pork|hams|meats-and-their-products|meat-alternatives|cheese-substitutes)$/;

// A second opinion that shares no code with the checker.
const PORK = /(?<![\p{L}])(pork|porcine|lard|bacon|pancetta|prosciutto|jambon|porc|lardons?|saindoux|schweine?\p{L}*|speck|cerdo|tocino|jam[oó]n|suino|maiale|strutto|varkens?\p{L}*|domuz|wieprz\p{L}*|fläsk\p{L}*|griskött|svin\p{L}*|flæsk\p{L}*|sian\p{L}*|porco|suín\p{L}|vepř\p{L}*|sertés\p{L}*|свин\p{L}*|χοιρ\p{L}*)(?![\p{L}])|돼지|돈지|돈육|豚|ポーク|ラード|猪|豬|หมู/iu;
const DRINK = /(?<![\p{L}])(wine|rum|brandy|whisky|whiskey|beer|vin blanc|vin rouge|rhum|wei(ß|ss)wein|rotwein|vino|cognac|liqueur|mirin|sake)(?![\p{L}])|みりん|清酒|料理酒|맛술|미림|料酒/iu;
const EXCUSED = /(sans|without|no|non|free of|free from|contains no|ohne|kein|sin|senza)\s+(added\s+)?(pork|porc|lard|wine|alcohol|cerdo|schwein)|(wine|vin|vino|wein|cider|sherry|rice wine)\s*-?\s*(vinegar|essig)|vinaigre de vin|aceto di vino|vinagre de vino|(rum|wine|beer|brandy|bacon|cognac|whisky)\s*(natural |artificial )?-?(flavou?r|aroma|taste)|(ar[oô]me|aroma|sabor|gout|goût)\w*\s+(naturel )?(de |di |a |à )?(rhum|rum|bacon|vin)|lard-?free|bacon flavou?r/ig;

const tagsSay = (product, pattern) => (product.ingredients_tags ?? []).some((tag) => pattern.test(tag));

const extras = (product) => ({ categories: (product.categories_tags ?? []).filter((tag) => CATEGORY.test(tag)), alcohol: product.nutriments?.alcohol ?? null });

/** Keeps only what the check needs, plus what the second opinion says about it. */
function slim(kind, product) {
  const text = product.ingredients_text ?? '';
  const english = product.ingredients_text_en ?? '';
  const plain = `${text} ; ${english}`.replace(EXCUSED, ' ');
  return {
    code: product.code, kind, name: (product.product_name_en || product.product_name || '').slice(0, 60), lang: product.lang, text, english, ...extras(product),
    halal: (product.labels_tags ?? []).some((tag) => /halal/.test(tag) && !/non|not/.test(tag)),
    pork: PORK.test(plain) || tagsSay(product, /^en:(pork|bacon|ham|lard|pork-.*)$/),
    drink: DRINK.test(plain) || tagsSay(product, /^en:(wine|white-wine|red-wine|rum|beer|brandy|liqueur|whisky|mirin|sake)$/),
  };
}

const wait = (seconds) => new Promise((resolve) => { setTimeout(resolve, seconds * 1000); });

/** Adds products for every search that has none yet, so a busy server only costs a re-run. */
async function download() {
  const products = new Map((existsSync(sampleFile) ? JSON.parse(readFileSync(sampleFile, 'utf8')) : []).map((product) => [product.code, product]));
  const have = new Set([...products.values()].map((product) => product.kind));
  for (const [kind, query] of SEARCHES.filter(([name]) => !have.has(name))) {
    const url = `https://world.openfoodfacts.org/api/v2/search?${query}&fields=${FIELDS}&page_size=${/halal|pork/.test(kind) ? 60 : 45}&sort_by=unique_scans_n`;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const reply = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }).catch(() => ({ ok: false, status: 'no reply' }));
      const list = reply.ok ? (await reply.json()).products ?? [] : [];
      console.log(`${kind}: ${reply.status}, ${list.length}`);
      for (const product of list) if (product.ingredients_text && !products.has(product.code)) products.set(product.code, slim(kind, product));
      await wait(6.5);
      if (reply.ok) break;
    }
    writeFileSync(sampleFile, `[\n${[...products.values()].map((product) => JSON.stringify(product)).join(',\n')}\n]\n`);
  }
}

if (process.argv.includes('--fetch') || !existsSync(sampleFile)) await download();

// --- The report --------------------------------------------------------------------

const engine = createEngine(JSON.parse(readFileSync(at('../app/data/ingredients.json'), 'utf8')));
const sample = JSON.parse(readFileSync(sampleFile, 'utf8'));

const rows = sample.map((product) => {
  const read = readProduct({ ...product, kinds: kindsOf(product.categories), strength: product.alcohol }, engine);
  return { product, read, text: `${product.text} ; ${product.english}`, verdict: verdict(read, { complete: true }).verdict, pork: product.pork, drink: product.drink, halal: product.halal,
    itself: /^is-(beers|wines|ciders|liqueurs)$/.test(product.kind) || (product.alcohol > 0.5 && !/^is-/.test(product.kind)) };
});

const name = (row) => `${row.product.code} ${row.product.name.slice(0, 40)} [${row.product.lang}]`;
const around = (text, pattern) => { const hit = pattern.exec(text); return hit ? `…${text.slice(Math.max(0, hit.index - 30), hit.index + 45).replace(/\s+/g, ' ')}…` : '(database tag only)'; };
const show = (title, list, detail, most = 40) => { console.log(`\n${title}: ${list.length}`); for (const row of list.slice(0, most)) console.log(`  ${name(row)}  ${detail(row)}`); };

console.log(`${rows.length} products with ingredients`);
show('MUST BE 0  pork judged halal', rows.filter((row) => row.pork && row.verdict === 'halal'), (row) => around(row.text, PORK));
show('MUST BE 0  alcoholic drink judged halal', rows.filter((row) => row.drink && row.verdict === 'halal'), (row) => around(row.text, DRINK));
show('MUST BE 0  beer, wine, cider or spirits judged halal', rows.filter((row) => row.itself && row.verdict === 'halal'), (row) => `${row.product.alcohol ?? '?'}% ${row.text.slice(0, 80)}`);
show('Look at: cheese judged halal (should name a rennet that is not from calves)', rows.filter((row) => row.product.kind.startsWith('is-cheese') && row.verdict === 'halal'), (row) => row.text.replace(/\s+/g, ' ').slice(0, 130));
show('Look at: flagged only for what the product is', rows.filter((row) => row.verdict !== 'halal' && !row.product.kind.startsWith('is-') && verdict(row.read.filter((found) => !found.itself), { complete: true }).verdict === 'halal'), (row) => row.read.filter((found) => found.itself).map((found) => found.why).join(' '));
show('Look at: pork, but only doubtful', rows.filter((row) => row.pork && row.verdict === 'doubtful'), (row) => around(row.text, PORK));
show('Look at: drink, but only doubtful', rows.filter((row) => row.drink && row.verdict === 'doubtful'), (row) => around(row.text, DRINK), 25);
show('Look at: haram without the second opinion agreeing', rows.filter((row) => row.verdict === 'haram' && !row.pork && !row.drink), (row) => row.read.filter((found) => found.status === 'haram').map((found) => `"${found.original.slice(0, 50)}" ${found.group}`).join('; '));
show('Look at: halal label, judged haram', rows.filter((row) => row.halal && row.verdict === 'haram'), (row) => row.read.filter((found) => found.status === 'haram').map((found) => `"${found.original.slice(0, 50)}" ${found.group}`).join('; '));

const share = (list) => ['halal', 'doubtful', 'haram'].map((key) => `${key} ${Math.round((100 * list.filter((row) => row.verdict === key).length) / (list.length || 1))}%`).join(', ');
console.log('\nResults by group');
for (const [kind, list] of Object.entries(Object.groupBy(rows, (row) => row.product.kind))) console.log(`  ${kind.padEnd(16)} ${String(list.length).padStart(3)}  ${share(list)}`);

const all = rows.flatMap((row) => row.read);
const unknown = all.filter((found) => found.status === 'unknown');
console.log(`\n${all.length} ingredients, ${unknown.length} unknown (${((100 * unknown.length) / all.length).toFixed(1)}%); products needing the AIs: ${rows.filter((row) => row.read.some((found) => found.status === 'unknown')).length}`);
if (process.argv.includes('--unknown')) {
  const tally = Object.entries(Object.groupBy(unknown, (found) => found.original.toLowerCase())).map(([key, list]) => [key, list.length]).sort((a, b) => b[1] - a[1]);
  console.log(tally.slice(0, 220).map(([key, n]) => `${n}× ${key.slice(0, 60)}`).join(' | '));
}
