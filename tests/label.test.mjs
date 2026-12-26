// From loose lines of text in a photo to an ingredient list. The odd spellings
// are real misreads from real label photos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';
import { arrange, findHeadings, readLabel } from '../app/js/label.js';

const engine = createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8')));

const line = (text, x, y, { h = 20, score = 0.99, w = text.length * h * 0.5, ux = 1, uy = 0 } = {}) => ({ text, score, cx: x + w / 2, cy: y, w, h, ux, uy });
const page = (lines, size = {}) => ({ width: 1000, height: 800, lines, ...size });
/** Lines of print under each other, well inside the picture. */
const block = (texts, { x = 100, y = 100, ...rest } = {}) => texts.map((text, i) => line(text, x, y + i * 26, rest));
const read = (...pages) => readLabel(pages, engine);
const answer = (label) => (label.found === 'ingredients' ? verdict(label.findings, { complete: label.complete }).verdict : label.found);
const texts = (lines) => arrange(lines).map((part) => part.text);

// --- putting lines in order ---------------------------------------------------------------

test('lines are read from top to bottom and cut words are joined again', () => {
  const lines = block(['Zutaten: Zucker, Geschmacksver-', 'stärker, Salz, Soja- und', 'Palmöl, WEIZEN-', 'MEHL.']);
  assert.deepEqual(texts([lines[2], lines[0], lines[3], lines[1]]), ['Zutaten: Zucker, Geschmacksverstärker, Salz, Soja- und Palmöl, WEIZENMEHL.']);
});

test('columns that stand side by side are not mixed', () => {
  const left = block(['INGREDIENTS: POTATOES,', 'SUNFLOWER OIL, SALT.'], { x: 100 });
  const right = block(['INGREDIENTS: POTATOES,', 'WHEY, CHEDDAR CHEESE.'], { x: 100 + 22 * 10 + 36 });
  assert.deepEqual(texts([...left, ...right]), ['INGREDIENTS: POTATOES, SUNFLOWER OIL, SALT.', 'INGREDIENTS: POTATOES, WHEY, CHEDDAR CHEESE.']);
});

test('pieces of one printed line are put back together', () => {
  assert.deepEqual(texts([line('oil, salt', 215, 101), line('Sugar, palm', 100, 100), line('and milk', 100, 126)]), ['Sugar, palm oil, salt and milk']);
});

test('a slanted, sideways or upside-down pack is read the same way', () => {
  const rows = ['Ingredients: sugar, palm', 'oil, wheat flour, salt,', 'milk powder.'];
  for (const degrees of [0, 12, -20, 90, 180, 270]) {
    const turn = (degrees * Math.PI) / 180; const [ux, uy] = [Math.cos(turn), Math.sin(turn)];
    const lines = block(rows).map((l) => ({ ...l, cx: 400 + l.cx * ux - l.cy * uy, cy: 400 + l.cx * uy + l.cy * ux, ux, uy }));
    assert.deepEqual(texts(lines), ['Ingredients: sugar, palm oil, wheat flour, salt, milk powder.'], `${degrees} degrees`);
  }
});

// --- finding the start of a list -----------------------------------------------------------

