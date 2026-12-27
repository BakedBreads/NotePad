// Makes app/data/cn/: ingredients for products with Chinese, Hong Kong, Macau
// and Taiwan barcodes, so that scanning them works at once and without internet.
//
// Sources, both from Open Food Facts (Open Database Licence):
//   .cache/chinese/rows.ndjson   names, typed ingredients and categories
//   .cache/chinese/ocr-*.ndjson  the machine-read text of every pack photo
// tools/fetch-chinese.py downloads them. A photo's text goes through the same
// reader and the same doubts as a photo taken in the app.
import { createReadStream, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createEngine, verdict } from '../app/js/engine.js';
import { readProduct } from '../app/js/check.js';
import { withIdentity } from '../app/js/identity.js';
import { readLabel } from '../app/js/label.js';
import { kindsOf } from '../app/js/products.js';

const cache = new URL('../.cache/chinese/', import.meta.url);
const target = new URL('../app/data/cn/', import.meta.url);
export const SHELVES = 16;
export const shelfOf = (code) => Number(code.slice(-4, -1)) % SHELVES; // the last digit only checks the others

const HEADING = /配\s*料|原\s*料|成\s*[分份]|ingredient|原材料|食品添加/i;
const clean = (text) => String(text ?? '').replace(/<\/?[a-z][^<>]*>/gi, '').replace(/\s+/g, ' ').trim();
const useful = (text) => (/^(?:undefined|null|none|n\/?a|unknown|[-.\s]*)$/i.test(text) || text.length < 2 ? '' : text);

/** The machine's words as the lines the app's own reader makes, turned upright. */
export function toPage({ w, h, l }) {
  const middle = (points) => [points.reduce((sum, [x]) => sum + x, 0) / points.length, points.reduce((sum, [, y]) => sum + y, 0) / points.length];
  const lines = l.map(([text, [a, b, c, d]]) => {
    const [left, right, top, bottom] = [middle([a, d]), middle([b, c]), middle([a, b]), middle([c, d])];
    const [dx, dy] = [right[0] - left[0], right[1] - left[1]];
    const length = Math.hypot(dx, dy) || 1;
    return { text, middle: middle([a, b, c, d]), ux: dx / length, uy: dy / length, w: length, h: Math.hypot(bottom[0] - top[0], bottom[1] - top[1]) };
  }).filter((line) => line.w > 1 && line.h > 1);
  if (!lines.length) return null;
  const sum = lines.filter((line) => line.w > line.h).reduce(([x, y], line) => [x + line.ux * line.w, y + line.uy * line.w], [0, 0]);
  const size = Math.hypot(...sum) || 1;
  const [cos, sin] = sum[0] || sum[1] ? [sum[0] / size, sum[1] / size] : [1, 0];
  const turn = (x, y) => [x * cos + y * sin, -x * sin + y * cos];
  const corners = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => turn(x, y));
  const [minX, minY] = [Math.min(...corners.map(([x]) => x)), Math.min(...corners.map(([, y]) => y))];
  return {
    width: Math.max(...corners.map(([x]) => x)) - minX, height: Math.max(...corners.map(([, y]) => y)) - minY, alphabet: 'cjk', fits: 1,
    lines: lines.map(({ text, middle: [x, y], ux, uy, w: length, h: tall }) => {
      const [cx, cy] = turn(x, y);
      const [vx, vy] = turn(ux, uy);
      return { cx: cx - minX, cy: cy - minY, ux: vx, uy: vy, w: length, h: tall, bend: 0, text, score: 0.99 };
    }),
  };
}

/** The best list among all photos of one pack, or undefined. */
export function bestList(pages, engine) {
  let best;
  for (const raw of pages) {
    if (!HEADING.test(raw.l.map(([text]) => text).join(' '))) continue;
    const page = toPage(raw);
    const label = page && readLabel([page], engine);
    if (label?.found !== 'ingredients' || !label.printed) continue;
    const known = label.findings.filter((found) => found.status !== 'unknown').length;
    // Mostly nonsense, or a single word, helps nobody.
    if (known < 2 || known < label.findings.length * 0.6) continue;
    const worth = known + (label.complete ? 100 : 0);
    if (!best || worth > best.worth) best = { worth, text: label.printed, lang: label.language, complete: label.complete, halal: label.halal };
  }
  return best;
}

