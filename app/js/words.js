// Turns label text into plain, comparable phrases. Shared by the checker and
// by tools/build-data.mjs, so both always spell a phrase the same way.

/** Lower case, no punctuation, single spaces. Keeps accents and every script. */
export function normalize(text) {
  return String(text)
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff\u064b-\u0652\u0640]/g, '') // soft hyphens, invisible marks, Arabic vowel signs
    .normalize('NFKC')
    .toLowerCase()
    .replace(/i\u0307/g, 'i') // Turkish capital İ
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

const LETTERS = { ß: 'ss', œ: 'oe', æ: 'ae', ø: 'o', ł: 'l', đ: 'd', ı: 'i' };

/** Removes accents from Latin, Greek and Cyrillic letters: "jamón" to "jamon". */
export function fold(phrase) {
  return phrase
    .replace(/[ßœæøłđı]/g, (letter) => LETTERS[letter])
    .normalize('NFD')
    .replace(/([\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}])[\u0300-\u036f]+/gu, '$1')
    .normalize('NFC');
}

const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

const RUNS = new RegExp(`(?:${NO_SPACES.source})+|(?:(?!${NO_SPACES.source}).)+`, 'gu');

/** "Pork猪肉" becomes ["Pork", "猪肉"]: words with and without spaces, apart. */
export const runs = (text) => (text.match(RUNS) ?? []).map((run) => run.trim()).filter(Boolean);

/** Takes out the spaces that mean nothing, but keeps those between words of other scripts. */
export const packed = (text) => text.replace(/ /g, (space, at) => (NO_SPACES.test(text[at - 1] ?? '') || NO_SPACES.test(text[at + 1] ?? '') ? '' : ' '));

/** True for Chinese, Japanese, Korean, Thai and similar text. */
export const hasNoSpaces = (text) => NO_SPACES.test(text);
