// Everyday label wording. If one of these is unknown, a harmless product turns
// yellow for nothing. All of it was common among 140,000 real products.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../app/js/engine.js';
import { lookup } from '../app/js/products.js';

const engine = createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8')));
const worst = (text, lang) => { const found = engine.judgeText(text, lang); return ['haram', 'unknown', 'doubtful', 'note', 'ok'].find((status) => found.some((f) => f.status === status)) ?? 'nothing'; };
const not = (table, allowed) => Object.entries(table).flatMap(([lang, list]) => list.map((text) => [`${lang}: ${text}`, worst(text, lang)]).filter(([, status]) => !allowed.includes(status)));

test('everyday ingredients are known and harmless', () => {
  assert.deepEqual(not({
    en: ['canola', 'expeller pressed canola oil', 'cultured pasteurized milk', 'cultured pasteurized grade a nonfat milk', 'skim milk powder', 'nonfat milk solids', 'cultured skim milk', 'extractives of paprika', 'spice extractives', 'annatto extract (color)', 'annatto extract for color',
      'cultured wheat flour', 'cultured dextrose', 'cured with water', 'acidophilus', 'l. casei', 'bacillus coagulans', 'artificial and natural flavors', 'stevia extract', 'monk fruit', 'allulose', 'sodium caseinate (a milk derivative)', 'thiamine hydrochloride', 'acacia', 'autolyzed yeast', 'evaporated cane sugar',
      'cultured celery powder', 'sweet cream', 'tamarind extract', 'sodium tripolyphosphate (to retain moisture)', 'fd&c yellow no. 5', 'FD&C Red No. 40', 'natural hickory smoke flavor', 'natamycin (mold inhibitor)', 'degerminated yellow corn flour', 'iodized salt', 'textured soy flour', 'raisin paste', 'condensed milk', 'liquid glucose',
      'aged cayenne red peppers', 'minced garlic', 'chicory root extract', 'malted barley extract', 'liquid soybean oil', 'dill weed', 'adipic acid (for tartness)', 'milled corn', 'electrolytic iron', 'agave', 'caramelized sugar', 'blackstrap molasses', 'steel cut oats', 'turmeric oleoresin', 'medium chain triglycerides',
      'soy lecithin (processing aid)', 'potassium sorbate (preserves freshness)', 'whole grain corn', 'fermented soybeans', 'scallion', 'poblano peppers', 'well water', 'cocoa (alkalized)', 'anchovy extract', 'gum tragacanth', 'butteroil', 'coconut nectar', 'l-theanine', 'disodium edta', 'vitamin e acetate', 'filtered water', 'carbonated water', 'freeze dried strawberries', 'baby spinach', 'fire roasted tomatoes', 'stone ground corn', 'himalayan rock salt', 'sprouted brown rice', 'sweetcream buttermilk', 'cacao mass', 'reverse osmosis water', 'buckwheat groats', 'ferrous gluconate (added to stabilize color)', 'natamycin (a mold inhibitor)', 'worcestershire sauce', 'milk (cow)', 'whole milk (goat)', 'oolong tea', 'crimini mushrooms'],
    de: ['Tomatenpulver', 'Paprikapulver', 'Sahnepulver', 'Kokosraspeln', 'Bananenmark', 'Kartoffelpulver', 'pasteurisierte Kuhmilch', 'Buttermilchpulver', 'Kondensmilch', 'Karamellsirup', 'Chilipulver', 'Bananenpüree', 'Käsereikulturen (enthalten Milch)', 'Kochsalz jodiert', 'Zwiebelpulver', 'Knoblauchpulver', 'färbendes Lebensmittel (Karottenkonzentrat)', 'gefriergetrocknete Erdbeeren', 'rote Paprika'],
    fr: ['noix de coco râpée', 'lait écrémé reconstitué', 'matière grasse de lait anhydre', 'saumon atlantique (salmo salar)', 'extrait de café', "farine d'orge maltée", 'flocons de soja', 'carottes râpées', 'extrait de noix de coco', 'purée de tomates mi-réduite', 'farine complète de blé', "jus de citron concentré (si nécessaire pour réguler l'acidité)", 'pulpe de tomate', 'grains de café torréfiés'],
    es: ['saborizante idéntico al natural', 'saborizante natural y artificial', 'harina de trigo enriquecida', 'almidón de maíz modificado', 'fécula de maíz', 'sólidos de la leche', 'proteína aislada de soya', 'sal de mar', 'papa', 'hexametafosfato de sodio'],
    nl: ['gepasteuriseerde melk', 'tomatenpoeder', 'gekaramelliseerde suiker', 'chilipoeder', 'extract van paprika', 'zwarte wortelconcentraat', 'specerijenextract'], pl: ['przyprawy', 'mleko pasteryzowane'], ro: ['condimente', 'lapte pasteurizat'], bg: ['подправки'], hu: ['fűszerek'], hr: ['obrano mlijeko u prahu', 'pasterizirano mlijeko'], ru: ['молоко цельное'], ja: ['乳成分', '一部に乳成分を含む'], sv: ['pastöriserad mjölk'], nb: ['pasteurisert melk'], fi: ['pastöroitu maito'], uk: ['молоко сухе знежирене', 'олія соняшникова'], tr: ['aroma vericiler'], th: ['มอลโทเดกซ์ทริน', 'นมผงขาดมันเนย', 'ผงโกโก้', 'แต่งกลิ่นธรรมชาติ', 'แต่งกลิ่นเลียนธรรมชาติ'], it: ['farina di frumento maltato', 'latte scremato reidratato'],
  }, ['ok', 'note']), []);
});