test('the word "ingredients" is found in many languages, even when misread or without a colon', () => {
  const starts = {
    'Ingredients: Sugar, salt': 'Sugar', 'NGREDIENTS: POTATOES, SALT': 'POTATOES', 'Ingrédients. Riz noir* 45%': 'Riz', 'Ingnédients: Porc maigre': 'Porc', 'INGRÉDIENTS Eau, lentilles': 'Eau',
    'Irgrédients: 31% crème de cacao': '31%', 'Tomate frito. INGREDIENTES Tomate pelado': 'Tomate pelado', 'made from rice Ingredients 47% Rice, Water': '47%', 'Zutaten Dinkelmehl* 52 %': 'Dinkelmehl',
    'İindekiler: Su, şeker': 'Su', 'TR Çubuk Kraker, içindekiler Buğday unu': 'Buğday', 'SKADNIKI: Izolat białka': 'Izolat', 'KOMPOSISI : Pati Kentang': 'Pati', 'Komposisi Gula, garam': 'Gula', 'Composition : Farine de blé': 'Farine',
    '名称/和生菓子原材料名/つぶあん（小豆': 'つぶあん', '原材料名：小麦粉、砂糖': '小麦粉', '配料：小麦粉、白砂糖': '小麦粉', '원재료명 설탕, 밀가루': '설탕', '원재료명 및 함량: 설탕': '설탕', 'ส่วนประกอบโดยประมาณ: น้ำตาล 42%': 'น้ำตาล', 'ส่วนประกอบสำคัญ แป้งสาลี': 'แป้งสาลี',
    'Состав: сахар, мука': 'сахар', 'المكونات: سكر، ملح': 'سكر', 'INGREDIËNTEN: 95% Varkensvlees': '95%', 'Ingredienser: vatten, socker': 'vatten', 'Thành phần: Đường, muối': 'Đường',
  };
  for (const [text, first] of Object.entries(starts)) {
    const found = findHeadings(text);
    assert.equal(found.length, 1, `${text} has one start, not ${found.length}`);
    assert.ok(text.slice(found[0].end).startsWith(first), `"${text}" starts at "${first}", not at "${text.slice(found[0].end)}"`);
  }
});

test('"ingredients" inside a sentence is not the start of a list', () => {
  for (const text of ['For allergens, see ingredients in bold', '*Ingrédients issus de l’agriculture biologique', 'aus besten Zutaten hergestellt', '*Organic ingredients', 'without artificial ingredients', 'Lista de ingredientes en negrita', '100% natural ingredients and no nonsense', 'Ingredienti per 4 persone']) {
    assert.deepEqual(findHeadings(text), [], text);
  }
});

// --- where a list stops ------------------------------------------------------------------------

test('addresses, advice and tables around the list are left out', () => {
  const harmless = [
    ['Boisson rafraîchissante. Ingrédients : eau de source, sucre,', 'arôme naturel de citron. Agiter avant de servir. Se boit', 'très frais. Commercialisé par Orangina Schweppes France.'],
    ['INGREDIENTS: WHEAT FLOUR, CORN OIL, SUGAR, SALT.', 'CONTAINS WHEAT. DIST. AND SOLD EXCLUSIVELY BY:', "TRADER JOE'S, MONROVIA, CA 91016", 'PRODUCT OF INDIA'],
    ['Gurkentopf mit krummen Gurken, süß-sauer eingelegt', 'Zutaten: Gurken, Wasser, Zucker, Branntweinessig, Salz.', 'Ungeöffnet mindestens haltbar bis: siehe Deckel', 'MEIKO Konservenfabrik Franz Meier GmbH & Co. KG'],
    ['Ingrédients : lait entier, sucre de canne, ferments', 'lactiques. Lait d’origine France. À consommer jusqu’au :', 'voir sur la capsule À conserver à +6°C LA SEIGLERIE'],
    ['Ingrédients : farine de seigle, miel, sel. A servir en toast', 'légèrement grillé.'],
    ['Ingrédients : jus de citron, sucre. A consommer de préférence', 'avant le : voir sur le fond de la boîte. Service consommateurs :', 'Orangina, CS 80491 - 13593 Aix-en-Provence'],
    ['Ingredients: Wheatflour, Salt, Yeast. Forallergens see', 'ingredients in BOLD To find outmore, check the label, the', 'ticketor justask us.'],
    ['Zutaten: Rapsöl, Weizenmehl, Salz. "Wir verwenden Eier aus', 'Freilandhaltung.'],
    ['Ingredients: Wheatflour, Salt, Yeast. To find outmore, check', 'the label, the ticketorjustask us. Try our app.'],
    ['Ingrédients : jus de citron, sucre. À conserver au frais.', 'Appel non surtaxé.'],
    ['INGREDIENTS: Potato Flour, Sugar, Salt. NO ARTIFICIAL COLOURS,', 'FLAVOURS OR HYDROGENATED FAT.'],
    ['Ingredients: Potato, Salt. Reference Intake of an Average Adult', 'Energy 8400kJ/2000kcal, Fat 70g, Saturates 20g, Sugars 90g.'],
    ['Ingrédients : farine de blé, sucre, jaune d’cuf, sel. Sans', 'colorant ni conservateur.'],
    ['INGREDIENTES: Harina Fortificada, vitaminas (niacina, ac.', 'pantoténico, ac. fólico).'],
  ];
  for (const rows of harmless) { const label = read(page(block(rows))); assert.equal(answer(label), 'halal', `${rows[0]} → ${JSON.stringify(label.findings.filter((found) => !['ok', 'note'].includes(found.status)).map((found) => found.original))}`); }
});