/** One product as [name, language, text, more], or undefined when nothing is known about its ingredients. */
function toEntry(row, pages, engine) {
  const typed = Object.fromEntries(Object.entries(row.text).map(([lang, text]) => [lang, useful(clean(text))]).filter(([, text]) => text));
  const name = clean(row.names.zh || row.names.main || row.names.en || Object.values(row.names)[0] || '').slice(0, 60);
  const lang = typed.zh ? 'zh' : typed[row.lang] ? row.lang : typed.main ? row.lang : Object.keys(typed)[0];
  const text = typed[lang] ?? typed.main;
  const more = {};
  const brand = clean(row.brands).split(',')[0].trim().slice(0, 30);
  if (brand && !name.includes(brand)) more.b = brand;
  const kinds = kindsOf(row.cats);
  if (kinds.length) more.k = kinds;
  if (Number.isFinite(row.alcohol) && row.alcohol > 0) more.a = row.alcohol;
  if (row.labels.some((label) => /halal/.test(label) && !/non-halal|not-halal/.test(label))) more.h = 1;
  if (text) {
    if (typed.en && lang !== 'en') more.e = typed.en;
    return [name, lang, text, more];
  }
  const found = pages && bestList(pages, engine);
  if (!found) return kinds.includes('drink') ? [name, row.lang, '', more] : undefined;
  more.r = found.complete ? 2 : 1; // read by a machine: 2 the whole list, 1 a part of it
  if (found.halal) more.h = 1;
  return [name, found.lang || 'zh', found.text, more];
}

// The kinds of snack in the app's guide, by the words in a product's name.
const KINDS = {
  noodles: /方便面|拉面|泡面|拌面|湯麵|即食麵|公仔麵|米线|螺蛳粉|酸辣粉|instant noodle|ramen|noodle/i, crisps: /薯片|薯條|薯条|\bchips\b|crisps/i, biscuits: /饼干|餅乾|曲奇|biscuit|cookie|cracker|苏打|蘇打/i,
  rice: /雪饼|雪餅|仙贝|仙貝|米饼|米餅|锅巴|鍋巴|米果|rice cracker/i, gummies: /软糖|軟糖|qq|gummy|gummi|橡皮糖/i, candy: /奶糖|硬糖|太妃|candy|bonbon|糖果|牛轧|牛軋|toffee/i, jelly: /果冻|果凍|\bjelly\b|蒟蒻|椰果/i,
  latiao: /辣条|辣條|面筋|亲嘴烧|親嘴燒|latiao|la tiao|spicy strip/i, tofu: /豆干|豆乾|豆腐干|素肉|dried tofu|bean curd/i, seaweed: /海苔|紫菜|seaweed|\bnori\b/i, nuts: /瓜子|花生|核桃|腰果|坚果|堅果|杏仁|peanut|\bnuts\b|seeds/i,
  cakes: /蛋糕|面包|麵包|蛋黄派|\bcake|\bbread|mochi|麻糬|麻薯/i, moon: /月饼|月餅|mooncake|moon cake/i, choc: /巧克力|朱古力|chocolat/i, ice: /冰淇淋|雪糕|冰棍|冰棒|ice cream/i, jerky: /牛肉干|牛肉乾|肉干|肉脯|肉松|肉鬆|jerky|floss/i,
  sausage: /火腿肠|火腿腸|香肠|香腸|sausage/i, hotpot: /火锅|火鍋|底料|酱|醬|\bsauce|hot ?pot/i, dumpling: /饺|餃|烧卖|燒賣|馄饨|餛飩|dumpling|gyoza|wonton/i, drinks: /奶茶|饮料|飲料|\btea\b|\bdrink|milk tea|juice/i,
};
// What to watch for, by the group of the ingredient. English names, so i18n.js can say them.
const WATCH = { pork: 'pork', porkish: 'ham', drink: 'rice wine', blood: 'blood', gelatine: 'gelatine', 'gelatine-food': 'gelatine', nucleotide: 'disodium 5\'-ribonucleotides', 'fat-based': 'mono- and diglycerides of fatty acids', emulsifier: 'emulsifier', glycerine: 'glycerol', 'any-fat': 'shortening', 'animal-fat': 'beef tallow', whey: 'whey powder', 'insect-red': 'carmine', shellac: 'shellac', meat: 'chicken', 'meat-flavour': 'meat flavouring', 'mixed-meat': 'sausage', casing: 'casing', cheese: 'cheese', alcohol: 'alcohol', stock: 'chicken bouillon', protein: 'hydrolysed protein', 'gum-base': 'gum base', enzyme: 'enzyme' };

