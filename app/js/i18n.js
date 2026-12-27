// The app's languages. Every text stands in app/lang/<code>.txt, one line each.
// The checker speaks English only, so its sentences are looked up by their
// English text and said in the chosen language.
import { normalize } from './words.js';

/** Languages the app speaks: their own name, and the country whose flag stands for them when none was picked. */
export const LANGUAGES = {
  en: { name: 'English', place: 'gb' },
  zh: { name: '简体中文', place: 'cn', tag: 'zh-Hans' },
  'zh-Hant': { name: '繁體中文', place: 'hk' },
  id: { name: 'Bahasa Indonesia', place: 'id' },
  ms: { name: 'Bahasa Melayu', place: 'my' },
  ar: { name: 'العربية', place: 'sa', rtl: true },
  tr: { name: 'Türkçe', place: 'tr' },
  ur: { name: 'اردو', place: 'pk', rtl: true },
  fa: { name: 'فارسی', place: 'ir', rtl: true },
  bn: { name: 'বাংলা', place: 'bd' },
  hi: { name: 'हिन्दी', place: 'in' },
  fr: { name: 'Français', place: 'fr' },
  de: { name: 'Deutsch', place: 'de' },
  es: { name: 'Español', place: 'es' },
  pt: { name: 'Português', place: 'pt' },
  it: { name: 'Italiano', place: 'it' },
  nl: { name: 'Nederlands', place: 'nl' },
  ru: { name: 'Русский', place: 'ru' },
  ja: { name: '日本語', place: 'jp' },
  ko: { name: '한국어', place: 'kr' },
  th: { name: 'ไทย', place: 'th' },
  vi: { name: 'Tiếng Việt', place: 'vn' },
};

let english = {};
let texts = {};
let names = {};
let current = 'en';
let exact = new Map(); // the checker's sentences without gaps
let patterns = []; // and those with gaps, as patterns
let naming = Promise.resolve(); // the names of ingredients may come a little later

const parse = (file) => Object.fromEntries(file.split('\n').filter((line) => line && !line.startsWith('#')).map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()]));
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (gap, key) => values[key] ?? gap);
const SAYS = /^(?:say|why|err)\./;

/**
 * Learns the English texts and those of `code`. `load(path)` gives a file of the app as text.
 * `still()` says whether this language is wanted when its texts arrive, which can be late.
 */
export async function useLanguage(code, load, still = () => true) {
  const next = LANGUAGES[code] ? code : 'en';
  const [first, own] = await Promise.all([Object.keys(english).length ? english : load('lang/en.txt').then(parse), next === 'en' ? {} : load(`lang/${next}.txt`).then(parse)]);
  if (!still()) return current;
  [english, texts, names, current] = [first, own, {}, next];
  if (next !== 'en') naming = load(`data/names/${next}.json`).then((file) => { if (current === next) names = JSON.parse(file); }).catch(() => {});
  exact = new Map();
  patterns = [];
  for (const [key, text] of Object.entries(english)) {
    if (!SAYS.test(key)) continue;
    if (!text.includes('{')) { exact.set(text, key); continue; }
    const gaps = [];
    const source = text.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (gap, name) => { gaps.push(name); return name === 'y' && text.includes('”{y}') ? '(.*?)' : '(.+?)'; });
    patterns.push({ key, gaps, pattern: new RegExp(`^${source}$`, 'su') });
  }
  if (globalThis.document) {
    document.documentElement.lang = LANGUAGES[next].tag ?? next;
    document.documentElement.dir = LANGUAGES[next].rtl ? 'rtl' : 'ltr';
  }
  return next;
}

/** Resolves when ingredients have their names in the chosen language too. */
export const namesReady = () => naming;

export const language = () => current;

/** A text of the app, with its gaps filled. */
export const t = (key, values = {}) => fill(texts[key] ?? english[key] ?? key, values);