test('advice words inside a list do not cut it off', () => {
  // A real muesli: the cheese came after "glutenfrei" and was lost.
  const cut = {
    'Zutaten: Haferflocken glutenfrei* (71g**), Emmentaler* (21g**), Sonnenblumenöl* (7g**), Leinsaat*, Meersalz.': 'doubtful',
    'Ingredients: oats (gluten free), sugar, gelatine, salt.': 'doubtful',
    'Ingredients: tomatoes, no added sugar, water, cheese, salt.': 'doubtful',
    'Ingrédients : farine sans gluten, sucre, sel, gélatine, huile.': 'doubtful',
    'Ingredients: beans, water, suitable for vegans, sugar, salt, whey, starch.': 'doubtful',
    'Ingredientes: agua, conservar, azúcar, sal, gelatina, harina.': 'doubtful',
    '配料：小麦粉、贮存、白砂糖、明胶、食用盐、水。': 'doubtful',
    'Ingredients: oats, wheat, preparation, cheese.': 'doubtful',
    'Zutaten: Mehl, Salz, Zubereitung, Speck.': 'haram',
  };
  for (const [text, want] of Object.entries(cut)) assert.equal(answer(read(page([line(text, 60, 100, { w: 800 })]))), want, text);
  for (const text of ['Ingredients: oats, salt. Nutrition facts per 100 g: energy 1472 kJ, fat, saturates, carbohydrate, sugars, protein, salt', 'Ingredients: oats, salt. Typical values: fat 3 g, carbohydrate 70 g, sugars 1 g, protein 8 g, salt 0 g']) assert.equal(answer(read(page([line(text, 60, 100, { w: 800 })]))), 'halal', text);
});

test('an ingredient after a full stop still counts', () => {
  assert.equal(answer(read(page(block(['Ingredients: sugar, wheat flour, salt. Lard, milk.'])))), 'haram');
  assert.equal(answer(read(page(block(['Ingredients: sugar, wheat flour. Zyxamine.'])))), 'doubtful');
  assert.equal(answer(read(page(block(['Ingredients: sugar, salt. Filling: gelatine, sugar.'])))), 'doubtful');
});

test('pork or wine printed next to the list is not ignored', () => {
  const label = read(page(block(['Pork pie. Ingredients: wheat flour, water, salt, meat', 'extract, pepper.'])));
  assert.notEqual(answer(label), 'halal');
});

test('a list that starts under its heading is found', () => {
  const label = read(page([line('INGREDIENTS', 300, 100, { h: 30 }), ...block(['Sugar, palm oil, wheat flour,', 'lard, salt.'], { y: 150 })]));
  assert.equal(answer(label), 'haram');
});

test('every list on the pack counts', () => {
  const variety = [...block(['INGREDIENTS: POTATOES, OIL,', 'SALT.'], { x: 60 }), ...block(['INGREDIENTS: POTATOES, OIL,', 'GELATIN, SALT.'], { x: 500 })];
  assert.equal(answer(read(page(variety))), 'doubtful');
  // The French half leaves out what the German half says
  const languages = block(['Zutaten: Zucker, Weizenmehl, Schweineschmalz, Salz.', 'Ingrédients : sucre, farine de blé, sel.']);
  assert.equal(answer(read(page(languages))), 'haram');
});

