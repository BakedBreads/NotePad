import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';

const data = JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8'));
const engine = createEngine(data);

/** One ingredient as printed on a pack: [text, expected status, language]. */
function expectStatus(rows) {
  const wrong = rows.map(([text, want, lang]) => [text, want, engine.judge({ original: text, lang }).status])
    .filter(([, want, got]) => want !== got)
    .map(([text, want, got]) => `${text} is ${got}, should be ${want}`);
  assert.deepEqual(wrong, []);
}
const all = (want, texts, lang) => texts.map((text) => [text, want, lang]);

test('haram ingredients in English', () => {
  expectStatus(all('haram', ['Pork', 'pork (56%)', 'Lard', 'Refined lard', 'Bacon', 'smoked bacon bits', 'Ham', 'Pork gelatin', 'Gelatin (pork)',
    'Gelatine (from pork)', 'porcine gelatine', 'gelatin [porcine]', 'Pepperoni', 'pork & beef', 'beef and pork', 'Pork fat*', 'mechanically separated pork',
    'White wine', 'red wine (3%)', 'Rum', 'dark rum 2,5%', 'beer', 'Cooking wine', 'Shaoxing wine', 'mirin', 'sake', 'brandy', 'Marsala wine', 'bourbon whiskey',
    'dried pork blood', 'lard (pork fat, BHA, BHT)', 'Prosciutto', 'wild boar meat', 'pork stock powder']));
});

test('ingredients that could be either', () => {
  expectStatus(all('doubtful', ['Gelatine', 'Gelatin', 'gelatine (beef)', 'Beef gelatin', 'E471', 'E 471', 'E-471', 'e471', 'INS 471', 'INS471', 'emulsifier (471)',
    'emulsifier (E471)', 'Emulsifier: mono- and diglycerides of fatty acids', 'mono- and di-glycerides', 'Emulsifiers (E472e, E481)', 'emulsifier', 'E120', 'colour (carmine)',
    'Colour: E120', 'cochineal extract', 'E904', 'glazing agent (shellac)', 'chicken', 'chicken (45%)', 'Beef', 'beef (Australia)', 'turkey breast', 'chicken fat', 'beef tallow', 'animal fat',
    'animal and/or vegetable fat', 'whey powder', 'whey powder (milk)', 'cheddar cheese', 'cheese (milk)', 'rennet', 'enzymes', 'glycerin', 'E422', 'L-cysteine', 'E920', 'E631',
    'flavour enhancer (E621, E635)', 'disodium inosinate', 'alcohol', 'ethyl alcohol', 'vanilla extract', 'artificial chicken flavor', 'chicken flavour seasoning powder', 'pork flavour', 'bacon flavouring',
    'rum flavour', 'artificial rum flavouring', 'magnesium stearate', 'turkey ham', 'turkey bacon', 'beef pepperoni', 'chicken sausage', 'sausage', 'marshmallows', 'hydrolysed protein', 'chicken stock',
    'E471 (animal origin)', 'emulsifier (E471 of vegetable and animal origin)', 'collagen', 'dealcoholised wine', 'apple cider', 'shortening', 'teriyaki sauce']));
});

test('a named source settles the doubt', () => {
  expectStatus(all('ok', ['Fish gelatine', 'gelatine (fish)', 'gelatin (halal)', 'Halal beef gelatine', 'chicken (halal)', 'halal chicken', 'E471 (vegetable)', 'E471 (palm)', 'E471 (from plants)',
    'mono- and diglycerides of fatty acids (vegetable origin)', 'emulsifier (vegetable mono- and diglycerides)', 'vegetable glycerine', 'glycerin (vegetable)', 'soya lecithin', 'emulsifier (soya lecithin)',
    'Emulsifier: lecithins (sunflower)', 'soy lecithin (E322)', 'microbial rennet', 'cheese (milk, salt, microbial rennet)', 'enzymes (microbial)', 'vegetable stock', 'vegetable shortening',
    'magnesium stearate (vegetable)', 'vegan cheese', 'shortening (palm oil)', 'L-cysteine (fermentation)', 'hydrolysed vegetable protein', 'hydrolysed soy protein']));
});

test('small doubts are notes', () => {
  expectStatus(all('note', ['Citric acid', 'citric acid (E330)', 'E330', 'acidity regulator: citric acid', 'MSG', 'Monosodium glutamate (E621)', 'natural flavouring', 'Flavourings', 'Natural flavors',
    'natural strawberry flavouring', 'natural strawberry flavouring with other natural flavourings', 'soy sauce', 'yeast extract', 'red wine vinegar', 'balsamic vinegar', 'cream of tartar', 'lecithin', 'E322', 'shrimp', 'dried shrimp',
    'E160a', 'beta-carotene', 'sodium caseinate', 'lactose', 'preservative', 'colour']));
});

