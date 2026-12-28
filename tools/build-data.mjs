// Builds app/data/ingredients.json, the fixed list the app checks first.
//
//   Singapore's official additive list (tools/muis-2016.json)
// + the Open Food Facts dictionary: names in many languages, family trees and
//   vegan/vegetarian flags (downloaded once into .cache/)
// + our rules (tools/rules.mjs) and extra label words (tools/extra-names.txt),
//   each under its right name (tools/right-names.txt)
//
// Run: npm run data        Add --review to print what needs a human look.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { normalize } from '../app/js/words.js';
import { sourcesIn } from '../app/js/sources.js';
import { CLASSES, DROP_NAMES, E_OVERRIDES, FAMILIES, GROUPS, OVERRIDES, SAME_AS } from './rules.mjs';

const root = new URL('../', import.meta.url);
const review = process.argv.includes('--review');
const RANK = { haram: 3, doubtful: 2, note: 1, ok: 0 };
const worse = (a, b) => (RANK[GROUPS[b].status] > RANK[GROUPS[a].status] ? b : a);

async function dictionary(name) {
  const file = new URL(`.cache/${name}.full.json`, root);
  if (!existsSync(file)) {
    mkdirSync(new URL('.cache/', root), { recursive: true });
    const reply = await fetch(`https://static.openfoodfacts.org/data/taxonomies/${name}.full.json`);
    if (!reply.ok) throw new Error(`Could not download ${name}: ${reply.status}`);
    writeFileSync(file, await reply.text());
  }
  return JSON.parse(readFileSync(file, 'utf8'));
}

const [foods, additives, classes] = await Promise.all(['ingredients', 'additives', 'additives_classes'].map(dictionary));
const official = new Map(JSON.parse(readFileSync(new URL('muis-2016.json', import.meta.url), 'utf8')).additives.map((a) => [a.code, a]));
const log = { undecided: [], risky: [], conflicts: [] };

// --- Additives -------------------------------------------------------------

const withoutRoman = (code) => code.replace(/(\d+[a-z]?)[ivx]+$/, '$1');
const baseCodes = (code) => [...new Set([code, withoutRoman(code), code.match(/^\d+/)[0]])];
const flagOf = (entry) => entry?.vegetarian?.en;

function additiveGroup(code) {
  const steps = baseCodes(code);
  for (const step of steps) if (E_OVERRIDES[step]) return E_OVERRIDES[step];
  const listed = steps.map((step) => official.get(step)).find(Boolean);
  const flags = steps.map((step) => flagOf(additives[`en:e${step}`]));
  const flag = ['no', 'maybe', 'yes'].find((answer) => flags.includes(answer)); // the worst answer counts
  const maybeAnimal = flag === 'maybe' || flag === 'no';
  if (listed?.doubtful) return maybeAnimal ? 'fat-based' : 'listed';
  if (maybeAnimal) {
    if (listed || flag === 'no') log.undecided.push(`E${code} may be animal, needs a rule`);
    return 'fat-based';
  }
  if (listed) return 'made';
  if (flag === 'yes') return 'additive';
  return null;
}

// --- Foods -------------------------------------------------------------------

const parentsOf = (id) => foods[id]?.parents ?? [];
const codeOf = (id) => /^en:e(\d{3,4}[a-z]?(?:[ivx]+)?)$/.exec(id)?.[1];
const ownFamily = (id) => FAMILIES[id] ?? (codeOf(id) ? additiveGroup(codeOf(id)) : undefined);

/** The nearest family up each branch, and the worst of the branches. */
function family(id, seen = new Set()) {
  if (seen.has(id)) return undefined;
  seen.add(id);
  const own = ownFamily(id);
  if (own) return own;
  const found = parentsOf(id).map((parent) => family(parent, seen)).filter(Boolean);
  return found.length ? found.reduce(worse) : undefined;
}

function flag(id, key, seen = new Set()) {
  if (seen.has(id)) return undefined;
  seen.add(id);
  const own = foods[id]?.[key]?.en;
  if (own) return own;
  const found = parentsOf(id).map((parent) => flag(parent, key, seen)).filter(Boolean);
  return found.includes('no') ? 'no' : found.includes('maybe') ? 'maybe' : found[0];
}

const SETTLED = { fish: 'fish', egg: 'egg', microbe: 'microbe', plant: 'plant', vegan: 'plant', vegetarian: 'plant', synthetic: 'additive', halal: 'settled' };

