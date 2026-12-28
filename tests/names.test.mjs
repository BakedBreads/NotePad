// What an ingredient is called in an answer. The verdict was right long before the names were:
// corn was "canola", salad dressing "macarons", and vitamin C "paraben".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../app/js/engine.js';
import { useLanguage } from '../app/js/i18n.js';
import { namesOf } from '../app/js/screens/parts.js';
import { normalize } from '../app/js/words.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const data = JSON.parse(read('app/data/ingredients.json'));
const engine = createEngine(data);
const load = async (path) => read(`app/${path}`);

const RIGHT = {
  玉米: 'corn', 粟米: 'corn', 小米: 'millet', 芋头: 'taro', 魔芋粉: 'konjac flour', 冬瓜: 'winter melon', 竹笋: 'bamboo shoots', 木耳: 'wood ear mushroom', 海苔: 'nori', 海带: 'kelp',
  红豆: 'adzuki beans', 豆奶粉: 'soy milk powder', 枸杞: 'goji berries', 山楂: 'hawthorn', 苹果: 'apple', 浓缩苹果汁: 'apple juice concentrate', 腰果: 'cashew nut', 胡麻油: 'flaxseed oil', 亚麻籽油: 'flaxseed oil',
  八角: 'star anise', 甘草: 'liquorice', 陈皮: 'dried tangerine peel', 菊花: 'chrysanthemum flowers', 咖啡因: 'caffeine', 冰糖: 'rock sugar', 海藻糖: 'trehalose', 赤藓糖醇: 'erythritol', 麦芽糖醇: 'maltitol',
  甜蜜素: 'sodium cyclamate', 安赛蜜: 'acesulfame K', 醋磺內酯鉀: 'acesulfame K', 糖精钠: 'saccharin', 纽甜: 'neotame', 苯甲酸钠: 'sodium benzoate', 脱氢乙酸钠: 'sodium dehydroacetate', 乳酸链球菌素: 'nisin', 双乙酸钠: 'sodium diacetate',
  氯化钾: 'potassium chloride', 碳酸钾: 'potassium carbonate', 六偏磷酸钠: 'sodium hexametaphosphate', 琼脂: 'agar', 海藻酸钠: 'sodium alginate', 阿拉伯胶: 'acacia gum', 玉米糖膠: 'xanthan gum', 關華豆膠: 'guar gum', 鹿角菜膠: 'carrageenan',
  辣椒红: 'paprika extract', 栀子黄: 'gardenia yellow', 红曲红: 'red yeast colour', 食用黃色五號: 'sunset yellow FCF', 維他命C: 'vitamin C', 维生素B12: 'vitamin B12', 烟酰胺: 'niacin', 牛磺酸: 'taurine', 胺基乙酸: 'glycine', 琥珀酸二钠: 'disodium succinate',
  牛奶蛋白: 'milk protein', 牛乳蛋白: 'milk protein', 炼乳: 'condensed milk', 蛋黄粉: 'egg yolk', 鳕鱼: 'cod', 鱼露: 'fish sauce', 蟹黄: 'crab roe', 鸭肉: 'duck', 羊肉: 'lamb', 马肉: 'horse meat', 驴肉: 'donkey meat', 火腿: 'ham',
  沙拉酱: 'salad dressing', 蛋糕: 'cake', 饼干: 'biscuits', 白酒: 'baijiu', 啤酒: 'beer', 米酒: 'rice wine', 香料: 'flavouring', 调味料: 'seasoning',
};

test('every Chinese ingredient is called what it is', () => {
  for (const [word, name] of Object.entries(RIGHT)) assert.deepEqual(engine.judgeText(word, 'zh').map(({ english }) => english), [name], word);
});

test('no word is shown under a name that only stands for a whole line of the list', () => {
  const lines = ['macarons', 'frog', 'forbidden animal', 'other meat', 'paraben', 'fresh lemon', 'corn gum', 'canola', 'nuts, beans, fruit and leaves', 'beans and berries', 'vegetables, grains and nuts', 'grains, seeds and vegetables', 'harmless additives', 'more harmless additives', 'plant food', 'sweeteners from plants', 'us food colours', 'bacterial cultures', 'moulds and algae', 'monkey, lion, tiger or bear meat'];
  const allowed = { canola: ['canola', 'kanola'], frog: ['牛蛙', '田鸡'], macarons: ['macarons', '马卡龙'] };
  const wrong = [];
  for (const [lang, words] of Object.entries(data.names)) for (const [word, index] of Object.entries(words)) {
    const [, label] = data.items[index];
    if (lines.includes(label) && word !== normalize(label) && !allowed[label]?.some((one) => word.includes(one))) wrong.push(`${lang} ${word}: ${label}`);
  }
  assert.deepEqual(wrong, []);
});

test('a right name never changes the judgement', () => {
  const status = (word) => engine.judgeText(word, 'zh').map((found) => found.status).join();
  for (const word of ['猪油', '猪皮明胶', '火腿', '叉烧', '白酒', '啤酒', '驴肉', '狗肉', '猪血', '肉松']) assert.equal(status(word), 'haram', word);
  for (const word of ['牛肉', '鸭肉', '羊肉', '明胶', '胶原蛋白肠衣', '调味料', '复合调味料', '羊油', '食用酒精', '马肉']) assert.equal(status(word), 'doubtful', word);
  for (const word of ['玉米', '甜蜜素', '沙拉油', '鳕鱼肉', '牛乳蛋白', '椰果', '豆奶']) assert.equal(status(word), 'ok', word);
});

test('a mix that says what is in it is judged by that', () => {
  assert.deepEqual(engine.judgeText('调味料（食用盐、白砂糖、辣椒）', 'zh').filter(({ status }) => status !== 'ok'), []);
  assert.ok(engine.judgeText('调味料（食用盐、猪肉粉）', 'zh').some(({ status }) => status === 'haram'));
});

test('names are said in the chosen language, and a pack in that language keeps its own words', async () => {
  await useLanguage('id', load);
  await new Promise((resolve) => { setTimeout(resolve, 50); });
  assert.deepEqual(namesOf({ english: 'corn', original: '玉米' }, 'zh'), ['Jagung', '玉米']);
  await useLanguage('zh', load);
  await new Promise((resolve) => { setTimeout(resolve, 50); });
  assert.deepEqual(namesOf({ english: 'lactic ferments', original: '嗜热链球菌' }, 'zh'), ['嗜热链球菌', '']);
  assert.deepEqual(namesOf({ english: 'Monosodium glutamate', original: '增味剂 (621)' }, 'zh')[1], '增味剂 (621)', 'a number is still explained');
  assert.notEqual(namesOf({ english: 'corn', original: 'corn' }, 'zh')[0], 'Corn', 'foreign words on a Chinese pack are translated');
  assert.notEqual(namesOf({ english: 'pork', original: '豚肉' }, 'ja')[0], '豚肉', 'a Japanese pack too');
  await useLanguage('en', load);
  assert.deepEqual(namesOf({ english: 'sodium cyclamate', original: '甜蜜素' }, 'zh'), ['Sodium cyclamate', '甜蜜素']);
});
