import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize } from '../app/js/words.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const data = read('../app/data/ingredients.json');
const official = read('../tools/muis-2016.json');

const status = (index) => (index === undefined ? 'missing' : data.groups[data.items[index][2]].status);
const byE = (code) => status(data.e[code]);
const byName = (phrase, lang = 'en') => status(data.names[lang]?.[normalize(phrase)]);

/** Asserts every row at once, so one run shows every mistake. */
function expectAll(rows, look) {
  const wrong = rows.filter(([key, want, lang]) => look(key, lang) !== want)
    .map(([key, want, lang]) => `${lang ? lang + ':' : ''}${key} is ${look(key, lang)}, should be ${want}`);
  assert.deepEqual(wrong, []);
}
const rows = (want, keys, lang) => keys.map((key) => [key, want, lang]);

test('every group has a known status and a short reason', () => {
  for (const [key, group] of Object.entries(data.groups)) {
    assert.ok(['haram', 'doubtful', 'note', 'ok'].includes(group.status), `${key}: ${group.status}`);
    assert.ok(group.why && group.why.length <= 140, `${key} reason: ${group.why}`);
  }
});

test('the official list was read completely', () => {
  assert.equal(official.additives.length, 293);
  assert.equal(official.additives.filter((a) => a.doubtful).length, 106);
});

test('additives follow the official list and the known animal sources', () => {
  expectAll([
    ...rows('doubtful', ['120', '428', '441', '422', '470', '470a', '470b', '471', '472a', '472e', '473', '475',
      '481', '491', '542', '570', '572', '627', '631', '635', '904', '920', '921', '1104', '1510']),
    ...rows('note', ['322', '330', '331', '334', '160a', '260', '270', '300', '415', '476', '621', '901', '951']),
    ...rows('ok', ['100', '102', '110', '129', '133', '150a', '202', '211', '250', '296', '406', '407', '410', '412',
      '440', '450', '500', '501', '503', '551', '903', '950', '955', '960', '1105', '1422', '1442']),
  ], byE);
});

test('no additive that the official list marks doubtful is shown as fine', () => {
  const wrong = official.additives.filter((a) => a.doubtful && !['doubtful', 'note'].includes(byE(a.code)));
  assert.deepEqual(wrong.map((a) => `E${a.code} ${a.name}: ${byE(a.code)}`), []);
});

test('pork, alcoholic drinks and blood are haram', () => {
  expectAll(rows('haram', ['pork', 'pork fat', 'pork gelatin', 'lard', 'bacon', 'ham', 'pancetta', 'prosciutto', 'lardons',
    'wine', 'red wine', 'white wine', 'cooking wine', 'beer', 'rum', 'whisky', 'whiskey', 'brandy', 'cognac', 'vodka',
    'gin', 'liqueur', 'champagne', 'sherry', 'sake', 'mirin', 'blood', 'black pudding']), byName);
});

test('ingredients that could be either are doubtful', () => {
  expectAll(rows('doubtful', ['gelatin', 'gelatine', 'beef gelatin', 'beef', 'chicken', 'lamb', 'turkey', 'duck', 'veal',
    'animal fat', 'collagen', 'chicken broth', 'cheese', 'whey powder', 'rennet', 'enzymes', 'alcohol', 'ethanol',
    'glycerol', 'glycerin', 'mono and diglycerides of fatty acids', 'vanilla extract', 'shellac', 'carmine', 'cochineal',
    'salami', 'sausage']), byName);
});

test('small doubts are notes, not warnings', () => {
  expectAll(rows('note', ['citric acid', 'monosodium glutamate', 'lecithin', 'flavouring', 'natural flavouring', 'flavoring',
    'soy sauce', 'yeast extract', 'wine vinegar', 'shrimp']), byName);
});

test('ordinary food is fine', () => {
  expectAll(rows('ok', ['sugar', 'salt', 'water', 'wheat flour', 'palm oil', 'sunflower oil', 'egg', 'milk', 'butter',
    'cream', 'salmon', 'tuna', 'honey', 'rice', 'potato', 'tomato', 'onion', 'garlic', 'turmeric', 'black pepper',
    'cocoa butter', 'cocoa mass', 'soya lecithin', 'corn starch', 'glucose syrup', 'vinegar', 'spirit vinegar', 'yeast',
    'strawberry', 'peanut', 'skimmed milk powder', 'vegetable oil', 'fish gelatin']), byName);
});

test('pork is known in at least 25 languages', () => {
  const pork = data.items.findIndex(([id]) => id === 'en:pork');
  const languages = Object.keys(data.names).filter((lang) => Object.values(data.names[lang]).includes(pork));
  assert.ok(languages.length >= 25, `${languages.length}: ${languages.join(' ')}`);
});

