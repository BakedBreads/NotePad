// What a product is matters as much as what is in it. Beer lists only water,
// malt, hops and yeast, and cheese rarely names its rennet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { checkBarcode, checkPhotos } from '../app/js/check.js';

const engine = createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8')));

const scan = (product) => checkBarcode('123', {
  engine, settings: {}, ai: {},
  products: { lookup: async (code) => ({ found: true, code, name: '', brand: '', image: '', lang: 'en', text: '', english: '', labels: { halal: false, vegan: false }, edited: null, kinds: [], strength: null, ...product }) },
});
const photograph = (label) => checkPhotos([{ mime: 'image/jpeg', base64: 'QUJD' }], {
  engine, settings: { keys: { google: 'g' } },
  ai: { readLabel: async () => ({ found: 'ingredients', complete: true, language: 'en', product: '', items: [], warnings: [], halalLogo: '', veganLogo: false, drink: false, strength: null, model: 'Gemini', ...label }) },
});
const answer = (result) => (result.status === 'done' ? verdict(result.findings, { complete: result.complete }) : { verdict: result.status });
const outcome = async (result) => answer(await result).verdict;
const item = (original, opinion = 'halal', why = 'Gemini reason') => ({ original, english: original, opinion, why });

test('beer, cider and wine are haram, although every ingredient is harmless', async () => {
  assert.equal(await outcome(scan({ name: 'Pale Ale', text: 'Water, malted barley, hops, yeast', kinds: ['drink'], strength: 4.5 })), 'haram');
  assert.equal(await outcome(scan({ name: 'Orchard', text: 'Apple juice, sugar, yeast, preservative: sulphites', kinds: ['drink'] })), 'haram');
  const wine = answer(await scan({ name: 'Rioja', text: 'Grapes, preservative (sulphites)', kinds: ['drink'], strength: 13 }));
  assert.equal(wine.verdict, 'haram');
  assert.equal(wine.headline, 'This is an alcoholic drink (13%).');
});

test('an alcoholic drink needs no ingredient list to be haram', async () => {
  assert.equal(await outcome(scan({ name: 'Draught Stout', kinds: ['drink'], strength: 4.2 })), 'haram');
  assert.equal(await outcome(scan({ name: 'Orange juice' })), 'no_ingredients');
});