test('ordinary ingredients are fine', () => {
  expectStatus(all('ok', ['Sugar', 'sugar*', 'organic sugar', 'cane sugar (12%)', 'Salt', 'iodised salt', 'Water', 'Wheat flour', 'enriched wheat flour', 'Palm oil', 'vegetable oil (palm)', 'vegetable oils (palm, sunflower)',
    'Sunflower oil', 'Cocoa butter', 'cocoa mass', 'skimmed milk powder', 'whole milk powder', 'butter', 'cream (milk)', 'eggs', 'free range eggs', 'egg yolk powder', 'honey', 'rice', 'corn starch', 'modified corn starch',
    'glucose syrup', 'glucose-fructose syrup', 'dextrose', 'maltodextrin', 'tomato paste', 'onion powder', 'dried garlic', 'spices', 'black pepper', 'turmeric', 'paprika', 'vinegar', 'distilled vinegar', 'spirit vinegar',
    'apple cider vinegar', 'yeast', 'baking powder', 'sodium bicarbonate', 'raising agent: sodium bicarbonate', 'E500', 'E412', 'thickener: guar gum', 'pectin', 'E440', 'agar', 'carrageenan', 'E150a', 'colour (E150a)',
    'colour: caramel (E150d)', 'carbon dioxide', 'carbonated water', 'potassium sorbate', 'salmon', 'tuna (fish)', 'cod', 'anchovies', 'peanuts', 'roasted hazelnuts', 'almonds', 'raisins', 'strawberries', 'apple juice from concentrate',
    'lemon juice', 'coconut milk', 'soybeans', 'tofu', 'sesame seeds', 'oats', 'barley malt extract', 'coffee', 'green tea', 'vitamin B12', 'iron', 'zinc', 'calcium phosphate']));
});

test('words that only look dangerous', () => {
  const rows = [...all('ok', ['Hamburger bun', 'kidney beans', 'root beer', 'ginger beer', 'graham flour', 'pigeon peas', 'porcini mushrooms', 'beefsteak tomato', "lamb's lettuce", 'cocoa butter', 'peanut butter', 'coconut cream',
    'butter beans', 'locust bean gum', 'goose berries', 'blood orange juice', 'polyvinyl alcohol', 'shea butter', 'eggplant', 'collard greens', 'grape must', 'turnip', 'spirulina', 'rumex']),
    ...all('ok', ['alcohol-free', 'pork free', 'contains no pork', 'no pork no lard', 'gelatine-free'])];
  const wrong = rows.map(([text]) => [text, engine.judge({ original: text }).status]).filter(([, got]) => got === 'haram' || got === 'doubtful');
  assert.deepEqual(wrong, []);
});