test('the words that matter most are known in the languages people shop in', () => {
  expectAll([
    ...rows('haram', ['schweinefleisch', 'schwein', 'schmalz', 'speck', 'wein', 'bier'], 'de'),
    ...rows('haram', ['porc', 'saindoux', 'lardons', 'jambon', 'vin', 'bière'], 'fr'),
    ...rows('haram', ['cerdo', 'manteca de cerdo', 'jamón', 'tocino', 'vino', 'cerveza'], 'es'),
    ...rows('haram', ['suino', 'maiale', 'strutto', 'vino', 'birra'], 'it'),
    ...rows('haram', ['porco', 'banha', 'vinho'], 'pt'),
    ...rows('haram', ['varkensvlees', 'spek', 'wijn'], 'nl'),
    ...rows('haram', ['свинина', 'сало', 'вино', 'пиво'], 'ru'),
    ...rows('haram', ['domuz', 'şarap', 'bira'], 'tr'),
    ...rows('haram', ['خنزير', 'لحم الخنزير', 'نبيذ', 'خمر'], 'ar'),
    ...rows('haram', ['돼지고기', '돈육', '돈지', '베이컨', '맥주', '미림', '맛술'], 'ko'),
    ...rows('haram', ['豚肉', '豚脂', 'ラード', 'ポーク', 'ベーコン', 'みりん', '酒', 'ワイン'], 'ja'),
    ...rows('haram', ['猪肉', '猪油', '豬肉', '培根', '火腿', '料酒', '啤酒'], 'zh'),
    ...rows('haram', ['babi', 'daging babi', 'minyak babi'], 'id'),
    ...rows('haram', ['babi', 'khinzir'], 'ms'),
    ...rows('haram', ['thịt heo', 'thịt lợn', 'mỡ heo', 'rượu'], 'vi'),
    ...rows('haram', ['หมู', 'น้ำมันหมู', 'ไวน์'], 'th'),
    ['gelatine', 'doubtful', 'de'], ['gélatine', 'doubtful', 'fr'], ['gelatina', 'doubtful', 'es'],
    ['gelatina', 'doubtful', 'it'], ['jelatin', 'doubtful', 'tr'], ['جيلاتين', 'doubtful', 'ar'],
    ['젤라틴', 'doubtful', 'ko'], ['ゼラチン', 'doubtful', 'ja'], ['明胶', 'doubtful', 'zh'], ['желатин', 'doubtful', 'ru'],
    ['주정', 'doubtful', 'ko'], ['酒精', 'doubtful', 'ja'], ['酒精', 'doubtful', 'zh'],
  ], byName);
});

test('harmless words that look dangerous are not haram', () => {
  expectAll([
    ['weinsäure', 'note', 'de'], ['öl', 'note', 'de'], ['weinessig', 'note', 'de'], ['酒石酸', 'note', 'ja'], ['酒石酸', 'note', 'zh'],
  ], byName);
});

test('nothing marked fine has pork, alcohol or meat in its name', () => {
  const risky = /\b(pork|porcine|pigs?|swine|lard|bacon|ham|wines?|beers?|rum|whisk(e)?y|brandy|vodka|liqueur|sherry|champagne|cognac|sake|mirin|alcohol|gelatine?|beef|chicken|lamb|mutton|veal|turkey|duck|goose|meat|bovine|animal|rennet|tallow|suet|blood|liver)\b/;
  const allowed = /\b(vinegar|vinagre|alcohol free|(polyvinyl|benzyl) alcohol|fish|cod liver|eggs?|blood orange|(microbial|vegetarian) rennet|root beer|vegetable suet|halal)\b/;
  // Fruit, salad, mushrooms and soft drinks that are only called so. Looked at one by one.
  const onlyCalledSo = new Set(['champagne mango', 'champagne mangoes', 'champagne grapes', 'champagne currants', 'wine grape', 'wine grapes', 'ginger beer', 'goose berries', 'turkey berry', "lamb's lettuce", 'beef tomato', 'chicken of the woods',
    'kola champagne', 'cola champagne', 'champagne cola', 'champagne soda', 'kola champagne soda', 'plant-based meat']);
  const wrong = data.items.filter(([, name, group]) => data.groups[group].status === 'ok' && !onlyCalledSo.has(name)
    && risky.test(name.toLowerCase().replace(/-/g, ' ')) && !allowed.test(name.toLowerCase().replace(/-/g, ' ')));
  assert.deepEqual(wrong.map(([id, name]) => `${id} ${name}`), []);
});