/** "Fish gelatine" and "soya lecithin" name a source that settles the doubt. */
function settle(group, name) {
  const { fix, status } = GROUPS[group];
  if (status === 'ok' || !fix.length) return group;
  const sources = sourcesIn(name);
  if (sources.has('animal')) return group;
  const source = Object.keys(SETTLED).find((key) => fix.includes(key) && sources.has(key));
  if (source) return SETTLED[source];
  return sources.has('othermeat') && (group === 'porkish' || group === 'mixed-meat') ? 'meat' : group;
}

const DRINK_FLAVOUR = /\b(arrack|rum|brandy|whisk(e)?y|bourbon whiskey|wine|beer|cognac|amaretto|kirsch|champagne|liqueur|eggnog|mojito|pina colada|gin|vodka|tequila|sherry)\b/;

const RISKY = /\b(pork|porcine|pigs?|swine|lard|bacon|ham|wines?|beers?|rum|whisk(e)?y|brandy|vodka|liqueurs?|sherry|champagne|cognac|sake|mirin|alcohol|gelatine?|beef|chicken|lamb|mutton|veal|turkey|duck|goose|meat|bovine|animal|rennet|tallow|suet|blood|liver)\b/;
const HARMLESS = /\b(vinegar|vinagre|alcohol free|non alcoholic|(polyvinyl|benzyl) alcohol|fish|cod liver|eggs?|blood orange|microbial|vegetable suet|halal|gooseberry|vegetarian|vegan)\b/;

const labelOf = (id) => foods[id]?.synonyms?.en?.[0] ?? foods[id]?.name?.en ?? Object.values(foods[id]?.name ?? {})[0] ?? id.slice(3).replace(/-/g, ' ');

function classify(id) {
  if (id in OVERRIDES) return OVERRIDES[id];
  const name = labelOf(id);
  let group = family(id);
  if (group) group = settle(group, name);
  else if (flag(id, 'vegan') === 'yes') group = 'plant';
  else if (flag(id, 'vegetarian') === 'yes') group = 'no-meat';
  else return null;
  if (group === 'flavouring' && DRINK_FLAVOUR.test(normalize(name))) return 'drink-flavour';
  if (GROUPS[group].status === 'ok') {
    const plain = normalize(name);
    if (RISKY.test(plain) && !HARMLESS.test(plain)) {
      log.risky.push(`${id} (${group})`);
      return null;
    }
  }
  return group;
}

// --- Put it together ---------------------------------------------------------

// Harmless foods are only kept in languages found on food packs. Anything
// haram, doubtful or noted is kept in every language the dictionary has.
const PACK_LANGUAGES = new Set(`xx en fr de es it pt nl sv da nb nn no fi is pl cs sk hu ro bg hr sr sl bs mk sq el ru uk be et lv lt
  ca eu gl tr az kk uz ky ka hy ar fa ur he hi bn ta te ml mr gu pa ne si id ms tl vi th km lo my ja ko zh mn sw`.split(/\s+/));

const items = [];
const indexOf = new Map();
const names = {};
const curated = new Set();
const dropped = new Set(DROP_NAMES.map(([lang, phrase]) => `${lang}\n${phrase}`));

function addItem(id, label, group) {
  indexOf.set(id, items.length);
  items.push([id, label, group]);
}

function addName(lang, raw, id, byHand = false) {
  if (!PACK_LANGUAGES.has(lang) && GROUPS[items[indexOf.get(id)][2]].status === 'ok') return;
  const phrase = normalize(raw);
  const key = `${lang}\n${phrase}`;
  if (!phrase || dropped.has(key) || dropped.has(`*\n${phrase}`) || /^\d+$/.test(phrase) || phrase.length > 60) return;
  if (phrase.length < 2 && !/\p{Script=Han}/u.test(phrase) && !byHand) return;
  if (curated.has(key) && !byHand) return;
  names[lang] ??= {};
  const index = indexOf.get(id);
  const before = names[lang][phrase];
  if (before !== undefined && before !== index) {
    const [a, b] = [items[before][2], items[index][2]];
    if (GROUPS[a].status !== GROUPS[b].status) log.conflicts.push(`${lang} "${phrase}": ${items[before][0]} ${a} / ${id} ${b}`);
    // Our own spelling beats the dictionary. Otherwise the worse meaning wins.
    if (!(byHand && !curated.has(key)) && worse(a, b) === a) return;
  }
  names[lang][phrase] = index;
  if (byHand) curated.add(key);
}

const withoutCode = (text) => text.replace(/^E\s?\d{3,4}\w*\s+-\s+/i, '');

const isAlias = (id) => codeOf(id) in SAME_AS;

