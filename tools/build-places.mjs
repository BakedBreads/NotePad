// Makes app/data/places.json (what to look for and avoid in every country) and
// app/data/flags.json from tools/places.txt and tools/places-words.txt.
// The share of Muslims comes from Wikipedia's "Islam by country" (.cache/islam-by-country.txt),
// the flags from circle-flags (MIT licence, .cache/circle-flags/), without their round mask.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const rows = (path) => read(path).split('\n').filter((line) => line && !line.startsWith('#')).map((line) => line.split('|').map((cell) => cell.trim()));

const GROUPS = { '@eu': 'kebab sausage gelatine rennet law', '@lat': 'lardFry bacon sausage gelatine sea', '@isle': 'bacon sausage gelatine sea', '@afr': 'sign animal sausage' };
// Which word of the local language stands in a tip, when tools/places.txt does not give another one.
const WORD = { sign: 'halal', app: 'halal', lardPastry: 'lard', lardFry: 'lard', bacon: 'ham', gelatine: 'gelatine', import: 'gelatine', wine: 'wine' };

const words = Object.fromEntries(rows('tools/places-words.txt').map(([lang, halal, pork, lard, ham, gelatine, alcohol, wine, card]) => [lang, { halal, pork, lard, ham, gelatine, alcohol, wine, card }]));
const first = (text) => text.split(/[,、،]/)[0].trim();

/** Percent of Muslims by country code. */
function shares() {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const codes = new Map();
  for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { const name = names.of(a + b); if (name !== a + b && !codes.has(name)) codes.set(name, (a + b).toLowerCase()); }
  const others = { 'Bosnia and Herzegovina': 'ba', Myanmar: 'mm', Turkey: 'tr', 'Czech Republic': 'cz', 'Democratic Republic of the Congo': 'cd', 'Republic of the Congo': 'cg', 'Ivory Coast': 'ci', "Côte d'Ivoire": 'ci', Palestine: 'ps', 'State of Palestine': 'ps', 'Hong Kong': 'hk', Macau: 'mo', 'Trinidad and Tobago': 'tt', 'Antigua and Barbuda': 'ag', 'Saint Kitts and Nevis': 'kn', 'Saint Lucia': 'lc', 'Saint Vincent and the Grenadines': 'vc', 'São Tomé and Príncipe': 'st', 'Sao Tome and Principe': 'st', 'East Timor': 'tl', Swaziland: 'sz', Eswatini: 'sz', 'Cape Verde': 'cv', 'Federated States of Micronesia': 'fm', 'The Gambia': 'gm', 'The Bahamas': 'bs', Bahamas: 'bs', 'Vatican City': 'va', Réunion: 're', Reunion: 're', 'Republic of Ireland': 'ie', 'Western Sahara': 'eh', Curaçao: 'cw', 'North Macedonia': 'mk', 'Guernsey': 'gg' };
  const found = {};
  for (const block of read('.cache/islam-by-country.txt').split('\n|-')) {
    const name = /\{\{flagg?\|[^{}]*?\|([^|{}=]+)\}\}/.exec(block)?.[1].trim();
    const code = others[name] ?? codes.get(name);
    if (!code) continue;
    const cells = block.replace(/<ref.*?(?:<\/ref>|\/>)/gs, '').split('\n|').slice(2).map((cell) => cell.replace(/^[^|]*\|/, '').trim());
    const share = Number(/[\d.]+/.exec(cells[2] ?? '')?.[0]);
    if (Number.isFinite(share)) found[code] = share;
  }
  return found;
}

const share = shares();
// Missing in that table, or counted in another way there. Rounded, from Pew Research and national censuses.
Object.assign(share, { cn: 1.7, de: 6.6, ge: 10.7, gw: 46, rs: 4.2, kr: 0.3, kp: 0, vn: 0.1, ye: 99, zw: 0.7, tw: 0.3, bt: 0.2, cg: 1.6, tl: 0.3, vu: 0.1, va: 0, fo: 0.1, re: 4.2, gp: 0.4, gf: 0.9, cw: 0.4, mc: 0.7, st: 0.5, je: 0.2, gg: 0.1, pr: 0.1, gi: 4, xk: 95, eh: 99, yt: 97 });
const level = (percent) => (percent >= 50 ? 'most' : percent >= 9 ? 'many' : percent >= 0.8 ? 'some' : 'few');

const places = {};
for (const [code, langs, marks, tips] of rows('tools/places.txt')) {
  const l = langs.split(',');
  for (const lang of l) if (!words[lang]) throw new Error(`${code}: no words for ${lang}`);
  const list = tips.split(' ').filter(Boolean).flatMap((tip) => (GROUPS[tip] ?? tip).split(' '));
  const t = [...new Set(list)].map((tip) => {
    const [key, word = WORD[key] ? (key === 'app' || key === 'sign' ? first(words[l[0]][WORD[key]]) : words[l[0]][WORD[key]]) : ''] = tip.split(/:(.*)/s);
    return word ? [key, word.replaceAll('_', ' ')] : [key];
  });
  if (share[code] === undefined) console.log(`${code}: no share of Muslims, taken as few`);
  places[code] = { l, m: level(share[code] ?? 0), ...(marks ? { k: marks.split(',').map((mark) => mark.trim()) } : {}), ...(t.length ? { t } : {}) };
}

const flags = {};
for (const code of Object.keys(places)) {
  const svg = read(`.cache/circle-flags/${code}.svg`);
  const inside = /<g mask="url\(#a\)">(.*)<\/g><\/svg>\s*$/s.exec(svg)?.[1];
  if (!inside || /id=|url\(/.test(inside)) throw new Error(`${code}: the flag is built differently`);
  flags[code] = inside;
}

const english = new Set(read('app/lang/en.txt').split('\n').map((line) => line.split('=')[0]));
for (const [code, { t = [] }] of Object.entries(places)) for (const [key, word] of t) {
  if (!english.has(`t.${key}`)) throw new Error(`${code}: no text for the tip "${key}"`);
  const wants = new RegExp(`^t\\.${key}=.*\\{x\\}`, 'm').test(read('app/lang/en.txt'));
  if (wants && !word) console.log(`${code}: the tip "${key}" has no word`);
}
// Which country a phone is in, by its time zone (from the public tz database).
const zones = {};
for (const line of readFileSync('/usr/share/zoneinfo/zone.tab', 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const [code, , zone] = line.split('\t');
  if (places[code.toLowerCase()]) zones[zone] = code.toLowerCase();
}
Object.assign(zones, { 'Asia/Chongqing': 'cn', 'Asia/Harbin': 'cn', 'Asia/Kashgar': 'cn', PRC: 'cn', 'Asia/Calcutta': 'in', 'Asia/Saigon': 'vn', 'Asia/Katmandu': 'np', 'Asia/Rangoon': 'mm', 'Europe/Kiev': 'ua', 'Asia/Dacca': 'bd', 'America/Buenos_Aires': 'ar' });

writeFileSync(new URL('app/data/places.json', root), JSON.stringify({ words, places, zones }));
writeFileSync(new URL('app/data/flags.json', root), JSON.stringify(flags));
const by = Object.groupBy(Object.entries(places), ([, { m }]) => m);
for (const [key, list] of Object.entries(by)) console.log(`${key} (${list.length}): ${list.map(([code]) => `${code} ${share[code] ?? '?'}`).join(', ')}`);
