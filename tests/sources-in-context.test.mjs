// "Soy lecithin" says where the lecithin comes from. "Potato starch gelatin",
// with a missing comma, says nothing about the gelatin. Found in real products
// that were wrongly called halal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';

const engine = createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8')));
const statusOf = (text, lang) => verdict(engine.judgeText(text, lang), { complete: true }).verdict;
const wrong = (list, want, lang = 'en') => list.map((text) => [text, statusOf(text, lang)]).filter(([, status]) => status !== want);

test('a plant word only settles the ingredient it belongs to', () => {
  assert.deepEqual(wrong(['mono & diglycerides of fatty acids & soya lecithin', 'emulsifier (mono and diglycerides of fatty acids and sunflower lecithin)', 'modified potato starch gelatin', 'wheat flour e471 salt', 'E471 & E322 (soy)', 'vegetable oil and gelatin',
    'Salt Palm Oil Emulsifier: E471, E472e Palm Fat Flour Treatment Agent: Ascorbic Acid', 'corn syrup gelatin', 'soy sauce gelatin', 'gelatin (corn syrup)', 'enzymes corn starch', 'enzymes (wheat)', 'gelatine anchovy extract', 'E471 and vegetable oil'], 'doubtful'), []);
  assert.deepEqual(wrong(['présure et/ou enzyme microbienne', 'huile végétale et gélatine'], 'doubtful', 'fr'), []);
  assert.deepEqual(wrong(['Speisefettsäuren und Sonnenblumenlecithin', 'pflanzliches Öl und Gelatine'], 'doubtful', 'de'), []);
});

test('a plant word that does belong to it still settles it', () => {
  assert.deepEqual(wrong(['soybean oil mono & diglycerides', 'vegetable mono & diglycerides', 'vegetable mono-and diglycerides', 'mono and diglycerides of fatty acids of vegetable origin', 'E471 (palm)', 'E471 (palm, rapeseed)', 'E471 (from sunflower)', 'E471 (vegetable)',
    'mono- and diglycerides (soy)', 'vegetable emulsifier: E471', 'vegetable emulsifier (E471)', 'emulsifier (E471 of plant origin)', 'soy mono & diglycerides', 'mono and diglycerides from palm oil', 'glycerine (rapeseed)', 'shortening (palm oil, soybean oil)', 'vegetable glycerine',
    'hydrolysed soy protein', 'milk, salt, enzyme (non-animal rennet)', 'vegetable gelatin'], 'halal'), []);
  assert.deepEqual(wrong(["émulsifiants : mono- et diglycérides d'acides gras (origine végétale)", "émulsifiant : mono - et diglycérides d'acides gras d'origine végétale", 'émulsifiant végétal : E471', 'e471 (tournesol)'], 'halal', 'fr'), []);
  assert.deepEqual(wrong(['Emulgator: Mono- und Diglyceride von Speisefettsäuren (pflanzlich)', 'pflanzlicher Emulgator: E471', 'E471 aus Palmöl'], 'halal', 'de'), []);
});

test('ingredients introduced by "may contain one or more of" are read', () => {
  assert.deepEqual(wrong(['Wheat flour, water, dough conditioners (may contain one or more of: sodium stearoyl lactylate, mono- and diglycerides, enzymes), salt', 'Flour, contains one or more of the following: gelatin, sugar', 'Flour, may contain any of the following: E471, gelatine',
    'Apples. Distributed by: Example Inc, may be coated with food grade vegetable or shellac-based wax', 'Sugar, salt, may contain E471, E472e', 'Sugar. Store in a cool place, gelatine, water'], 'doubtful'), []);
  assert.deepEqual(wrong(['Sugar, salt. May contain traces of milk, nuts, soy, eggs, fish and gluten.', 'Sugar, salt. May contain one or more of the following: corn oil, soybean oil', 'Sugar, salt. Made in a factory that also handles milk, cheese and meat.'], 'halal'), []);
});

test('an additive that is named is judged by its name, not by the word "emulsifier"', () => {
  assert.deepEqual(wrong(['soy lecithin as an emulsifier', 'soy lecithin-an emulsifier', 'soy lecithin emulsifier', 'emulsifier soya lecithin', 'PGPR (emulsifiers)', 'soy lecithin and natural flavors (emulsifier)', 'organic palm fruit shortening', 'palm kernel shortening',
    'malted barley flour as a natural enzyme additive', 'enzyme modified soy protein', "cow's milk fat", 'duck-egg white', 'chicken egg white powder', 'quail eggs', 'hen egg yolk'], 'halal'), []);
  assert.deepEqual(wrong(['sugar emulsifier salt', 'emulsifier', 'enzyme modified cheese', 'duck fat', 'chicken and eggs'], 'doubtful'), []);
});

test('a note about flavour does not turn lard into a flavour', () => {
  assert.deepEqual(wrong(['refined lard (bht added to protect flavor)', 'lard (to improve flavour)', 'natural flavor (contains pork)', 'flavouring (pork)', 'pork (natural smoke flavor added)', 'kilt lifter ale', 'ruby port'], 'haram'), []);
  assert.deepEqual(wrong(['pork flavour', 'flavouring: bacon', 'flavouring (bacon)'], 'doubtful'), []);
});

test('a nutrition table is not an ingredient list', () => {
  assert.deepEqual(wrong(['Sugar, salt. Nutrition typical values energy per 100g 1500 kJ fat 3 g protein 5 g', 'Sugar, salt. Nutrition: fat, protein, salt'], 'halal'), []);
});

test('a list of what is NOT in the product is not a list of ingredients', () => {
  assert.deepEqual(wrong(['Sugar, salt. Does not contain: pork, alcohol, gelatine.', 'Sugar, salt. Does not contain nuts, milk, pork.', 'Sugar, salt. Free from pork, lard and alcohol.', 'Sugar, salt. No pork, lard or gelatin.', 'Sugar, salt. Contains no pork, lard, alcohol'], 'halal'), []);
  assert.deepEqual(wrong(['Sucre, sel. Ne contient pas de porc, de gélatine, ni d’alcool.', 'Sucre, sel. Sans porc, saindoux, alcool.'], 'halal', 'fr'), []);
  assert.deepEqual(wrong(["Eau, bière sans alcool 12% (eau, malt d'orge, houblon)"], 'doubtful', 'fr'), []);
  assert.deepEqual(wrong(['Free from artificial colours, pork, water, salt', 'Sugar. Does not contain nuts. Contains pork.', 'Sugar, contains no nuts, contains pork', 'No nitrates added bacon, salt', 'Does not contain gluten, contains lard'], 'haram'), []);
});

test('text that goes on after brackets is still read', () => {
  assert.deepEqual(wrong(['Emulsifier: lecithin (soy) gelatin, sugar', 'Sweetener: sugar (cane) E471, salt', 'Sugar (cane) gelatin, salt'], 'doubtful'), []);
  assert.deepEqual(wrong(['Emulsifier: lecithin (soy) lard, sugar', 'Filling: apples (30%) pork, salt'], 'haram'), []);
  assert.deepEqual(wrong(['soy (non GMO) protein', 'Soya (non-GM) lecithin', 'whole milk (cow) powder', 'Emulsifier: soya (non-GM) lecithin, sugar', 'Potatoes, coating (12%) maize flour, salt', 'Filling (30%) sugar, salt'], 'halal'), []);
});