for (const id of Object.keys(foods).sort()) {
  if (isAlias(id)) continue;
  const group = classify(id);
  if (group) addItem(id, withoutCode(labelOf(id)), group);
}
for (const [id, entry] of Object.entries(additives)) {
  const code = codeOf(id);
  if (!code || isAlias(id)) continue;
  const group = additiveGroup(code);
  const label = withoutCode(entry.name?.en ?? '') || entry.synonyms?.en?.find((name) => !/^e\d/i.test(name)) || `E${code}`;
  if (group && indexOf.has(id)) items[indexOf.get(id)][1] = label;
  else if (group) addItem(id, label, group);
}
for (const [id, group] of Object.entries(CLASSES)) if (!indexOf.has(id)) addItem(id, classes[id].synonyms?.en?.[0] ?? id.slice(3), group);

for (const [source, isAdditive] of [[foods, false], [additives, true], [classes, false]]) {
  for (const [id, entry] of Object.entries(source)) {
    if (!indexOf.has(id)) continue;
    const byLang = { ...Object.fromEntries(Object.entries(entry.name ?? {}).map(([lang, name]) => [lang, [name]])) };
    for (const [lang, list] of Object.entries(entry.synonyms ?? {})) byLang[lang] = [...(byLang[lang] ?? []), ...list];
    for (const [lang, list] of Object.entries(byLang)) {
      for (const name of list) if (!/^\s*e\s?\d{3,4}\w*\s*$/i.test(name)) addName(lang, isAdditive ? withoutCode(name) : name, id);
    }
  }
}

// What the dictionary itself calls things in English, before our own words join them.
const inDictionary = new Map(Object.entries(names.en));