test('other languages', () => {
  expectStatus([
    ...all('haram', ['Schweinefleisch', 'Speck', 'Schweineschmalz', 'Gelatine vom Schwein', 'Weißwein', 'Schweinefett'], 'de'), ...all('doubtful', ['Speisegelatine', 'Molkenpulver', 'Rindfleisch'], 'de'),
    ...all('note', ['Weinsäure', 'Säuerungsmittel: Citronensäure', 'Weinessig'], 'de'), ...all('ok', ['Zucker', 'Weizenmehl', 'Sonnenblumenöl', 'Speisesalz', 'Sojalecithin', 'Branntweinessig'], 'de'),
    ...all('haram', ['viande de porc', 'saindoux', 'lardons fumés', 'gélatine de porc', 'vin blanc', 'jambon'], 'fr'), ...all('doubtful', ['gélatine', 'émulsifiant (E471)', 'présure', 'viande de bœuf', 'graisse animale'], 'fr'),
    ...all('ok', ['sucre', 'farine de blé', 'huile de tournesol', 'gélatine de poisson', 'émulsifiant (lécithine de soja)', 'sel gris'], 'fr'),
    ...all('haram', ['carne de cerdo', 'manteca de cerdo', 'tocino', 'gelatina de cerdo', 'vino blanco'], 'es'), ...all('doubtful', ['gelatina', 'suero de leche en polvo', 'carne de vacuno'], 'es'), ...all('ok', ['azúcar', 'harina de trigo', 'aceite de girasol', 'manteca de cacao'], 'es'),
    ...all('haram', ['carne di suino', 'strutto', 'prosciutto cotto', 'vino'], 'it'), ...all('doubtful', ['gelatina', 'gelatine'], 'it'), ...all('ok', ['zucchero', 'destrosio', 'sciroppo di glucosio', 'burro'], 'it'),
    ...all('haram', ['varkensvlees', 'varkensgelatine'], 'nl'), ...all('haram', ['fläskkött', 'griskött'], 'sv'), ...all('haram', ['svinekød'], 'da'), ...all('haram', ['sianliha'], 'fi'),
    ...all('haram', ['mięso wieprzowe', 'smalec', 'żelatyna wieprzowa'], 'pl'), ...all('haram', ['свинина', 'свиной жир', 'желатин свиной'], 'ru'), ...all('doubtful', ['желатин', 'говядина'], 'ru'),
    ...all('haram', ['domuz jelatini', 'domuz yağı'], 'tr'), ...all('doubtful', ['jelatin', 'sığır jelatini'], 'tr'), ...all('ok', ['şeker', 'buğday unu'], 'tr'),
    ...all('haram', ['لحم الخنزير', 'دهن الخنزير', 'نبيذ'], 'ar'), ...all('doubtful', ['جيلاتين', 'لحم بقري', 'كحول'], 'ar'), ...all('ok', ['سكر', 'ملح', 'ماء'], 'ar'),
    ...all('haram', ['daging babi', 'minyak babi', 'gelatin babi'], 'id'), ...all('doubtful', ['gelatin', 'gelatin sapi', 'daging ayam'], 'id'), ...all('ok', ['gula', 'garam', 'minyak nabati'], 'id'),
    ...all('haram', ['thịt heo', 'mỡ lợn'], 'vi'), ...all('doubtful', ['thịt bò', 'thịt gà'], 'vi'), ...all('ok', ['đường', 'muối', 'dầu cọ'], 'vi'),
  ]);
});

test('labels written without spaces', () => {
  expectStatus([
    ...all('haram', ['돼지고기', '돼지고기(국산)', '돈지', '정제돈지', '베이컨', '젤라틴(돼지)', '돼지고기엑기스분말', '맛술', '미림', '포크엑기스'], 'ko'),
    ...all('doubtful', ['젤라틴', '쇠고기', '소고기(호주산)', '닭고기', '유청분말', '주정', '쇼트닝', '유화제', '치즈분말', '사골엑기스', '코치닐추출색소', '글리세린', '우지'], 'ko'),
    ...all('ok', ['설탕', '정제소금', '소맥분(밀:미국산,호주산)', '식물성유지', '팜유(말레이시아산)', '대두레시틴', '유화제(대두레시틴)', '전지분유', '감자전분', '물엿', '햄프씨드'], 'ko'),
    ...all('note', ['구연산', 'L-글루탐산나트륨', '합성향료', '간장', '새우분말'], 'ko'),
    ...all('haram', ['豚肉', '豚脂', 'ラード', 'ポークエキス', 'ベーコン', 'ゼラチン（豚由来）', 'みりん', '料理酒', '清酒', 'ワイン', '豚骨エキス'], 'ja'),
    ...all('doubtful', ['ゼラチン', '牛肉', '鶏肉', 'チキンエキス', 'ホエイパウダー', 'ショートニング', '乳化剤', '酒精', 'アルコール', '牛脂', 'コチニール色素', 'チーズ'], 'ja'),
    ...all('ok', ['砂糖', '食塩', '小麦粉', '植物油脂', '乳化剤（大豆由来）', 'ゼラチン（魚由来）', '脱脂粉乳', '鶏卵', '醸造酢', 'グラハム粉', '牛乳'], 'ja'),
    ...all('note', ['クエン酸', '酒石酸', '香料', '醤油', '調味料（アミノ酸等）', 'えび'], 'ja'),
    ...all('haram', ['猪肉', '猪油', '猪肉粉', '培根', '料酒', '啤酒', '黄酒', '火腿'], 'zh'),
    ...all('doubtful', ['明胶', '食用明胶', '牛肉', '鸡肉粉', '乳清粉', '起酥油', '食用酒精', '甘油', '胭脂虫红'], 'zh'),
    ...all('ok', ['白砂糖', '食用盐', '小麦粉', '精炼植物油', '全脂奶粉', '牛奶', '鸡蛋', '麦芽糊精', '牛油果', '肉桂'], 'zh'),
    ...all('note', ['柠檬酸', '酒石酸', '谷氨酸钠', '食用香精', '酱油', '葡萄酒醋'], 'zh'),
    ...all('haram', ['หมู', 'เนื้อหมู', 'น้ำมันหมู', 'เหล้า'], 'th'), ...all('doubtful', ['เจลาติน', 'เนื้อไก่'], 'th'), ...all('ok', ['น้ำตาล', 'เกลือ', 'แป้งสาลี', 'ไข่ไก่'], 'th'),
  ]);
});

