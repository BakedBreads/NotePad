// Makes app/data/names/<language>.json: what the ingredients on the app's list
// are called in each language of the app, so an answer about a Korean pack can
// be read in Indonesian. English names are the keys.
// Our own words (the first one in tools/extra-names.txt) come before those of
// the Open Food Facts dictionary (Open Database Licence).
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { normalize } from '../app/js/words.js';
import { traditional } from './hant.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const { items, names } = JSON.parse(read('app/data/ingredients.json'));
const dictionary = { ...JSON.parse(read('.cache/ingredients.full.json')), ...JSON.parse(read('.cache/additives.full.json')) };
// Items of our own are looked up by their English name.
const byEnglish = new Map();
for (const entry of Object.values(dictionary)) for (const name of [entry.name?.en, ...(entry.synonyms?.en ?? [])]) if (name && !/^e\s?\d{3}/i.test(name) && !byEnglish.has(normalize(name))) byEnglish.set(normalize(name), entry);

/** Our own names: { lang: { "sugar": "白砂糖" } }. */
const own = {};
for (const line of read('tools/extra-names.txt').split('\n')) {
  const [label, , list] = line.split('|').map((part) => part?.trim());
  if (!list || line.startsWith('#')) continue;
  for (const part of list.split(';')) {
    const [, lang, words] = /^\s*([a-z-]+)\s*:\s*(.+)$/i.exec(part) ?? [];
    if (lang) (own[lang] ??= {})[normalize(label)] ??= words.split(',')[0].trim();
  }
}
// Names that the dictionary does not have, or has wrong, for what people meet most.
const fixed = {
  zh: { sugar: '白砂糖', water: '水', salt: '食用盐', pork: '猪肉', lard: '猪油', beef: '牛肉', chicken: '鸡肉', gelatine: '明胶', 'soy sauce': '酱油', wine: '葡萄酒', alcohol: '酒精', cheese: '奶酪', 'whey powder': '乳清粉', shortening: '起酥油', 'e471': '单，双甘油脂肪酸酯', 'mono- and diglycerides of fatty acids': '单，双甘油脂肪酸酯', milk: '牛奶', butter: '黄油', egg: '鸡蛋', wheat: '小麦', 'wheat flour': '小麦粉', yeast: '酵母', meat: '肉', ham: '火腿', bacon: '培根', beer: '啤酒', blood: '血', glycerol: '甘油', flavouring: '食用香精', emulsifier: '乳化剂', carmine: '胭脂虫红', cochineal: '胭脂虫红', shellac: '虫胶', rice: '大米', 'palm oil': '棕榈油', 'vegetable oil': '植物油' },
  id: { sugar: 'gula', water: 'air', salt: 'garam', pork: 'babi', lard: 'lemak babi', beef: 'daging sapi', chicken: 'daging ayam', gelatine: 'gelatin', 'soy sauce': 'kecap asin', wine: 'wine (anggur)', alcohol: 'alkohol', cheese: 'keju', 'whey powder': 'bubuk whey', shortening: 'shortening', milk: 'susu', butter: 'mentega', egg: 'telur', wheat: 'gandum', 'wheat flour': 'tepung terigu', yeast: 'ragi', meat: 'daging', ham: 'ham', bacon: 'bacon', beer: 'bir', blood: 'darah', glycerol: 'gliserol', flavouring: 'perisa', emulsifier: 'pengemulsi', carmine: 'karmin', cochineal: 'karmin (cochineal)', rice: 'beras', 'palm oil': 'minyak sawit', 'vegetable oil': 'minyak nabati', starch: 'pati', 'corn starch': 'tepung maizena', garlic: 'bawang putih', onion: 'bawang bombai', chilli: 'cabai', pepper: 'lada', 'citric acid': 'asam sitrat', honey: 'madu', fish: 'ikan', shrimp: 'udang', soy: 'kedelai', vinegar: 'cuka', cocoa: 'kakao', 'cocoa powder': 'kakao bubuk', chocolate: 'cokelat', potato: 'kentang', corn: 'jagung', tomato: 'tomat', peanut: 'kacang tanah', coconut: 'kelapa', 'coconut milk': 'santan', tea: 'teh', coffee: 'kopi', fruit: 'buah', spices: 'rempah', turmeric: 'kunyit', ginger: 'jahe', cinnamon: 'kayu manis', vanilla: 'vanila', enzymes: 'enzim', enzyme: 'enzim', rennet: 'rennet', 'monosodium glutamate': 'mononatrium glutamat (MSG)', 'sodium hydrogen carbonate': 'natrium bikarbonat', caramel: 'karamel', 'glucose syrup': 'sirup glukosa', 'skimmed milk powder': 'susu bubuk skim', 'whole milk powder': 'susu bubuk', cream: 'krim', yogurt: 'yogurt', 'powdered sugar': 'gula halus', 'brown sugar': 'gula merah', dextrose: 'dekstrosa', lecithin: 'lesitin', 'soya lecithin': 'lesitin kedelai', sorbitol: 'sorbitol', 'food colour': 'pewarna', colour: 'pewarna', preservative: 'pengawet', antioxidant: 'antioksidan', thickener: 'pengental', stabiliser: 'penstabil' },
};