test('ingredients that can be made from animal fat stay doubtful', () => {
  assert.deepEqual(not({ en: ['gum base', 'calcium stearate', 'glyceryl stearate', 'propylene glycol monoesters'], es: ['mono y diglicéridos'], de: ['Kaumasse'], fr: ['gomme base'] }, ['doubtful']), []);
});

test('remarks between the ingredients are not ingredients', () => {
  assert.deepEqual(not({
    en: ['undefined', 'no artificial colours', 'contains a source of phenylalanine', 'see ingredients in bold', 'find out more at ra.org', 'packaged in a protective atmosphere', 'from organic farming', 'contains bioengineered food ingredients', 'refrigerate', 'gluten free'],
    fr: ["ingrédients issus de l'agriculture biologique", "ingrédient issu de l'agriculture biologique", "produits issus de l'agriculture biologique", 'certifié rainforest alliance', 'sans ogm', 'conditionné sous atmosphère protectrice', 'les informations en gras sont destinées aux personnes allergiques'],
    de: ['aus kontrolliert biologischem Anbau', 'aus biologischer Landwirtschaft', 'aus kontrolliert ökologischer Landwirtschaft', 'Rainforest Alliance-zertifiziert', 'trocken lagern', 'unter Schutzatmosphäre verpackt', 'vor Wärme schützen', 'enthält eine Phenylalaninquelle'],
    nl: ['van biologische oorsprong', 'waarvan toegevoegde suikers per 100 gram', 'EU landbouw', 'rainforest alliance gecertificeerd'], it: ['senza glutine', 'da agricoltura biologica'], es: ['origen de la leche: España', 'sin gluten'],
  }, ['nothing', 'ok']), []);
});

test('footnotes and leftover headings are not ingredients', () => {
  for (const [text, lang] of [['Zucker*, Salz. *aus kontrolliert biologischem Anbau', 'de'], ['Zucker, Salz ¹ aus biologischer Landwirtschaft', 'de'], ['Suiker*, zout, *van biologische oorsprong', 'nl'], ['INGRÉDIENTS, sucre, sel, *Ingrédients biologiques', 'fr'],
    ['Zucker, Salz. Das Produkt kann Spuren von Nüssen enthalten', 'de'], ['Sucre, sel. Présence éventuelle de fruits à coque', 'fr'], ['Dates, pasteurized. Contains naturally occurring sugars', 'en'], ['Sucre, sel. Une consommation excessive peut avoir des effets laxatifs.', 'fr']]) assert.equal(worst(text, lang), 'ok', text);
});

test('a remark never hides the ingredient after it', () => {
  for (const text of ['Rainforest Alliance certified, gelatine, sugar', 'no artificial colours, gelatine', 'gluten free gelatine sweets, sugar', 'Sugar, gluten free, gelatine', 'refrigerate, gelatine']) assert.notEqual(worst(text, 'en'), 'ok', text);
  for (const text of ['gluten free pork sausage, salt', 'Rainforest Alliance certified, pork', 'no artificial colours, lard, salt']) assert.equal(worst(text, 'en'), 'haram', text);
});

test('sentences after the list are not ingredients, unless they name something risky', () => {
  for (const [text, lang] of [
    ['Sugar, salt. Store in a cool, dry place away from sunlight.', 'en'], ['Sugar, salt. For more information visit www.example.com', 'en'], ['Sugar, salt. 2,000 calories a day is used for general nutrition advice.', 'en'],
    ["Sucre, sel. À consommer de préférence avant la date indiquée sur l'emballage. Conserver dans un endroit sec.", 'fr'], ['Zucker, Salz. Bitte kühl und trocken lagern. Nach dem Öffnen im Kühlschrank aufbewahren.', 'de'],
    ['Azúcar, sal. Conservar en un lugar fresco y seco. Consumir antes de ver envase.', 'es'], ['Zucchero, sale. Conservare in luogo fresco e asciutto.', 'it'],
  ]) assert.equal(worst(text, lang), 'ok', text);
  assert.equal(worst('Sugar, salt. If you are pregnant please ask before you eat this gelatine.', 'en'), 'doubtful');
  assert.equal(worst('Sugar. Made with zyxamine and blorbium.', 'en'), 'unknown');
  assert.equal(worst('Sugar, salt. Please note that our kitchen fries this in lard.', 'en'), 'haram');
});

test('a powder or purée is judged by what it is made of', () => {
  assert.equal(engine.judge({ original: 'Schinkenpulver', lang: 'de' }).status, 'haram');
  assert.equal(engine.judge({ original: 'Gelatinepulver', lang: 'de' }).status, 'doubtful');
  assert.equal(engine.judge({ original: 'Zyxpulver', lang: 'de' }).status, 'unknown');
  assert.equal(engine.judge({ original: 'colour (from pork)', lang: 'en' }).status, 'haram', 'a remark in brackets is only skipped when it says what the ingredient is for');
});

test('a database record that says "undefined" has no ingredient list', async () => {
  const product = await lookup('1', { fetch: async () => new Response(JSON.stringify({ status: 1, product: { product_name: 'x', ingredients_text: 'undefined', ingredients_text_en: 'undefined' } })) });
  assert.deepEqual([product.text, product.english], ['', '']);
});