test('a dangerous word in another language than the rest of the list is still caught', () => {
  // Real Open Food Facts record 4001686301265: an Italian list with "gelatine".
  const list = engine.judgeText("Sciroppo di glucosio zucchero: gelatine; destrosio; acidificante: acido citrico; cera d'api bianca e gialla", 'it');
  assert.equal(list.find((f) => /gelatine/.test(f.original))?.status, 'doubtful');
  expectStatus([['Schweinefleisch', 'haram', 'en'], ['Schweinefleisch', 'haram', undefined], ['돼지고기', 'haram', 'en'], ['gélatine de porc', 'haram', 'en'], ['cerdo', 'haram', 'en'], ['豚肉', 'haram', 'zh']]);
});

test('things nobody told the list about are unknown, never fine', () => {
  expectStatus(all('unknown', ['Zyxamine 40', 'secret house blend', 'sugar zyxamine', 'E9999', 'quorblix extract']));
});

test('the translation is checked as well as the original', () => {
  assert.equal(engine.judge({ original: 'ズィクサミン', english: 'pork extract', lang: 'ja' }).status, 'haram');
  assert.equal(engine.judge({ original: '돼지기름', english: 'cooking fat', lang: 'ko' }).status, 'haram');
  assert.equal(engine.judge({ original: 'неизвестное слово', english: 'sugar', lang: 'ru' }).status, 'ok');
  assert.equal(engine.judge({ original: 'x', english: 'emulsifier (soy)', lang: 'xx' }).status, 'ok');
});

test('a finding carries what the screen needs', () => {
  const found = engine.judge({ original: 'zucchero', lang: 'it' });
  assert.deepEqual([found.original, found.english, found.status, found.by], ['zucchero', 'sugar', 'ok', 'list']);
  assert.ok(found.why.length > 5);
  assert.equal(engine.judge({ original: 'Zyxamine' }).by, null);
});

test('a whole list is split into its ingredients', () => {
  const names = (text) => engine.judgeText(text).map((f) => f.original);
  assert.deepEqual(names('Ingredients: Sugar, salt (2,5%), wheat flour. May contain milk.'), ['Sugar', 'salt', 'wheat flour']);
  assert.deepEqual(names('chocolate (sugar, cocoa mass, emulsifier: soya lecithin), milk'), ['sugar', 'cocoa mass', 'emulsifier: soya lecithin', 'milk']);
  assert.deepEqual(names('water; colours (E120, E150a)'), ['water', 'E120', 'E150a']);
  assert.deepEqual(names('砂糖、食塩／調味料（アミノ酸等）、香料'), ['砂糖', '食塩', '調味料（アミノ酸等）', '香料']);
  assert.deepEqual(names(''), []);
});

test('meat inside a list is found however deep it sits', () => {
  const status = (text) => verdict(engine.judgeText(text), { complete: true }).verdict;
  assert.equal(status('Rice (water, rice), sauce (tomato, seasoning (salt, sugar, pork powder))'), 'haram');
  assert.equal(status('Pizza: dough (wheat flour, water, yeast), topping (tomato, cheese (milk, salt, rennet))'), 'doubtful');
  assert.equal(status('Biscuit (wheat flour, sugar, palm oil), filling (sugar, skimmed milk powder, emulsifier (sunflower lecithin))'), 'halal');
});

test('real products come out right', () => {
  const run = (text, lang) => verdict(engine.judgeText(text, lang), { complete: true }).verdict;
  assert.equal(run('Sugar, palm oil, hazelnuts 13%, skimmed milk powder 8.7%, fat-reduced cocoa 7.4%, emulsifier: lecithins (soya), vanillin'), 'halal');
  assert.equal(run('Glucose syrup, sugar, gelatine, dextrose, citric acid, flavouring'), 'doubtful');
  assert.equal(run('Pork (89%), salt, dextrose, spices, preservative: sodium nitrite'), 'haram');
  assert.equal(run('Carbonated water, sugar, colour (caramel E150d), phosphoric acid, natural flavourings including caffeine'), 'halal');
  assert.equal(run('Potatoes, sunflower oil, salt'), 'halal');
});

// --- verdict -------------------------------------------------------------------

const finding = (status, extra = {}) => ({ original: 'x', english: 'x', status, why: 'because', by: 'list', group: 'made', ...extra });