// Our own words. Each line of the table is judged one way.
for (const line of readFileSync(new URL('extra-names.txt', import.meta.url), 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [label, group, ...byLang] = line.split('|').map((part) => part.trim());
  if (!GROUPS[group]) throw new Error(`extra-names.txt: unknown group in "${line.slice(0, 60)}"`);
  const known = names.en[normalize(label)];
  let id = known === undefined ? undefined : items[known][0];
  if (id === undefined || items[known][2] !== group) {
    id = `x:${normalize(label).replace(/ /g, '-')}`;
    addItem(id, label, group);
    if (known === undefined || GROUPS[items[known][2]].status !== GROUPS[group].status) addName('en', label, id, true);
    else if (process.argv.includes('--review')) console.log(`own group for "${label}": ${group}, the dictionary says ${items[known][2]}`);
  }
  for (const part of byLang) {
    const [lang, list] = part.split(/:(.*)/s);
    for (const word of list.split(',')) addName(lang.trim(), word, id, true);
  }
}

/** The item with exactly this English name that is judged this way. Made if there is none. */
function called(label, group) {
  const key = normalize(label);
  const known = inDictionary.get(key);
  if (known !== undefined && items[known][2] === group && normalize(items[known][1]) === key) { items[known][1] = label; return known; } // else build-names.mjs still finds its names in other languages
  const id = [`x:${key.replace(/ /g, '-')}`, `x:${key.replace(/ /g, '-')}:${group}`].find((one) => !indexOf.has(one) || (items[indexOf.get(one)][2] === group && normalize(items[indexOf.get(one)][1]) === key));
  if (!indexOf.has(id)) addItem(id, label, group);
  return indexOf.get(id);
}

// On these lines every English word is a thing of its own.
const EACH_ITS_OWN = new Set(['canola', 'beans and berries', 'nuts, beans, fruit and leaves', 'vegetables, grains and nuts', 'grains, seeds and vegetables', 'plant food', 'mushrooms', 'spices', 'sweeteners from plants', 'sugar syrup', 'glucose syrup',
  'harmless additives', 'more harmless additives', 'more fat based additives', 'stearates', 'us food colours', 'mineral', 'vitamins', 'bacterial cultures', 'moulds and algae', 'papaya and pineapple enzymes', 'enzyme treated plants and eggs', 'milk', 'milk in other languages', 'fish',
  'shellfish', 'squid', 'shrimp', 'chicken', 'lamb', 'meat extract', 'offal', 'insect flour', 'monkey, lion, tiger or bear meat', 'soft drink', 'maraschino cherries', 'madeira wine', 'root beer', 'pepsin', 'microbial enzymes']);
for (const line of readFileSync(new URL('extra-names.txt', import.meta.url), 'utf8').split('\n')) {
  const [label, group, ...byLang] = line.split('|').map((part) => part.trim());
  if (line.startsWith('#') || !EACH_ITS_OWN.has(label)) continue;
  for (const word of byLang.find((part) => part.startsWith('en:'))?.slice(3).split(',') ?? []) if (normalize(word) !== normalize(label)) names.en[normalize(word)] = called(word.trim(), group);
}

// Things that are judged alike share a line above. Here each gets its right name, and keeps its judgement.
for (const line of readFileSync(new URL('right-names.txt', import.meta.url), 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [name, ...byLang] = line.split('|').map((part) => part.trim());
  const [label, given] = name.split('+').map((part) => part.trim());
  if (given && !GROUPS[given]) throw new Error(`right-names.txt: unknown group in "${name}"`);
  for (const part of byLang) {
    const [lang, list] = part.split(/:(.*)/s).map((piece) => piece.trim());
    for (const word of list.split(',')) {
      const phrase = normalize(word);
      const before = names[lang]?.[phrase];
      if (before === undefined && !given) throw new Error(`right-names.txt: "${word.trim()}" is not on the list yet, so it needs a group`);
      names[lang][phrase] = called(label, given ?? items[before][2]);
      curated.add(`${lang}\n${phrase}`);
    }
  }
}

// Everyday names in languages where the dictionary has gaps. Only what it does not know yet is added.
// Left out: words that mean something else as well, such as the Hindi word for cheese, which is also "thing".
// "kan" is blood in Turkish and "can" in Norwegian and Dutch. Thai has no spaces, so its short words turn up
// inside longer ones: the word for rum is the end of the word for gram.
const OTHER_MEANINGS = new Set(['चीज़', 'রাম', 'رام', 'روم', 'رم', 'men', 'kan']);
for (const line of readFileSync(new URL('common-names.txt', import.meta.url), 'utf8').split('\n')) {
  if (!line || /^[#@]/.test(line)) continue;
  const [label, ...words] = line.split('|').map((part) => part.trim());
  const index = names.en[normalize(label)];
  if (index === undefined) throw new Error(`common-names.txt: "${label}" is not on the list`);
  ['ms', 'ar', 'tr', 'ur', 'fa', 'bn', 'hi', 'th', 'vi'].forEach((lang, i) => {
    const word = words[i].replace(/\(.*?\)/g, '').trim();
    if ([...word].length > (lang === 'th' ? 5 : 2) && !OTHER_MEANINGS.has(word) && names[lang]?.[normalize(word)] === undefined) addName(lang, word, items[index][0]);
  });
}

const e = {};
for (const code of [...official.keys(), ...Object.keys(additives).map(codeOf).filter(Boolean)]) {
  if (indexOf.has(`en:e${code}`)) e[code] = indexOf.get(`en:e${code}`);
}
for (const [code, same] of Object.entries(SAME_AS)) e[code] = e[same];
for (const [code, entry] of official) {
  if (code in e) continue;
  const group = additiveGroup(code);
  addItem(`en:e${code}`, entry.name, group);
  e[code] = indexOf.get(`en:e${code}`);
  for (const name of entry.name.replace(/\(.*?\)/g, '').split('/')) addName('en', name, `en:e${code}`);
}

/** Traditional characters and the simplified ones they stand for, as far as the names use them. */
async function hanzi() {
  const used = new Set(Object.keys(names.zh).join(''));
  const { default: table } = await import(new URL('.cache/opencc/dict/TSCharacters.js', root));
  const pairs = table.split('|').map((line) => line.split(' ')).filter(([char, simple]) => char !== simple && char.length === 1 && used.has(simple));
  return [pairs.map(([char]) => char).join(''), pairs.map(([, simple]) => simple).join('')];
}

const data = {
  built: new Date().toISOString().slice(0, 10),
  sources: {
    official: 'https://www.muis.gov.sg/halal/Religious-Guidelines/Food-Additives-Listing',
    dictionary: 'https://world.openfoodfacts.org (Open Database License)',
  },
  groups: GROUPS, items, e, names, hanzi: await hanzi(), // characters: OpenCC, Apache License 2.0
};
mkdirSync(new URL('app/data/', root), { recursive: true });
writeFileSync(new URL('app/data/ingredients.json', root), JSON.stringify(data));

const count = Object.groupBy(items, ([, , group]) => GROUPS[group].status);
const phrases = Object.values(names).reduce((sum, list) => sum + Object.keys(list).length, 0);
console.log(`${items.length} ingredients: ${Object.entries(count).map(([key, list]) => `${list.length} ${key}`).join(', ')}`);
console.log(`${phrases} names in ${Object.keys(names).length} languages; left for the AIs: ${Object.keys(foods).filter((id) => !indexOf.has(id)).length}`);
if (log.undecided.length) console.log(`NEEDS A RULE: ${log.undecided.join('; ')}`);
if (review) {
  console.log(`\nRisky names left to the AIs:\n  ${log.risky.join('\n  ')}`);
  console.log(`\nSame word, different result (first one is the dictionary, the second is ours):\n  ${[...new Set(log.conflicts)].join('\n  ')}`);
}