test('one language that reads well is enough when another is damaged', () => {
  const label = read(page(block(['Zutaten: Zucker, Weizenmehl, Palmöl, Salz.', 'Ingrédients : sucre, farinxq de blwzk, huile de palme, sel.'])));
  assert.equal(answer(label), 'halal');
});

// --- when part of it is missing ----------------------------------------------------------------------

test('a list that runs off the photo is not complete', () => {
  const bottom = page(block(['Ingredients: sugar, wheat flour,', 'palm oil, salt, milk'], { y: 755 }), {});
  assert.equal(read(bottom).complete, false, 'cut off at the bottom');
  const side = page(block(['gredients: sugar, wheat', 'lm oil, salt, milk pow', 'coa butter, gelati'], { x: 0 }));
  assert.equal(read(side).complete, false, 'cut off at the side');
  const open = page(block(['Ingredients: potatoes, vegetable oil (contains one or']));
  assert.equal(read(open).complete, false, 'stops inside brackets');
  assert.equal(read(page(block(['Ingredients: sugar, wheat flour,', 'palm oil, salt, milk.']))).complete, true);
});

test('a photo that is cropped close to the print is still complete', () => {
  const tight = (rows) => page(block(rows, { x: 1, y: 11 }), { width: 330, height: 26 * rows.length + 4 });
  assert.equal(read(tight(['Ingredients: sugar, wheat flour,', 'palm oil, salt, milk powder,', 'cocoa butter, sunflower oil.'])).complete, true);
  assert.equal(read(tight(['Zutaten: Zucker, Weizen, Hafer-', 'flocken, Palmöl, Sonnenblu-', 'menöl, Kakaobutter, Salz.'])).complete, true, 'words continue on the next line');
  assert.equal(read(tight(['Ingredients: sugar, wheat fl', 'palm oil, salt, milk pow', 'cocoa butter, sunflow'])).complete, false, 'words are cut in half');
});

test('a list without its beginning is read but never called complete', () => {
  const label = read(page(block(['sugar, palm oil, wheat flour, salt,', 'milk powder, citric acid.'])));
  assert.equal(label.found, 'ingredients');
  assert.equal(label.complete, false);
  assert.equal(answer(label), 'doubtful');
});

test('the rest of the list can come from a second photo', () => {
  const first = page(block(['Ingredients: sugar, wheat flour,', 'palm oil, salt,'], { y: 755 }));
  const second = page(block(['palm oil, salt, milk powder,', 'gelatine.']));
  const label = read(first, second);
  assert.equal(label.complete, true);
  assert.equal(answer(label), 'doubtful');
  assert.ok(label.findings.some((found) => found.group === 'gelatine'));
});

test('a line that is hard to read keeps the answer yellow', () => {
  const lines = block(['Ingredients: sugar, wheat flour,', 'gxla tnie qqe', 'palm oil, salt.']);
  lines[1].score = 0.42;
  const label = read(page(lines));
  assert.equal(answer(label), 'doubtful');
  assert.ok(label.findings.some((found) => /hard to read/.test(found.why)), JSON.stringify(label.findings));
  assert.equal(label.printed, 'sugar, wheat flour, … palm oil, salt.');
});