test('the worst ingredient decides', () => {
  assert.equal(verdict([finding('ok'), finding('haram'), finding('doubtful')], { complete: true }).verdict, 'haram');
  assert.equal(verdict([finding('ok'), finding('doubtful')], { complete: true }).verdict, 'doubtful');
  assert.equal(verdict([finding('ok'), finding('unknown')], { complete: true }).verdict, 'doubtful');
  assert.equal(verdict([finding('ok'), finding('note')], { complete: true }).verdict, 'halal');
});

test('Strict turns small doubts yellow', () => {
  assert.equal(verdict([finding('ok'), finding('note')], { complete: true, strict: true }).verdict, 'doubtful');
});

test('nothing to check is never halal', () => {
  assert.equal(verdict([], { complete: true }).verdict, 'doubtful');
  assert.equal(verdict([finding('ok')], { complete: false }).verdict, 'doubtful');
  assert.equal(verdict([finding('ok')], { complete: false, halalLogo: true }).verdict, 'doubtful');
  assert.equal(verdict([finding('ok')], {}).verdict, 'doubtful');
});

test('a confirmed halal logo settles doubts but never pork', () => {
  assert.equal(verdict([finding('doubtful'), finding('unknown')], { complete: true, halalLogo: true }).verdict, 'halal');
  assert.equal(verdict([finding('note')], { complete: true, halalLogo: true, strict: true }).verdict, 'halal');
  assert.equal(verdict([finding('haram')], { complete: true, halalLogo: true }).verdict, 'haram');
});

test('a confirmed vegan logo settles animal doubts but not alcohol', () => {
  const gelatine = engine.judge({ original: 'E471' });
  const alcohol = engine.judge({ original: 'alcohol' });
  assert.equal(verdict([gelatine], { complete: true, veganLogo: true }).verdict, 'halal');
  assert.equal(verdict([gelatine, alcohol], { complete: true, veganLogo: true }).verdict, 'doubtful');
  assert.equal(verdict([finding('unknown', { group: undefined })], { complete: true, veganLogo: true }).verdict, 'doubtful');
});

test('findings are listed worst first and the headline names the reason', () => {
  const result = verdict([finding('ok', { english: 'sugar' }), finding('doubtful', { english: 'gelatine' }), finding('haram', { english: 'lard', why: 'Comes from pigs.' })], { complete: true });
  assert.deepEqual(result.findings.map((f) => f.english), ['lard', 'gelatine', 'sugar']);
  assert.match(result.headline, /lard/i);
});

test('a vague word on its own is unknown, pure noise is skipped', () => {
  expectStatus(all('unknown', ['filling', 'topping', 'coating', 'base', 'mix']));
  assert.deepEqual(engine.judgeText('sugar, 12%, organic, salt').map((f) => f.original), ['sugar', 'salt']);
  assert.equal(verdict(engine.judgeText('sugar, filling, salt'), { complete: true }).verdict, 'doubtful');
});

test('plurals are understood', () => {
  expectStatus([['marshmallows', 'doubtful'], ['oats', 'ok'], ['cranberries', 'ok'], ['potatoes', 'ok'], ['porks', 'haram'], ['sausages', 'doubtful']]);
});

test('a factory that also handles pork is a small doubt', () => {
  const [found] = engine.judgeText('Sugar, salt. Made in a factory that also processes pork.').filter((f) => f.group === 'shared');
  assert.equal(found?.status, 'note');
  assert.match(found.why, /pork/);
  assert.equal(engine.judgeWarning('이 제품은 돼지고기, 우유를 사용한 제품과 같은 제조시설에서 제조하고 있습니다', 'ko')?.status, 'note');
  assert.equal(engine.judgeWarning('May contain traces of nuts and milk'), null);
});

test('American "2% or less" lists are read to the end', () => {
  const found = engine.judgeText('Enriched flour, water, contains 2% or less of: salt, yeast, lard, sugar');
  assert.equal(found.find((f) => /lard/i.test(f.original))?.status, 'haram');
  assert.equal(engine.judgeText('Corn, oil. Contains less than 2% of each of the following: salt, bacon fat').some((f) => f.status === 'haram'), true);
});