/** The same from tools/common-names.txt: { lang: { "sugar": "gula" } }. */
const common = {};
const COLUMNS = ['ms', 'ar', 'tr', 'ur', 'fa', 'bn', 'hi', 'th', 'vi', 'ko', 'id'];
for (const line of read('tools/common-names.txt').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  if (line.startsWith('@')) for (const pair of line.slice(4).split(';')) { const [label, word] = pair.split('='); (common[line.slice(1, 3)] ??= {})[normalize(label)] = word.trim(); }
  else { const [label, ...words] = line.split('|').map((part) => part.trim()); COLUMNS.forEach((lang, i) => { (common[lang] ??= {})[normalize(label)] = words[i]; }); }
}

// The dictionary mixes both kinds of Chinese characters.
const { default: table } = await import(new URL('.cache/opencc/dict/TSCharacters.js', root));
const short = new Map(table.split('|').map((line) => line.split(' ').slice(0, 2)));
const simplified = (text) => text.replace(/\p{Script=Han}/gu, (char) => short.get(char) ?? char);

const tidy = (text) => String(text ?? '').replace(/^E\s?\d{3,4}\w*\s*[-–]\s*/i, '').trim();
const languages = readdirSync(new URL('app/lang/', root)).map((file) => file.slice(0, -4)).filter((code) => !['en', 'zh-Hant'].includes(code));
const folder = new URL('app/data/names/', root);
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
for (const lang of languages) {
  const made = {};
  const listed = new Map(); // the first name on the app's own list
  for (const [name, index] of Object.entries(names[lang] ?? {})) if (!listed.has(index)) listed.set(index, name);
  for (const [index, [id, label]] of items.entries()) {
    const key = normalize(label);
    const entry = (dictionary[id] ?? byEnglish.get(key))?.name?.[lang];
    const word = fixed[lang]?.[key] ?? common[lang]?.[key] ?? own[lang]?.[key] ?? (entry && !/^e\s?\d{3}/i.test(tidy(entry)) ? tidy(entry) : listed.get(index));
    if (word && word.length < 60 && normalize(word) !== key) made[key] ??= lang === 'zh' ? simplified(word) : word;
  }
  writeFileSync(new URL(`${lang}.json`, folder), JSON.stringify(made));
  if (lang === 'zh') writeFileSync(new URL('zh-Hant.json', folder), JSON.stringify(Object.fromEntries(Object.entries(made).map(([key, word]) => [key, traditional(word)]))));
  console.log(lang, Object.keys(made).length, 'names', JSON.stringify(Object.entries(made).filter((_, i) => i % Math.ceil(Object.keys(made).length / 12) === 0)));
}