export function guideOf(made, engine) {
  const kinds = Object.keys(KINDS).map((key) => ({ key, halal: 0, doubtful: 0, haram: 0, seen: new Map() }));
  let total = 0;
  for (const [, [name, lang, text, { e: english = '', k = [], a = null, r }]] of made) {
    const kind = kinds.find(({ key }) => KINDS[key].test(name));
    if (!kind) continue;
    const product = { name, lang, text, english, kinds: k, strength: a };
    const findings = r ? withIdentity(product, engine.judgeText(text, lang, { photo: true }), engine) : readProduct(product, engine);
    if (!findings.length) continue;
    total += 1;
    kind[verdict(findings, { complete: true }).verdict] += 1;
    for (const group of new Set(findings.filter(({ status }) => status === 'haram' || status === 'doubtful').map((found) => WATCH[found.group]))) if (group) kind.seen.set(group, (kind.seen.get(group) ?? 0) + 1);
  }
  return { total, kinds: kinds.map(({ seen, ...kind }) => ({ ...kind, watch: [...seen].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name) })) };
}

const linesOf = (file) => createInterface({ input: createReadStream(new URL(file, cache)), crlfDelay: Infinity });

if (!isMainThread) {
  const { part, parts } = workerData;
  const engine = createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url))));
  const mine = (code) => Number(code.slice(-6)) % parts === part;
  const pages = new Map();
  for (const file of readdirSync(cache).filter((name) => /^ocr-.*ndjson$/.test(name))) {
    for await (const line of linesOf(file)) if (line && mine(line.slice(10, 23))) { const { code, pages: found } = JSON.parse(line); pages.set(code, found); }
  }
  const made = [];
  for await (const line of linesOf('rows.ndjson')) {
    if (!line) continue;
    const row = JSON.parse(line);
    if (!mine(row.code)) continue;
    const entry = toEntry(row, pages.get(row.code), engine);
    if (entry) made.push([row.code, entry]);
  }
  parentPort.postMessage(made);
} else if (process.argv[1]?.endsWith('build-snacks.mjs')) {
  const parts = cpus().length;
  const made = (await Promise.all(Array.from({ length: parts }, (_, part) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { part, parts } });
    worker.once('message', resolve);
    worker.once('error', reject);
  })))).flat().sort(([a], [b]) => a.localeCompare(b));
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  const shelves = Array.from({ length: SHELVES }, () => ({}));
  for (const [code, entry] of made) shelves[shelfOf(code)][code] = entry;
  shelves.forEach((shelf, i) => writeFileSync(new URL(`${i}.json`, target), JSON.stringify(shelf)));
  const guide = guideOf(made, createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url)))));
  writeFileSync(new URL('../snack-guide.json', target), JSON.stringify(guide));
  console.log(guide.total, 'in the guide', JSON.stringify(guide.kinds.map(({ key, halal, doubtful, haram }) => `${key} ${halal}/${doubtful}/${haram}`)));
  const read = made.filter(([, [, , , more]]) => more.r);
  console.log(`${made.length} products: ${made.length - read.length} typed by people, ${read.length} read from photos (${read.filter(([, [, , , more]]) => more.r === 2).length} complete)`);
}