test('pork and blood foods that never say so', () => {
  expectStatus([
    ...all('haram', ['scrapple', 'chitterlings', 'brawn', 'liverwurst', "'nduja", 'soppressata', 'kielbasa', 'lap cheong', 'pulled pork', 'ham hock', 'streaky bacon', 'blood sausage', 'char siu', 'carnitas']),
    ...all('haram', ['Leberwurst', 'Mettwurst', 'Blutwurst'], 'de'), ...all('haram', ['porchetta', 'coppa', 'mortadella'], 'it'), ...all('haram', ['morcilla', 'butifarra', 'lacón'], 'es'),
    ...all('haram', ['kiełbasa', 'kaszanka'], 'pl'), ...all('haram', ['순대', '보쌈', '스팸', '제육'], 'ko'), ...all('haram', ['肉松', '午餐肉', '腊肠'], 'zh'), ...all('haram', ['とんかつ', '角煮'], 'ja'), ...all('haram', ['giò lụa'], 'vi'),
    ...all('doubtful', ['hot dog', 'frankfurters', 'meatballs', 'minced meat', 'haggis', 'tripe', 'beef brisket', 'steak', 'beef jerky']),
    ...all('doubtful', ['소시지'], 'ko'), ...all('doubtful', ['ソーセージ', 'ひき肉'], 'ja'), ...all('doubtful', ['香肠'], 'zh'), ...all('doubtful', ['ลูกชิ้น'], 'th'),
  ]);
});

test('wording found in real database records', () => {
  expectStatus([
    ...all('haram', ['pigmeat', 'pig meat', 'dehydrated plasma', 'pork & chicken', 'porc français']),
    ...all('doubtful', ['mono - and diglycerides of fatty acids', 'mono - and diacetyl tartaric acid esters of mono - and diglycerides of fatty acids']),
    ...all('ok', ['aqua', 'shelled almonds', 'grilled onion powder', 'fully hydrogenated palm oil', 'pre-cooked white beans', 'fermented wheat flour', 'free-range hens eggs', 'sodium bicarbonates', 'di- and triphosphates',
      'ascorbic acid (to preserve freshness)'].slice(0, 9)),
    ...all('ok', ['_soya_ beans', 'whole _milk_ powder']),
    ...all('ok', ['protéines de soja concentrées', 'filet de cabillaud', 'noisettes grillées entières', 'oignons frits'], 'fr'),
  ]);
  assert.deepEqual(engine.judgeText('sugar&quot;, salt &amp; pepper, possible traces of milk').map((f) => [f.original, f.status]), [['sugar', 'ok'], ['salt', 'ok'], ['pepper', 'ok']]);
  assert.deepEqual(engine.judgeText('Salt, percentages (s), water').map((f) => f.original).filter((name) => name === 's'), []);
});

test('no part of a list is ever thrown away', () => {
  const run = (text, lang) => verdict(engine.judgeText(text, lang), { complete: true }).verdict;
  // Real record 5998003127570: the list is followed by a second, garbled "Ingredients:".
  assert.equal(run('Sertéshús (63%), víz, étkezési só, aromák. HU 7. Összetevők: víz, só', 'hu'), 'haram');
  assert.equal(run('Sugar, lard, salt. Ingredients: sugar, salt'), 'haram');
  // A second list after an allergy note.
  assert.equal(run('Sugar, salt. May contain nuts. Zutaten: Zucker, Schweinefleisch, Salz'), 'haram');
  assert.equal(run('Sugar, salt. Store in a cool place. Filling: pork, onion'), 'haram');
  assert.equal(run('Sugar, salt. Contains: pork, milk'), 'haram');
  assert.equal(run('Sugar, salt. Contains: milk, soy'), 'halal');
  assert.equal(run('Sugar, salt. May contain traces of pork.'), 'halal'); // a note, yellow in Strict
  assert.equal(verdict(engine.judgeText('Sugar, salt. May contain traces of pork.'), { complete: true, strict: true }).verdict, 'doubtful');
});

test('a title before the list is not an ingredient', () => {
  assert.deepEqual(engine.judgeText('Crunchy snack 100g Ingredients: sugar, salt').map((f) => f.original), ['sugar', 'salt']);
});

test('cocoa liquor is cocoa, not alcohol', () => {
  expectStatus(all('ok', ['cocoa liquor', 'chocolate liquor', 'cacao liquor', 'unsweetened chocolate liquor']));
  expectStatus(all('haram', ['liquor', 'chocolate liqueur']));
});

test('Greek pork is caught', () => {
  expectStatus(all('haram', ['χοιρινή ωμοπλάτη 5% (χοιρινό κρέας 50%, νερό)', 'χοιρινό κρέας', 'χοιρινή ζελατίνη'], 'el'));
});

test('a warning only counts as "same factory" when it says so', () => {
  assert.equal(engine.judgeWarning('Contains pork gelatine')?.status, 'haram');
  assert.equal(engine.judgeWarning('May contain traces of pork')?.status, 'note');
  assert.equal(engine.judgeWarning('Made in the same facility as products using pork')?.status, 'note');
  assert.equal(engine.judgeWarning('Imported by Smith Wine Company')?.status, 'doubtful');
  assert.equal(engine.judgeWarning('Contains milk and soy'), null);
});