/** What an ingredient is called in the chosen language, or its English name. "rice, lard" are two names. */
export function nameIn(name) {
  if (!name || current === 'en') return name;
  const whole = names[normalize(name)] ?? sentence(name);
  if (whole) return whole;
  const parts = name.split(', ');
  if (parts.length < 2) return name;
  const all = parts.map((part) => names[normalize(part)]);
  return all.every(Boolean) ? all.join(current === 'zh' || current === 'zh-Hant' || current === 'ja' ? '、' : current === 'ar' || current === 'ur' || current === 'fa' ? '، ' : ', ') : name;
}

const VERDICTS = { halal: 'halal', haram: 'haram', doubtful: 'doubtful' };
function sentence(text) {
  const key = exact.get(text);
  if (key) return t(key);
  for (const { key: found, gaps, pattern } of patterns) {
    const match = pattern.exec(text);
    if (match) return t(found, Object.fromEntries(gaps.map((gap, i) => [gap, VERDICTS[match[i + 1]] ? t(VERDICTS[match[i + 1]]).toLowerCase() : match[i + 1]])));
  }
  return undefined;
}

/** A sentence of the checker in the chosen language. What it does not know, such as an AI's own words, stays as it is. */
export const say = (text) => (text && current !== 'en' ? sentence(text) ?? text : text ?? '');

export const number = (value) => new Intl.NumberFormat(LANGUAGES[current].tag ?? current).format(value);
export const day = (value) => new Date(value).toLocaleDateString(current === 'en' ? 'en-GB' : LANGUAGES[current].tag ?? current, { day: 'numeric', month: 'long', year: 'numeric' });
/** The name of a country in the chosen language. */
export function placeName(code) {
  try { return new Intl.DisplayNames([LANGUAGES[current].tag ?? current, 'en'], { type: 'region' }).of(code.toUpperCase()); } catch { return code.toUpperCase(); }
}

// What people also say. Official names change, and some places are better known than their country.
const ALSO = {
  ae: 'UAE, Emirates, Dubai, Abu Dhabi', ci: 'Ivory Coast', cd: 'Congo', cz: 'Czech Republic', cv: 'Cape Verde', cn: 'Shanghai, Beijing', de: 'Berlin', es: 'Barcelona, Madrid', fr: 'Paris',
  gb: 'UK, England, Britain, Great Britain, Scotland, Wales, London', id: 'Bali, Jakarta', it: 'Rome, Milan', jp: 'Tokyo, Osaka', kr: 'Korea, Seoul', mk: 'Macedonia', mm: 'Burma', mo: 'Macao, Macau', my: 'Kuala Lumpur',
  nl: 'Holland, Amsterdam', hk: 'Hong Kong', ps: 'Palestine', ru: 'Moscow', sa: 'Mecca, Makkah, Medina, Madinah, Riyadh', sz: 'Swaziland', th: 'Bangkok, Phuket', tl: 'East Timor', tr: 'Turkey, Istanbul', us: 'USA, America, New York', va: 'Vatican', vn: 'Hanoi, Saigon',
};
const inEnglish = new Intl.DisplayNames(['en'], { type: 'region' });
/** Every name a person may type for a country: in the chosen language, in English, in `own` language, and what else it is called. */
export function placeNames(code, own) {
  let native = '';
  try { native = own ? new Intl.DisplayNames([own], { type: 'region', fallback: 'none' }).of(code.toUpperCase()) ?? '' : ''; } catch { /* a phone without that language */ }
  return [...new Set([placeName(code), inEnglish.of(code.toUpperCase()), native, ...(ALSO[code]?.split(', ') ?? [])])].filter(Boolean);
}

/** The app's language for a list of languages, such as the phone's or a country's, or "" when it speaks none of them. */
export function pick(wanted) {
  for (const tag of wanted) {
    const low = tag.toLowerCase();
    const code = /^zh-(?:hant|tw|hk|mo)/.test(low) ? 'zh-Hant' : /^in\b/.test(low) ? 'id' : low.split('-')[0];
    if (LANGUAGES[code]) return code;
    if (code === 'zh-Hant' && LANGUAGES.zh) return 'zh';
  }
  return '';
}