test('no name in any language hides pork outside the haram group', () => {
  const pork = {
    en: /\b(pork|pigs?|porcine|boar|swine|hog)\b/, fr: /\bporc\b|\bporcine?s?\b|cochon|sanglier/, de: /schwein/, es: /cerdo|porcin|jabal[ií]|tocino/,
    it: /\bsuin[aoi]\b|maial|cinghial/, pt: /\bporco\b|suín|javali/, nl: /varken|zwijn/, sv: /griskött|fläsk/, da: /svine|flæsk/, nb: /svine|flesk/,
    fi: /\bsianl|porsa/, pl: /wieprz|świń/, cs: /vepř/, sk: /bravč/, hu: /sertés/, ro: /\bporc\b/, hr: /svinj/, ru: /свин/, bg: /свин/, uk: /свин/,
    el: /χοιρ|χοίρ/, tr: /domuz/, ja: /豚/, ko: /돼지|돈육/, zh: /猪|豬/, ar: /خنزير/, id: /\bbabi\b/, ms: /babi|khinzir/, vi: /\b(heo|lợn)\b/, th: /หมู(?!่)/,
  };
  // Pork-free claims, flavours named after pork, and plants or fish whose name contains the word.
  const fine = new Set(['fr:gelatine-non-porcine', 'en:natural-pork-flavouring', 'en:bacon-flavouring', 'x:pufferfish', 'x:pitcher-plant', 'x:ice-cream-bar', 'x:pork-or-a-fork', 'x:nuts-beans-fruit-and-leaves', 'x:hog-plum', 'x:hog-plums', 'x:umbrella-mushroom', 'x:rattlebox', 'x:gummy-bears']);
  const wrong = [];
  for (const [lang, pattern] of Object.entries(pork)) {
    for (const [phrase, index] of Object.entries(data.names[lang])) {
      const [id, , group] = data.items[index];
      if (pattern.test(phrase) && status(index) !== 'haram' && group !== 'free-from' && !fine.has(id)) wrong.push(`${lang}:${phrase} ${data.items[index][2]}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("only additives Singapore really marks doubtful say so", () => {
  const starred = new Set(official.additives.filter((a) => a.doubtful).map((a) => a.code));
  const wrong = Object.entries(data.e).filter(([code, i]) => data.items[i][2] === 'listed' && !starred.has(code) && !starred.has(code.replace(/[ivx]+$/, '')) && !starred.has(code.match(/^\d+/)[0]));
  assert.deepEqual(wrong.map(([code]) => code), []);
});

const groupOf = (phrase, lang = 'en') => data.items[data.names[lang][normalize(phrase)]]?.[2];

test('blood products are haram, blood oranges are not', () => {
  expectAll([['chicken blood', 'haram'], ['blood proteins', 'haram'], ['haemoglobin', 'haram'], ['blood orange', 'ok']], byName);
});

test('additives the dictionary is too kind to are doubtful', () => {
  expectAll(rows('doubtful', ['304', '304i', '429', '446', '485', '486', '488', '496', '573', '909', '911']), byE);
  expectAll(rows('note', ['344', '445', '1517', '913']), byE);
  expectAll(rows('ok', ['969', '1206', '1210', '418', '960', '968']), byE);
});

test('E441 is shown as gelatine', () => {
  assert.equal(data.items[data.e['441']][1], 'Gelatine');
});

test('foods usually set with gelatine or rennet are doubtful', () => {
  expectAll(rows('doubtful', ['marshmallow', 'aspic', 'panna cotta', 'pesto', 'natural sheep casing', 'chicken flavour taste']), byName);
});

test('everyday prepared foods do not need the AIs', () => {
  expectAll(rows('ok', ['ketchup', 'mayonnaise', 'pasta', 'spaghetti', 'noodle', 'rice noodles', 'breadcrumbs', 'strawberry jam', 'soy milk',
    'oat milk', 'biscuit', 'tomato sauce', 'fish sauce', 'hummus', 'tempeh', 'corn flakes', 'marzipan']), byName);
});

test('translations name the ingredient itself, not a group it belongs to', () => {
  const english = (phrase, lang) => data.items[data.names[lang][normalize(phrase)]][1].toLowerCase();
  const table = [['베이컨', 'ko', 'bacon'], ['햄', 'ko', 'ham'], ['소고기', 'ko', 'beef'], ['닭고기', 'ko', 'chicken'], ['포도당', 'ko', 'glucose'], ['팜유', 'ko', 'palm oil'], ['소주', 'ko', 'soju'],
    ['バター', 'ja', 'butter'], ['鶏肉', 'ja', 'chicken'], ['果糖', 'ja', 'fructose'], ['醤油', 'ja', 'soy sauce'], ['牛肉', 'zh', 'beef'], ['白酒', 'zh', 'baijiu'], ['麦芽糊精', 'zh', 'maltodextrin'],
    ['schinken', 'de', 'ham'], ['speck', 'de', 'bacon'], ['strutto', 'it', 'lard'], ['jamón', 'es', 'ham'], ['mỡ heo', 'vi', 'lard'], ['น้ำมันหมู', 'th', 'lard'], ['tavuk', 'tr', 'chicken']];
  assert.deepEqual(table.map(([phrase, lang]) => [phrase, english(phrase, lang)]), table.map(([phrase, , want]) => [phrase, want]));
});

test('reasons fit the ingredient', () => {
  assert.equal(groupOf('beef meatball'), 'meat');
  assert.equal(groupOf('rabbit'), 'meat');
  assert.equal(groupOf('arrack flavouring'), 'drink-flavour');
  assert.equal(groupOf('chardonnay'), 'wine-grape');
  assert.equal(groupOf('pita'), 'no-meat');
  assert.equal(groupOf('semi-sweet chocolate'), 'no-meat');
});
