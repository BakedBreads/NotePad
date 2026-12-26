// Turns label text into plain, comparable phrases. Shared by the checker and
// by tools/build-data.mjs, so both always spell a phrase the same way.

/** Lower case, no punctuation, single spaces. Keeps accents and every script. */
export function normalize(text) {
  return String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

/** Removes accents from Latin, Greek and Cyrillic letters: "jamón" to "jamon". */
export function fold(phrase) {
  return phrase
    .normalize('NFD')
    .replace(/([\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}])[\u0300-\u036f]+/gu, '$1')
    .normalize('NFC');
}

const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

/** True for Chinese, Japanese, Korean, Thai and similar text. */
export const hasNoSpaces = (text) => NO_SPACES.test(text);