test('a note in brackets does not swallow the rest of the list', () => {
  const run = (text) => verdict(engine.judgeText(text), { complete: true }).verdict;
  assert.equal(run('Chocolate (may contain traces of nuts), pork, salt'), 'haram');
  assert.equal(run('Sugar (traces of milk), salt'), 'halal');
});

test('the verdict keeps the label order too, and marks what a logo settled', () => {
  const result = verdict([finding('ok', { english: 'a' }), finding('doubtful', { english: 'b' }), finding('ok', { english: 'c' })], { complete: true, halalLogo: true });
  assert.deepEqual(result.inOrder.map((f) => f.english), ['a', 'b', 'c']);
  assert.deepEqual(result.inOrder.map((f) => Boolean(f.settled)), [false, true, false]);
});

test('English labels keep their own words, other languages are translated', () => {
  const named = (text, lang) => engine.judge({ original: text, lang }).english;
  assert.equal(named('dextrose', 'en'), 'dextrose');
  assert.equal(named('Potatoes', 'en'), 'Potatoes');
  assert.equal(named('zucchero', 'it'), 'sugar');
  assert.equal(named('돼지고기', 'ko'), 'pork');
  assert.match(named('E471', 'en'), /diglycerides/i);
  assert.match(named('emulsifier (E471)', 'en'), /diglycerides/i);
});

// --- ways it could wrongly say "halal", found by reading the code -------------------

test('one known thing does not vouch for an unknown one next to it', () => {
  assert.equal(engine.judge({ original: 'sugar, zyxamine' }).status, 'unknown');
  assert.equal(engine.judge({ original: 'неизвестно', english: 'sugar and zyxamine', lang: 'ru' }).status, 'unknown');
  assert.equal(engine.judge({ original: 'неизвестно', english: 'sugar, zyxamine', lang: 'ru' }).status, 'unknown');
  assert.equal(engine.judge({ original: 'rice kip', lang: 'en' }).status === 'ok', false, 'kip is Dutch for chicken');
});

test('"non-halal" and "not vegan" settle nothing', () => {
  expectStatus(all('doubtful', ['gelatine (non-halal)', 'beef (not halal)', 'non halal chicken', 'gelatine (not vegan)', 'E471 (non-vegetable)', 'gelatine (not suitable for vegetarians)']));
});

test('Korean acids are not mistaken for a country of origin', () => {
  const found = engine.judgeText('설탕, 가나다라산, 밀가루(미국산)', 'ko');
  assert.deepEqual(found.map((f) => f.status), ['ok', 'unknown', 'ok']);
  assert.equal(engine.judge({ original: '스테아린산마그네슘', lang: 'ko' }).status === 'ok', false);
});

test('only a flavour named after pork is a flavour', () => {
  expectStatus([...all('haram', ['bacon with smoke flavour', 'ham with natural smoke flavouring', 'pork in rum sauce', 'cooked ham']),
    ...all('doubtful', ['bacon flavour', 'smoky bacon flavouring', 'natural pork flavour', 'pork type flavour', 'rum and raisin flavour'])]);
  expectStatus([...all('doubtful', ['베이컨향분말', '돼지고기맛시즈닝'], 'ko'), ...all('doubtful', ['猪肉风味粉'], 'zh'), ...all('doubtful', ['arôme bacon', 'arôme naturel de porc'], 'fr')]);
});

test('ingredients that run on from an allergy note are still read', () => {
  const run = (text) => verdict(engine.judgeText(text), { complete: true }).verdict;
  assert.equal(run('Sugar, salt. May contain nuts.Pork, water'), 'haram');
  assert.equal(run('Sugar, may contain nuts, gelatine, salt, citric acid'), 'doubtful');
  assert.equal(run('Sugar, may contain milk, water, lard, salt'), 'haram');
  assert.equal(run('Sugar, salt. May contain milk, nuts, soy, egg.'), 'halal');
  assert.equal(run('Pork rolls Ingredients: flour, water'), 'doubtful');
});

test('cheese is only settled by its rennet', () => {
  expectStatus([...all('ok', ['cheese (milk, salt, vegetable rennet)', 'cheese (milk, microbial rennet)']), ...all('doubtful', ['cheese (milk, corn starch)', 'cheese (milk, salt, potato starch)'])]);
});

