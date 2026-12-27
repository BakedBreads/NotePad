// Answers for barcodes without internet: packs this phone has photographed
// itself, and the list of products with Chinese, Hong Kong, Macau and Taiwanese
// barcodes that comes with the app (made by tools/build-snacks.mjs).
const SHELVES = 16;
/** How many products the list holds. A test keeps this right. */
export const KNOWN = 8458;

/** 690 to 699 is mainland China, 489 Hong Kong, 471 Taiwan, 958 Macau. */
export const isChinese = (code) => /^(?:69\d|489|471|958)\d{10}$/.test(code);

/** `load(path)` gives a file of the app as data. `store` remembers the packs of this phone. */
export function createSnacks({ load, store }) {
  const shelves = new Map();
  const files = Array.from({ length: SHELVES }, (_, number) => `data/cn/${number}.json`);

  function shelf(code) {
    const file = files[Number(code.slice(-4, -1)) % SHELVES];
    if (!shelves.has(file)) {
      const coming = load(file);
      coming.catch(() => shelves.delete(file)); // a lost connection may be back next time
      shelves.set(file, coming);
    }
    return shelves.get(file);
  }

  return {
    files,
    /** A pack photographed on this phone, or undefined. */
    mine: (code) => store.learned(code),
    learn: (code, pack) => store.learn(code, pack),
    /** A product from the list, like products.lookup() gives it. `machine` is 0 when people typed its ingredients in. */
    async find(code) {
      if (!isChinese(code)) return undefined;
      const entry = (await shelf(code).catch(() => ({})))[code];
      if (!entry) return undefined;
      const [name, lang, text, { b = '', e = '', k = [], a = null, h = 0, r = 0 }] = entry;
      return { found: true, code, name, brand: b, image: '', lang, text, english: e, labels: { halal: Boolean(h), vegan: false }, kinds: k, strength: a, edited: null, photo: '', machine: r };
    },
  };
}