test('alcohol-free beer is doubtful, and so is a food with some alcohol in it', async () => {
  assert.equal(await outcome(scan({ name: 'Lager 0.0', text: 'Water, barley malt', kinds: ['alcohol-free'], strength: 0 })), 'doubtful');
  // a real record: the first ingredient of an alcohol-free beer is "beer"
  assert.equal(await outcome(scan({ name: 'Biere blonde sans alcool', lang: 'fr', text: "Bière (eau, malt d'orge, houblon), sirop de glucose-fructose", kinds: ['alcohol-free'] })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Bière sans alcool', lang: 'fr', text: "Bière (eau, malt d'orge, houblon), arômes" })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Rich fruit cake', text: 'Wheat flour, raisins, sugar', strength: 1.2 })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Fruit cake', text: 'Wheat flour, raisins, sugar', strength: 0 })), 'halal');
});

test('water, malt and hops are never halal, even when nothing says it is beer', () => {
  for (const [text, lang] of [['Water, malted barley, hops, yeast', 'en'], ['Wasser, Gerstenmalz, Hopfen', 'de'], ['Eau, malt d’orge, houblon', 'fr'], ['вода, солод, хмель', 'ru'], ['agua, malta de cebada, lúpulo', 'es'], ['정제수, 맥아, 호프', 'ko'], ['水, 麦芽, ホップ', 'ja'], ['水、麦芽、啤酒花', 'zh']]) {
    assert.equal(verdict(engine.judgeText(text, lang), { complete: true }).verdict, 'doubtful', text);
  }
});

test('a name that says beer, wine or pork is not ignored', async () => {
  const plain = { text: 'Water, barley malt, yeast' };
  for (const [name, lang] of [['Craft Beer', 'en'], ['Dunkles Bier', 'de'], ['Vin rouge', 'fr'], ['Ham slices', 'en'], ['Bacon', 'en'], ['Pork pie', 'en'], ['Jambon blanc', 'fr'], ['맥주', 'ko'], ['삼겹살', 'ko']]) {
    assert.equal(await outcome(scan({ ...plain, name, lang })), 'doubtful', name);
  }
  assert.match(answer(await scan({ ...plain, name: 'Ham slices' })).headline, /name says .*ham/i);
});

test('names that only look dangerous change nothing', async () => {
  for (const [name, lang] of [['Ginger Beer', 'en'], ['Root Beer', 'en'], ['Hamburger Buns', 'en'], ['Red Wine Vinegar', 'en'], ['Vegan Ham', 'en'], ['Pork Free Snack', 'en'], ['Graham Crackers', 'en'], ['Cheese Flavour Puffs', 'en'], ['Shampoo', 'en'],
    ['Ham Ayçiçek Yağı', 'tr'], ['칠성사이다', 'ko'], ['三ツ矢サイダー', 'ja'], ['Port Salut', 'fr'], ['Vinamilk', 'vi'], ['Butter Beans', 'en'], ['Sauerkraut', 'de']]) {
    assert.equal(await outcome(scan({ name, lang, text: 'sugar, salt' })), 'halal', name);
  }
  for (const [name, lang] of [['Peppa Pig Yogurt', 'en'], ['Percy Pig', 'en'], ['Gin Gins', 'en'], ['Bourbon Creams', 'en'], ['Pudding Bourbon-Vanille', 'de'], ['돼지바', 'ko'], ['Port Royal Plantain Chips', 'en'], ['Cheese Puffs', 'en'], ['Mac & Cheese', 'en'], ['Bourbon Vanillezucker', 'de'], ['Apfel-Kirsch Saft', 'en'], ["Boar's Head Sauerkraut", 'en'], ['Seasoned Coating Mix For Pork', 'en'], ['Red wine vinegar, red wine', 'en'], ['Butter Schmalz', 'de']]) {
    assert.equal(await outcome(scan({ name, lang, text: 'corn, sugar, milk, salt' })), 'halal', name);
  }
});

test('the reason quotes the word on the pack and says what it means', async () => {
  const why = async (name, lang) => (await scan({ name, lang, text: 'sugar, salt' })).findings[0].why;
  assert.equal(await why('Bacon Crunch', 'en'), 'The name says “bacon”, but the ingredient list names no pork.');
  assert.equal(await why('Spam', 'en'), 'The name says “spam”, but the ingredient list names no pork.');
  assert.equal(await why('Schinken Snack', 'de'), 'The name says “schinken” (ham), but the ingredient list names no pork.');
  assert.equal(await why('Ovenpasta ham', 'nl'), 'The name says “ham”, but the ingredient list names no pork.');
  assert.equal(await why('Dunkles Bier', 'de'), 'The name says “bier” (beer). If this is an alcoholic drink, it is haram.');
});

test('cheese is doubtful even when the list leaves the rennet out', async () => {
  assert.equal(await outcome(scan({ name: 'Gouda', text: 'Milk, salt, starter cultures', kinds: ['cheese'] })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Mild Cheddar', text: 'Milk, salt, starter cultures' })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Mild Cheddar', text: 'Milk, salt, starter cultures, vegetarian rennet', kinds: ['cheese'] })), 'halal');
  assert.equal(await outcome(scan({ name: 'Mild Cheddar', text: 'Milk, salt, microbial enzymes', kinds: ['cheese'] })), 'halal');
  assert.equal(await outcome(scan({ name: 'Vegan block', text: 'Water, coconut oil, salt', kinds: ['cheese'] })), 'halal', 'no milk, so no rennet');
});

test('a meat product whose list names no meat is doubtful', async () => {
  assert.equal(await outcome(scan({ name: 'Traditional slices', text: 'Salt, sugar, water', kinds: ['meat'] })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Traditional slices', text: 'Salt, sugar, water', kinds: ['pork', 'meat'] })), 'doubtful');
  const beef = await scan({ name: 'Slices', text: 'Beef, salt', kinds: ['meat'] });
  assert.equal(beef.findings.length, 2, 'nothing is added when the list already names the meat');
});

test('bacon and ham that list only the curing salts are haram', async () => {
  // real American packs: the list starts after the meat itself
  assert.equal(await outcome(scan({ name: 'Sliced Bacon', text: 'Cured with: water, salt, sugar, sodium phosphates, sodium erythorbate, sodium nitrite.' })), 'haram');
  assert.equal(await outcome(scan({ name: 'Cooked Ham', text: 'Cured with water, salt, dextrose', kinds: ['pork', 'meat'] })), 'haram');
  assert.equal(await outcome(scan({ name: 'Uncured Bacon', text: 'Water, sea salt, celery powder' })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Turkey Bacon', text: 'Cured with: water, salt, sodium nitrite' })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Deli slices', text: 'Water, salt, sodium nitrite' })), 'doubtful', 'curing salt, but no meat named');
  assert.equal(await outcome(scan({ name: 'Vegan bacon', text: 'Water, soy protein, salt', kinds: [] })), 'halal');
});