test('lines that were seen but not read, or are missing, keep the answer yellow', () => {
  // A real bottle: three curved lines between the heading and the last line were lost.
  const unread = [line('Ingrédients :', 300, 100, { h: 30 }), line('', 100, 150, { w: 600 }), line('', 100, 180, { w: 600 }), line('conservateur : sorbate de potassium.', 200, 210)];
  assert.equal(answer(read(page(unread))), 'doubtful', 'lines without letters');
  const gap = [line('Ingrédients :', 300, 100, { h: 30 }), line('conservateur : sorbate de potassium.', 200, 230)];
  assert.equal(answer(read(page(gap))), 'unreadable', 'a gap under the heading');
  gap[1].cy = 165;
  assert.equal(answer(read(page(gap))), 'doubtful', 'a smaller gap');
  const middle = [...block(['Ingredients: sugar, wheat flour, salt,']), line('palm oil, milk.', 100, 100 + 26 * 4)];
  assert.equal(answer(read(page(middle))), 'doubtful', 'a gap in the middle');
  const smudge = [...block(['Ingredients: sugar, wheat flour,', 'palm oil, salt.']), line('', 700, 113, { w: 24 })];
  assert.equal(answer(read(page(smudge))), 'halal', 'a dot next to the list is no line');
});

test('curved lines stay in order', () => {
  const bend = -0.0004; // the ends are higher than the middle
  const lines = ['Ingredients: sugar, wheat flour, palm oil, milk powder,', 'cocoa butter, salt, sunflower oil, glucose syrup,', 'gelatine, citric acid.'].map((text, i) => ({ ...line(text, 100, 100 + i * 30), bend }));
  lines[2].cy -= 0.0004 * (lines[1].cx - lines[2].cx) ** 2; // a short last line stands where the print is higher
  lines[2].ux = Math.cos(0.12); lines[2].uy = Math.sin(0.12);
  assert.deepEqual(texts(lines), ['Ingredients: sugar, wheat flour, palm oil, milk powder, cocoa butter, salt, sunflower oil, glucose syrup, gelatine, citric acid.']);
});

test('a photo without a list, or too blurry to read, says so', () => {
  assert.equal(read(page([])).found, 'no_ingredients');
  assert.equal(read(page(block(['HARIBO', 'Chamallows', 'Kids and grown-ups love it so']))).found, 'no_ingredients');
  assert.equal(read(page(block(['Ingr lk', 'e o oie', 'se le e', 'ie le'], { score: 0.35 }))).found, 'unreadable');
  assert.equal(read(page(block(['Energy 1472 kJ', 'Fat 3,3g', 'Salt 0g', 'Protein 8,2g']))).found, 'no_ingredients', 'a nutrition table is no list');
});

test('a halal mark in letters is noticed, and "not halal" is not', () => {
  assert.equal(read(page(block(['清真食品 配料：牛肉、食用盐、白砂糖、酱油。']))).halal, '清真');
  assert.equal(read(page(block(['HALAL', 'Ingredients: beef, salt, sugar.']))).halal, 'HALAL');
  assert.equal(read(page(block(['Non-halal. Ingredients: beef, salt, sugar.']))).halal, '');
  assert.equal(read(page(block(['非清真 配料：牛肉、食用盐、白砂糖。']))).halal, '');
});

test('a Chinese label is read from 配料 to the dates and addresses', () => {
  const rows = ['产品名称：苏打饼干 配料：小麦粉、食用植物油、白砂糖、', '麦芽糊精、食用盐、酵母、食品添加剂（碳酸氢钠、碳酸氢铵、', '磷脂）、食用香精。生产日期：见包装 保质期：12个月', '贮存条件：阴凉干燥处 生产商：某某食品有限公司', '地址：广东省东莞市'];
  const label = read(page(block(rows, { w: 700 })));
  assert.equal(answer(label), 'halal', JSON.stringify(label.findings.filter((found) => !['ok', 'note'].includes(found.status))));
  assert.match(label.printed, /^小麦粉、.*食用香精。?$/);
  assert.equal(answer(read(page(block(['配料表：小麦粉、猪油、白砂糖、', '食用盐。'], { w: 700 })))), 'haram');
});

test('what was read is kept, so the person can compare it with the pack', () => {
  const label = read(page(block(['Chocolate bar. Ingredients: Sugar, cocoa', 'butter, milk. Best before: see lid'])));
  assert.equal(label.printed, 'Sugar, cocoa butter, milk.');
});