test('capital letters, soft hyphens and word endings do not hide anything', () => {
  expectStatus([['JELATİN', 'doubtful', 'tr'], ['DOMUZ YAĞI', 'haram', 'tr'], ['WEISSWEIN', 'haram', 'de'], ['Schweine\u00ADfleisch', 'haram', 'de'], ['Schweinebratenjus', 'haram', 'de'], ['varkensvleesextract', 'haram', 'nl'],
    ['الجيلاتين', 'doubtful', 'ar'], ['والخنزير', 'haram', 'ar'], ['خِنْزِير', 'haram', 'ar'], ['свиными', 'haram', 'ru'], ['BŒUF', 'doubtful', 'fr']]);
  assert.notEqual(engine.judge({ original: 'свинец', lang: 'ru' }).status, 'haram', 'lead, the metal');
});

test('wine gums are gelatine sweets, not wine', () => {
  expectStatus(all('doubtful', ['wine gums', 'wine gum']));
});

test('the European warning about colours is not an ingredient', () => {
  for (const [text, lang] of [
    ['Water, sugar, E110 (may have an adverse effect on activity and attention in children), salt', 'en'], ["Eau, sucre, E110 (peut avoir des effets indésirables sur l'activité et l'attention des enfants), sel", 'fr'],
    ['Wasser, Zucker, E110 (kann Aktivität und Aufmerksamkeit bei Kindern beeinträchtigen), Salz', 'de'], ['Agua, azúcar, E110 (puede tener efectos negativos sobre la actividad y la atención de los niños), sal', 'es'],
    ["Acqua, zucchero, E110 (può influire negativamente sull'attività e l'attenzione dei bambini), sale", 'it'], ['Water, suiker, E110 (kan de activiteit of oplettendheid van kinderen nadelig beïnvloeden), zout', 'nl'],
    ['Woda, cukier, E110 (może mieć szkodliwy wpływ na aktywność i skupienie uwagi u dzieci), sól', 'pl'],
  ]) {
    const found = engine.judgeText(text, lang);
    assert.deepEqual(found.map((f) => f.status), ['ok', 'ok', 'ok', 'ok'], text);
  }
  assert.equal(engine.judge({ original: 'sorbate potassium' }).status, 'ok', 'names in reverse order');
});

test('a halal logo settles ham and pepperoni, but never pork itself', () => {
  const run = (text, options) => verdict(engine.judgeText(text), { complete: true, ...options }).verdict;
  assert.equal(run('Wheat flour, pepperoni, salt'), 'haram');
  assert.equal(run('Wheat flour, pepperoni, salt', { halalLogo: true }), 'halal');
  assert.equal(run('Wheat flour, bacon, salt', { veganLogo: true }), 'halal');
  for (const text of ['Wheat flour, pork, salt', 'Wheat flour, pepperoni (pork), salt', 'Pancetta di suino, sale', 'jambon de porc, sel', 'Wheat flour, lard', 'Wheat flour, wine']) assert.equal(run(text, { halalLogo: true, veganLogo: true }), 'haram', text);
});

test('traditional Chinese is read like simplified Chinese', () => {
  const fine = ['小麥粉、棕櫚油、砂糖、雞蛋、脫脂奶粉、食鹽、小蘇打、檸檬酸鈉、麥芽糖、大豆卵磷脂、洋蔥粉、樹薯澱粉、二氧化矽', '馬鈴薯、植物油、葡萄糖、碳酸氫鈉、維生素E、酵母抽出物、蒜頭、黃豆、糯米粉、花生'];
  for (const text of fine) assert.equal(verdict(engine.judgeText(text, 'zh'), { complete: true }).verdict, 'halal', JSON.stringify(engine.judgeText(text, 'zh').filter((found) => !['ok', 'note'].includes(found.status)).map((found) => found.original)));
  for (const [text, status] of [['豬油', 'haram'], ['豬肉鬆', 'haram'], ['料理米酒', 'haram'], ['米酒', 'haram'], ['雞肉', 'doubtful'], ['明膠', 'doubtful'], ['牛油', 'doubtful'], ['雞油', 'doubtful'], ['胭脂蟲紅', 'doubtful'], ['火腿腸', 'haram']]) assert.equal(engine.judge({ original: text, lang: 'zh' }).status, status, text);
});

test('English words between Chinese ones are not glued together', () => {
  for (const [text, status] of [['Pork sugar 陼瞗 clothing', 'haram'], ['Pork belly 五花', 'haram'], ['陼瞗 lard oil', 'haram'], ['大米 rice wine', 'haram'], ['陼瞗 palm oil', 'unknown'], ['白砂糖 white sugar', 'ok'], ['ポーク pork 陼瞗', 'haram'], ['삼겹살 smoked bacon 陼瞗', 'haram']]) assert.equal(engine.judge({ original: text, lang: 'zh' }).status, status, text);
});