test('the database files tofu, veggie burgers and fish under meat, which changes nothing', async () => {
  assert.equal(await outcome(scan({ name: 'Tofu, firm', text: 'Water, organic soybeans, calcium sulfate', kinds: ['meat'] })), 'halal');
  assert.equal(await outcome(scan({ name: 'Salmon burgers', text: 'Salmon, salt, lemon juice', kinds: ['meat'] })), 'halal');
  assert.equal(await outcome(scan({ name: 'Rillettes de lieu jaune', lang: 'fr', text: 'Lieu jaune (poisson), sel, huile de tournesol' })), 'halal');
  assert.equal(await outcome(scan({ name: 'Chicken breast portions', text: 'Water, salt, sodium phosphates', kinds: ['meat'] })), 'doubtful');
});

test('halal meat stays halal, whatever shelf the database puts it on', async () => {
  assert.equal(await outcome(scan({ name: '10 Steaks Hachés Halal', lang: 'fr', text: "100% pure viande bovine halal d'origine française", kinds: ['meat'] })), 'halal');
});

test('a drink that is called beer and has hops is beer', async () => {
  assert.equal(await outcome(scan({ name: 'Bière ambrée', lang: 'fr', text: "Eau, malt d'orge, houblon, levure" })), 'haram');
  assert.equal(await outcome(scan({ name: 'Bière sans alcool', lang: 'fr', text: "Eau, malt d'orge, houblon, levure" })), 'doubtful');
  assert.equal(await outcome(scan({ name: 'Malzgetränk', lang: 'de', text: 'Wasser, Gerstenmalz, Hopfen' })), 'doubtful');
});

test('a mixer or a root beer on the wrong shelf is not an alcoholic drink', async () => {
  const mixer = answer(await scan({ name: 'Dirty Martini Mix', text: 'Water, salt, olive juice', kinds: ['drink'] }));
  assert.equal(mixer.verdict, 'doubtful');
  assert.match(mixer.headline, /food database files this under alcoholic drinks/i);
  assert.equal(await outcome(scan({ name: 'Dirty Martini Mix', text: 'Vodka, water', kinds: ['drink'] })), 'haram');
  assert.equal(await outcome(scan({ name: 'Ready to drink martini mix', text: 'Water, salt', kinds: ['drink'], strength: 12 })), 'haram');
  assert.equal(await outcome(scan({ name: 'Root Beer', text: 'Carbonated water, sugar', kinds: ['alcohol-free'] })), 'halal');
  assert.equal(await outcome(scan({ name: 'Kola Champagne Soda', text: 'Carbonated water, sugar' })), 'halal');
});

test('the strength is shown with one decimal', async () => {
  assert.equal(answer(await scan({ name: 'Pils', kinds: ['drink'], strength: 4.199999809265137 })).headline, 'This is an alcoholic drink (4.2%).');
});

test('a trace of alcohol from vinegar is not worth a warning', async () => {
  assert.equal(await outcome(scan({ name: 'Ketchup', text: 'Tomatoes, sugar, salt', strength: 0.004 })), 'halal');
  assert.equal(await outcome(scan({ name: 'Gherkins', text: 'Cucumbers, spirit vinegar, salt', strength: 6 })), 'halal', 'the 6 is the strength of the vinegar');
});

test('plain pork without an ingredient list is haram', async () => {
  assert.equal(await outcome(scan({ name: 'Pork chops', kinds: ['pork', 'meat'] })), 'haram');
  assert.equal(await outcome(scan({ name: 'Turkey ham', kinds: ['pork', 'meat'] })), 'no_ingredients', 'the database files turkey ham under ham');
});

test('Gemini seeing an alcoholic drink is enough, with or without an ingredient list', async () => {
  const malt = [item('Water'), item('Barley malt'), item('Yeast')];
  assert.equal(await outcome(photograph({ product: 'Golden', items: malt, drink: true, strength: 5 })), 'haram');
  assert.equal(await outcome(photograph({ product: 'Golden', found: 'no_ingredients', drink: true })), 'haram');
  assert.equal(await outcome(photograph({ product: 'Rich fruit cake', items: [item('Wheat flour'), item('Raisins')], strength: 1.5 })), 'doubtful');
  assert.equal(await outcome(photograph({ product: 'Bread', items: [item('Wheat flour'), item('Yeast')] })), 'halal');
});

test('when Gemini calls something haram that the list has as fine, it is doubtful', async () => {
  const result = await photograph({ product: 'Stew', items: [item('Water'), item('Potatoes', 'haram', 'Cooked in pork fat.')] });
  assert.equal(answer(result).verdict, 'doubtful');
  assert.match(answer(result).headline, /Gemini says .*haram.*Cooked in pork fat/);
  assert.equal(await outcome(photograph({ product: 'Stew', items: [item('Water'), item('Potatoes', 'doubtful')] })), 'halal', 'only "haram" is worth stopping for');
});
