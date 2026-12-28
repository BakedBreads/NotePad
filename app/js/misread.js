// Repairs what the camera got wrong: a lost accent, two words run together, one
// wrong letter. Only used for text read from a photo, never for typed text.
import { fold, hasNoSpaces } from './words.js';
import { FILLERS, PROSE } from './label-words.js';

// Letters that look like two others in small print.
const PAIRS = [['rn', 'm'], ['m', 'rn'], ['m', 'in'], ['m', 'ni'], ['cl', 'd'], ['d', 'cl'], ['ri', 'n'], ['n', 'ri'], ['ii', 'u'], ['u', 'ii'], ['vv', 'w'], ['w', 'vv'], ['li', 'h'], ['h', 'li'], ['lc', 'k'], ['ij', 'y'], ['c', 'oe']];
const DIGITS = { 0: 'o', 1: 'l', 2: 'z', 5: 's', 6: 'b', 8: 'b', 9: 'g' };

/** "E47l" and "EI20" are E471 and E120. At least one real digit has to be there. */
export const readCodes = (text) => text.replace(/(^|[^\p{L}\p{N}])([E€]\s?(?=\S{0,3}\d)[\dOoQIl|iZzSsB]{3,4})(?![\p{L}\p{N}])/gu, (all, before, code) => `${before}E${code.slice(1).trim().replace(/[OoQ]/g, '0').replace(/[Il|i]/g, '1').replace(/[Zz]/g, '2').replace(/[Ss]/g, '5').replace(/B/g, '8')}`);

// Characters that look alike in Japanese and Chinese print. Each group becomes its first one.
const group = (list) => list.flatMap(([first, ...rest]) => rest.map((char) => [char, first]));
const SAME = new Map(group(['工エェ', '一ーｰ―－', '二ニ', '口ロ', '力カヵ', '夕タ', '卜ト', '八ハ', '千チ', '厶ム', 'へヘ', 'りリ', '剤剂劑']));
const CLOSE = new Map([...SAME, ...group(['バパ', 'ビピ', 'ブプ', 'ベペ', 'ボポ', 'ばぱ', 'びぴ', 'ぶぷ', 'べぺ', 'ぼぽ', 'ツッ', 'ヤャ', 'ユュ', 'ヨョ', 'アァ', 'イィ', 'ウゥ', 'オォ', 'つっ', 'やゃ', 'ゆゅ', 'よょ'])]);
const redraw = (text, map) => [...text].map((char) => map.get(char) ?? char).join('');
/** Text in which characters of the same shape are the same. */
export const sameShape = (text) => redraw(text, SAME);
/** The same, and small marks do not count either: パ is バ. */
export const closeShape = (text) => redraw(text, CLOSE);

/** A Korean syllable is built from a first, a middle and a last part. How many parts two words differ in. */
export function strokesApart(a, b) {
  let apart = 0;
  for (let i = 0; i < a.length; i += 1) {
    const [x, y] = [a.charCodeAt(i) - 0xac00, b.charCodeAt(i) - 0xac00];
    if (x !== y) apart += (Math.floor(x / 588) !== Math.floor(y / 588)) + (Math.floor(x / 28) % 21 !== Math.floor(y / 28) % 21) + (x % 28 !== y % 28);
  }
  return apart;
}

/** True when `a` becomes `b` with at most `limit` letters added, dropped or changed. */
function isNear(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  if (start === a.length && start === b.length) return true;
  if (!limit) return false;
  const [restA, restB] = [a.slice(start), b.slice(start)];
  return isNear(restA.slice(1), restB.slice(1), limit - 1) || isNear(restA.slice(1), restB, limit - 1) || isNear(restA, restB.slice(1), limit - 1);
}

/** The word with one letter left out, in every way. Two words one letter apart always share one of these. */
const shortened = (word) => [word, ...Array.from(word, (letter, i) => word.slice(0, i) + word.slice(i + 1))];

export function createSpeller(names) {
  const books = new Map();
  /** Every single word in a language's ingredient names, without accents. */
  function book(lang) {
    if (!books.has(lang)) {
      const spellings = new Map(); // without accents → as printed
      const near = new Map(); // with one letter left out → the words it can come from
      const add = (word) => {
        const plain = fold(word);
        if (!spellings.has(plain)) {
          spellings.set(plain, []);
          for (const short of shortened(plain)) near.set(short, [...(near.get(short) ?? []), plain]);
        }
        if (!spellings.get(plain).includes(word)) spellings.get(plain).push(word);
      };
      for (const phrase of Object.keys(names[lang] ?? {})) if (!hasNoSpaces(phrase)) phrase.split(' ').forEach((word) => { if (word.length > 1 && !/\d/.test(word)) add(word); });
      books.set(lang, { spellings, near });
    }
    return books.get(lang);
  }
  let fillers;

  const knows = (word, langs) => !word || hasNoSpaces(word) || /\d/.test(word) || FILLERS.has(word) || PROSE.has(word) || langs.some((lang) => book(lang).spellings.has(fold(word)));

  /** What a word nobody knows may have said. Every close word is returned, so the caller can be careful. */
  function respell(word, langs) {
    if (word.length < 3 || hasNoSpaces(word) || FILLERS.has(word) || PROSE.has(word)) return [];
    const list = langs.map(book);
    const find = (plain) => list.flatMap(({ spellings }) => spellings.get(plain) ?? []);
    if (find(fold(word)).includes(word)) return []; // a real word: its place in the name is the problem
    const plain = fold(word).replace(/\d/g, (digit) => (/\p{L}/u.test(word) ? DIGITS[digit] ?? digit : digit));
    const all = new Set(find(plain));
    if (all.size) return [...all];

    for (const [from, to] of PAIRS) for (let at = plain.indexOf(from); at >= 0; at = plain.indexOf(from, at + 1)) find(plain.slice(0, at) + to + plain.slice(at + from.length)).forEach((found) => all.add(found));
    if (plain.length >= 6) {
      const isWord = (part) => find(part).length > 0 || FILLERS.has(part);
      for (let at = 1; at < plain.length - 2; at += 1) {
        const [first, second] = [plain.slice(0, at), plain.slice(at)];
        if ((at === 1 ? second.length > 4 : first.length > 2 && second.length > 2 && isWord(first)) && isWord(second)) all.add(`${find(first)[0] ?? first} ${find(second)[0] ?? second}`);
      }
    }
    fillers ??= [...FILLERS].filter((filler) => filler.length > 3).map((filler) => [filler, fold(filler)]);
    const collect = (candidates, edits) => {
      for (const { spellings } of list) for (const other of candidates) if (spellings.has(other) && isNear(plain, other, edits)) spellings.get(other).forEach((found) => all.add(found));
      for (const [filler, other] of fillers) if (isNear(plain, other, edits)) all.add(filler);
    };
    collect(new Set(list.flatMap(({ near }) => shortened(plain).flatMap((short) => near.get(short) ?? []))), 1);
    if (!all.size && plain.length >= 9) collect(new Set(list.flatMap(({ spellings }) => [...spellings.keys()].filter((other) => Math.abs(other.length - plain.length) < 3 && (other[0] === plain[0] || other.at(-1) === plain.at(-1))))), 2);
    return [...all];
  }

  return { knows, respell };
}
