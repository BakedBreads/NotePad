// The checker. It splits a label into ingredients, looks every word up in the
// fixed list, and gives each ingredient one of five answers:
//   haram, doubtful, note (a small doubt), ok, or unknown (ask the two AIs).
// Anything it does not fully understand is "unknown". It is never "ok".
import { normalize, fold, hasNoSpaces } from './words.js';
import { sourcesIn } from './sources.js';
import { FILLERS, HEADING, JOINED_FILLERS, JOINED_NOISE, LESS_THAN, NOISE, NOT_INGREDIENTS, ONLY_ALONE, ONLY_NEARBY, RUNS_ON, SAYS_CONTAINS } from './label-words.js';

const RANK = { ok: 0, note: 1, unknown: 2, doubtful: 3, haram: 4 };
const worst = (list) => list.reduce((a, b) => (RANK[b.status] > RANK[a.status] ? b : a));

// Which source words settle a doubt, and what the ingredient then is.
const SETTLES = { halal: 'settled', fish: 'fish', egg: 'egg', microbe: 'microbe', plant: 'plant', synthetic: 'additive', vegan: 'plant', vegetarian: 'plant' };
const FROM_MILK = new Set(['cheese', 'whey', 'rennet', 'casein']); // "goat cheese" names the milk, not meat
const PORK = new Set(['pork', 'porkish']);
const NAMED_AFTER_MEAT = new Set(['pork', 'porkish', 'meat', 'mixed-meat', 'blood', 'animal-part']);
const NAMED_AFTER_DRINK = new Set(['drink', 'drink-trace', 'wine-grape', 'cider', 'low-alcohol']);
const NAMED_AFTER_FOOD = new Set(['cheese', 'whey', 'shellfish', 'casein']);
const LINK = '(?:(?:type|style|like|natural|artificial|raisin|smoky|smoked|naturel|naturale|fum[ée]|de|di|du|d|a|au|à) )*';
const FLAVOUR = '(?:flavou?r(?:ed|ing|ings|s)?|aromas?|aroması|aromalı|taste|smaak|smak|geschmack|seasoning)';
const FLAVOUR_FIRST = '(?:ar[oô]mes?|aromas?|aromat|aromi|aromatisante?|aromatizantes?|saborizantes?|sabor|gusto|go[uû]t|sapore|perisa|flavou?r(?:ing)?s?(?: substances?)?)';
/** "Bacon flavour" is a flavour. "Bacon with smoke flavour" is bacon. */
function isFlavourOf(phrase, plain) {
  if (hasNoSpaces(phrase)) return new RegExp(`${phrase}(?:향|맛|風味|风味|味|フレーバー|香精|香料)`, 'u').test(plain.replace(/ /g, ''));
  return new RegExp(`(?:^| )(?:${phrase} (?:and )?${LINK}${FLAVOUR}|${FLAVOUR_FIRST} ${LINK}${phrase})(?: |$)`, 'u').test(plain);
}

// "Our products do not contain any alcohol or pork". Only these words may stand
// in between, because in "no nitrates added bacon" the bacon is real.
const CONTAINS_NO = '(?:do(?:es)? not contain|contains? no|(?:enthalten|beinhalte[nt]) kein\\S*|none of (?:our|the|these) products contains?|ne contien(?:t|nent) (?:pas|aucune?)|enthält kein\\S*|no contienen?|non conten?g?[io]\\S*|bevat(?:ten)? geen|não contém|nie zawiera|خالي? من|tidak mengandungi?|không chứa)';
const BETWEEN = '(?: (?:any|added|or|and|of|the|alcohol|pork|pig|lard|animal|fat|gelatine?|based|extracted|from|derived|other|de|du|des|d|ou|et|oder|und|alcool|alkohol|porc))*';
const isDenied = (phrase, plain) => new RegExp(`(?:^| )(?:${CONTAINS_NO}${BETWEEN} ${phrase}(?: |$)|${phrase}(?: \\S+){0,6} (?:içermez|içermemektedir|yoktur|bulunmaz))`, 'u').test(plain);
const NO_ALCOHOL = /\balcohol free\b|\bde ?alcoholi[sz]ed\b|désalcoolisée?|sans alcool|alkoholfrei|entalkoholisiert|sin alcohol|analcolic|dealcolat|desalcoholizad|alkolsüz|(?:be|ne)zalkohol|nealkohol|безалкогольн|alkoholiton|alkoholfri|χωρ[ιί]ς αλκο[οό]λ/u;
const IMITATION = /\b(?:imitation|artificial|mock|fake|meatless|meat free|plant based|soy|soya|soja|tofu|seitan|tempeh)\b/;

// Fixed expressions in which a dangerous word is harmless.
const WINES = 'wine|sherry|champagne|brandy|cognac|port|burgundy|beer|sake|chardonnay|merlot|pinot noir|cabernet sauvignon';
const VINS = 'vins?|vi|vino|vinho|blanc|blanco|branco|bianco|rouge|rosso|rojo|tinto|brandy|cognac|sherry|jerez|xérès|xeres|cidre|sidra|sidro|champagne|rioja|alcool|alcohol|alcol|álcool|aguardiente';
const EXPRESSIONS = [
  [/\b(?:blood|blut) (?=orangen?)/g, ''],
  [/\b(?:avoid|drink|drinking|consume|consuming|with) (?:any )?alcoholic (?:beverages?|drinks?)\b/g, ' '],
  // health claims and warnings: "helps to produce red blood cells", "high blood pressure"
  [/^(?!.*\b(?:dried|spray|animal|powder\S*)\b)(?=.*\b(?:cells?|vessels?|pressure|sugar|glucose|chol?est\S*|cotest\S*|colest\S*|lipids?|flow|clot\S*|circulation|brain|levels?|globules|glóbulos|globuli|formation|formación|formazione|bildung|vorming|normal\S*)(?= |$)).*$/u, (text) => text.replace(/(?<=^| )(?:blood|bloed|blut|sang|sangre|sangue|h[ae]?[ée]?moglobin\S*|emoglobina|hämoglobin\S*)(?= |$)/gu, ' ')],
  [new RegExp(`\\b(?:(?:organic|red|white|rice|grande) )*(?:(?:${WINES}) )+vinegars?(?: powder)?\\b`, 'g'), 'wine vinegar'],
  [new RegExp(`(?<=^| )(?:vinaigres?|aceto|vinagre)(?: balsami(?:que|co))?(?:(?: (?:et|e|y))? (?:de|d|di|del|du)(?: (?:${VINS}))+)+(?= |$)`, 'gu'), 'wine vinegar'],
  [/(?<=^| )(?:\S*wein \S*essig|\S*essig aus \S*wein)(?= |$)/gu, 'wine vinegar'],
];
/** "Bourbon vanilla" comes from an island, not from a bottle. */
const simplify = (phrase) => EXPRESSIONS.reduce((text, [pattern, to]) => text.replace(pattern, to), /[vw]anil|vanigl|vainill|baunilh|ванил/u.test(phrase) && !/whisk/.test(phrase) ? phrase.replace(/\bbourbon\b/g, ' ') : phrase).replace(/ +/g, ' ').trim();

const RENNET = /\b(?:microbial|vegetable|vegetarian|plant|non animal) (?:rennet|enzymes?|coagulant)\b/;

// "Peppa Pig" is a cartoon, "Port Royal" a town, "Boar's Head" a brand, and a
// "coating mix for pork" holds none. On an ingredient list the same words count.
const ONLY_A_NAME = /\b(?:pigs?|piglets?|port|boar s head|bourbons?|kirsch|rillettes)\b|\b(?:for|pour|für|para|per|voor|til) (?:\S+ (?:and|or|et|und|y|e|en|og) )?\S+/gu;

// Pork inside a longer word, as in "Schweinebratenjus". "Свинец" is lead, the metal.
const PORK_INSIDE = /^(?:schweine|schweins|varkens|fläsk|svine|svinj|flæsk|flesk|sianl|sertés|disznó|wieprz|vepř|bravč|свин(?!ец|ц)|χοιρ|kiaul|cūk|domuz)/;
/** "الجيلاتين" is "جيلاتين" with "the" in front. */
const withoutArticle = (phrase) => phrase.split(' ').map((word) => word.replace(/^[وفبك]?(?:ال|لل)(?=.{3})/u, '')).join(' ');

// Short words that mean pork or alcohol wherever they turn up. Other short words
// from a foreign language prove nothing: "gris" is pig in Swedish, grey in French.
const ALWAYS_RISKY = new Set(['vin', 'porc', 'babi', 'svin', 'vino', 'wein', 'bier', 'wijn']);
// In these languages the main word comes first: "vinaigre de vin". In the others it comes last: "wine vinegar".
const MAIN_WORD_FIRST = new Set(['fr', 'es', 'it', 'pt', 'ro', 'ca', 'gl', 'id', 'ms', 'vi', 'ar', 'he', 'fa', 'ur']);
const ADDS_S = new Set(['en', 'fr', 'es', 'pt']); // languages where a plural just adds an s
const singulars = (phrase) => [[/ies$/, 'y'], [/es$/, ''], [/s$/, '']].filter(([end]) => end.test(phrase)).map(([end, to]) => phrase.replace(end, to));
const JOINS_TWO = /[&+]|\b(and|und|et|y|e|og|och|en|i|ve|dan|và)\b/;

const CODE = /(^|[^\p{L}\p{N}])(?:e|е|ins|sin)[\s.:-]*(\d{3,4})\s?([a-z](?![\p{L}\p{N}]))?((?:\s?\(?[ivx]{1,4}\)?)(?![\p{L}\p{N}]))?(?![\p{L}\p{N}])/giu;
const AMOUNT = /[([]?\s*(?:min\.?|max\.?|ca\.?|approx\.?|about|at least|less than|[<>≤≥~])?\s*\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:%|％|mg|kg|g|ml|µg|μg|mcg|iu)(?![\p{L}\p{N}])\s*[)\]]?/giu;

/** Drops amounts, footnote marks and stray punctuation: "Sugar* (12%)" to "Sugar". */
function tidy(text) {
  return text
    .replace(/[¹²³⁰-⁹₀-₉*†‡°®™]/g, '')
    .replace(AMOUNT, ' ')
    .replace(/[([（［]\s*[)\]）］]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:.\-–•]+|[\s,;:.\-–•]+$/g, '');
}

// --- Splitting a list ------------------------------------------------------------

const OPEN = '([{（［【〔';
const CLOSE = ')]}）］】〕';
const SEPARATORS = ',;•·∙●▪■◆・|\n、，；،؛／';

/** Splits "a, b (c, d), e: f" into nodes { text, head, inside }. */
function parseList(source) {
  const root = { inside: [] };
  const stack = [root];
  let node = null;
  let buffer = '';
  const current = () => stack[stack.length - 1];
  const flush = () => {
    const text = tidy(buffer);
    buffer = '';
    if (node) {
      if (text) node.text = `${node.text} ${text}`;
      node = null;
    } else if (text) current().inside.push(withHead({ text, inside: [] }));
  };
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    const before = source[i - 1] ?? '';
    const after = source[i + 1] ?? '';
    if (OPEN.includes(char)) {
      const text = tidy(buffer);
      buffer = '';
      if (!node) {
        node = withHead({ text, inside: [] });
        current().inside.push(node);
      } else if (text) node.text = `${node.text} ${text}`;
      node.wide = '（［【〔'.includes(char);
      stack.push(node);
      node = null;
    } else if (CLOSE.includes(char)) {
      flush();
      if (stack.length > 1) node = stack.pop();
    } else if (SEPARATORS.includes(char)) {
      const decimal = (char === ',' || char === '，') && /\d/.test(before) && /\d/.test(after) && /^\d+\s*(%|％|m?g\b)/.test(source.slice(i + 1));
      if (decimal) buffer += char;
      else flush();
    } else if (char === '.' && (after === '' || (/\s/.test(after) && !/\d/.test(before)) || /^\.\s+[\p{Lu}]/u.test(source.slice(i, i + 4)))) flush();
    else if (char === '。') flush();
    else if ((char === '-' || char === '–') && /\s/.test(before) && /\s/.test(after) && !JOINS_TWO.test(source.slice(i + 1, i + 7))) flush();
    else buffer += char;
  }
  flush();
  return root.inside.filter((item) => item.text || item.inside.length);
}

/** "Emulsifier: soya lecithin" names a kind first and the ingredient second. */
function withHead(node) {
  const cut = node.text.search(/[:：]/);
  if (cut > 0) {
    node.head = node.text.slice(0, cut).trim();
    node.tail = node.text.slice(cut + 1).trim();
  }
  return node;
}

const labelOf = (node) => (node.inside.length ? `${node.text}${node.wide ? '（' : ' ('}${node.inside.map(labelOf).join(', ')}${node.wide ? '）' : ')'}` : node.text);

const ENTITIES = { quot: '', lt: '<', gt: '>', amp: '&', nbsp: ' ', '#39': "'", apos: "'" };

/** Where a sentence stops: at a full stop, a new line, or the end of the brackets it is in. */
function sentenceEnd(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (OPEN.includes(text[i])) depth += 1;
    else if (CLOSE.includes(text[i])) {
      if (!depth) return i;
      depth -= 1;
    } else if (text[i] === '\n' || text[i] === '。' || (text[i] === '.' && !/[\p{Ll}\p{N}]/u.test(text[i + 1] ?? ' '))) return i;
  }
  return text.length;
}

/**
 * Splits label text into ingredients and the sentences around them. Nothing is
 * dropped: a second list, or a list after an allergy note, is still read.
 */
function sections(text) {
  const plain = String(text)
    .replace(/<\/?(?:span|b|i|u|strong|em|p|br|div|sup|sub)\b[^<>]*>/gi, '') // <span class="allergen">
    .replace(/&(quot|lt|gt|amp|nbsp|#39|apos);?/g, (all, name) => ENTITIES[name])
    .replace(/_/g, ' ') // the database marks allergens with underscores
    .replace(LESS_THAN, ' ; ');
  const heading = HEADING.exec(plain);
  const isTitle = heading && !/[,;،、，(（]/.test(plain.slice(0, heading.index)); // "Crunchy snack Ingredients:"
  const all = (isTitle ? plain.slice(heading.index + heading[0].length) : plain).replace(new RegExp(HEADING.source, 'giu'), '\n');

  const warnings = isTitle ? [plain.slice(0, heading.index)] : [];
  let list = '';
  let from = 0;
  NOT_INGREDIENTS.lastIndex = 0;
  for (let hit = NOT_INGREDIENTS.exec(all); hit; hit = NOT_INGREDIENTS.exec(all)) {
    const start = hit.index + (/^[(]/.test(hit[0]) ? 1 : 0);
    const end = sentenceEnd(all, hit.index + hit[0].length);
    const sentence = all.slice(start, end);
    warnings.push(sentence);
    list += `${all.slice(from, start)}\n${RUNS_ON.test(sentence) ? `${sentence}\n` : ''}`;
    from = end;
    NOT_INGREDIENTS.lastIndex = Math.max(end, hit.index + 1);
  }
  return { list: list + all.slice(from), warnings };
}

// --- The checker -------------------------------------------------------------------

export function createEngine({ groups, items, e: codes, names }) {
  const statusOf = (index) => groups[items[index][2]].status;
  const pork = items.findIndex(([id]) => id === 'en:pork');
  const worseIndex = (a, b) => (a === undefined || RANK[statusOf(b)] > RANK[statusOf(a)] ? b : a);

  const books = new Map(); // per language: exact phrases, without accents, without spaces
  function book(lang) {
    if (!books.has(lang)) {
      const exact = new Map(Object.entries(names[lang] ?? {}));
      const plain = new Map();
      const joined = new Map();
      for (const [phrase, index] of exact) {
        if (lang !== 'vi' && fold(phrase) !== phrase) plain.set(fold(phrase), worseIndex(plain.get(fold(phrase)), index));
        if (hasNoSpaces(phrase)) joined.set(phrase.replace(/ /g, ''), worseIndex(joined.get(phrase.replace(/ /g, '')), index));
      }
      books.set(lang, { exact, plain, joined });
    }
    return books.get(lang);
  }

  let everywhere;
  /** What a phrase means in every language, so a German word in a French list is still seen. */
  function anywhere(phrase) {
    if (!everywhere) {
      everywhere = new Map();
      for (const list of Object.values(names)) {
        for (const [key, index] of Object.entries(list)) {
          if (!everywhere.has(key)) everywhere.set(key, new Set());
          everywhere.get(key).add(index);
        }
      }
    }
    return everywhere.get(phrase);
  }

  /** Returns [index, language], or undefined. */
  function lookUp(phrase, langs) {
    for (const lang of langs) {
      const { exact, plain } = book(lang);
      for (const form of ADDS_S.has(lang) ? [phrase, ...singulars(phrase)] : lang === 'ar' ? [phrase, withoutArticle(phrase)] : [phrase]) {
        const index = exact.get(form) ?? (lang === 'vi' ? undefined : plain.get(fold(form)));
        if (index !== undefined) return { index, inEnglish: lang === 'en' };
      }
    }
    return undefined;
  }

  /** A phrase from another language counts when all its meanings agree. */
  function lookUpAnywhere(phrase, alone) {
    const found = [...(anywhere(phrase) ?? [])];
    if (!found.length) return undefined;
    const risky = found.filter((index) => RANK[statusOf(index)] >= RANK.doubtful);
    if (risky.length === found.length) return phrase.length >= (alone ? 4 : 5) || hasNoSpaces(phrase) || ALWAYS_RISKY.has(phrase) ? { index: risky.reduce(worseIndex) } : undefined;
    return risky.length ? undefined : { index: found.reduce(worseIndex) };
  }

  /** "Peru" is only a country until the label is Portuguese, where it is turkey. */
  function isPlain(set, word, langs) {
    if (!set.has(word)) return false;
    const index = langs[0] && book(langs[0]).exact.get(word);
    return index === undefined || RANK[statusOf(index)] < RANK.doubtful;
  }

  /** Finds the longest known phrases first, so "wine vinegar" is never read as "wine". */
  function scanWords(words, langs, { everyLanguage = true } = {}) {
    const taken = new Array(words.length).fill(false);
    const found = [];
    const sweep = (look, longest) => {
      for (let size = Math.min(words.length, longest); size > 0; size -= 1) {
        for (let i = 0; i + size <= words.length; i += 1) {
          const start = MAIN_WORD_FIRST.has(langs[0]) ? i : words.length - size - i;
          if (taken.slice(start, start + size).some(Boolean)) continue;
          const phrase = words.slice(start, start + size).join(' ');
          if (size === 1 && isPlain(FILLERS, phrase, langs)) continue;
          if (size === 1 && words.length > 1 && [phrase, ...singulars(phrase)].some((form) => ONLY_ALONE.has(form))) continue;
          const match = look(phrase, size === words.length);
          if (!match) continue;
          found.push({ ...match, phrase });
          taken.fill(true, start, start + size);
        }
      }
    };
    sweep((phrase) => lookUp(phrase, langs), 8);
    if (everyLanguage) sweep((phrase, alone) => lookUpAnywhere(phrase, alone), 4);
    words.forEach((word, i) => {
      if (taken[i] || !PORK_INSIDE.test(word)) return;
      found.push({ index: pork, phrase: word });
      taken[i] = true;
    });
    return { found, left: words.filter((word, i) => !taken[i] && !isPlain(FILLERS, word, langs) && !/^(\d+|[a-z])$/.test(word)) };
  }

  /** The same for Korean, Japanese, Chinese and Thai, where words are not spaced. */
  function scanJoined(text, langs) {
    const taken = new Array(text.length).fill(false);
    const found = [];
    for (let size = Math.min(text.length, 24); size > 0; size -= 1) {
      for (let start = 0; start + size <= text.length; start += 1) {
        if (taken[start] || taken.slice(start, start + size).some(Boolean)) continue;
        const phrase = text.slice(start, start + size);
        const index = langs.map((lang) => book(lang).joined.get(phrase)).find((value) => value !== undefined);
        if (index === undefined) continue;
        // Japanese "ラム" (rum) is also the end of "グラム" (gram).
        if (phrase.length <= 3 && /^[ァ-ヺー]+$/.test(phrase) && /[ァ-ヺー]/.test(text[start - 1] ?? '')) continue;
        // Thai "หมู่" (group) is not "หมู" (pork): the next mark changes the word.
        if (/^\p{M}/u.test(text.slice(start + size))) continue;
        found.push({ index, phrase });
        taken.fill(true, start, start + size);
      }
    }
    let rest = [...text].length === text.length ? text.split('').map((char, i) => (taken[i] ? ' ' : char)).join('') : text;
    rest = rest.replace(JOINED_FILLERS, ' ').replace(/\d+/g, ' ').trim();
    return { found, left: rest.split(/\s+/).filter(Boolean) };
  }

  function languages(phrase, lang) {
    if (!hasNoSpaces(phrase)) return [...new Set([lang, 'en', 'xx'].filter(Boolean))];
    const guess = /[\u3040-\u30ff]/.test(phrase) ? ['ja'] : /[\uac00-\ud7af]/.test(phrase) ? ['ko'] : /[\u0e00-\u0e7f]/.test(phrase) ? ['th'] : ['zh', 'ja'];
    return [...new Set([lang, ...guess].filter((code) => code && names[code]))];
  }

  const codeIndex = (digits, letter = '', roman = '') => {
    const plain = roman.replace(/[\s()]/g, '').toLowerCase();
    return [digits + letter + plain, digits + letter, digits].map((code) => codes[code]).find((index) => index !== undefined);
  };

  /** Everything the list knows about one piece of text. */
  function understand(text, lang, context = '') {
    const found = [];
    const left = [];
    // "Branntwein- und Weißweinessig" is two vinegars.
    let rest = tidy(text.replace(/\p{L}*wein-\s*(?:und|oder|u\.)\s+(?=\p{L}*essig)/giu, '')).replace(CODE, (all, lead, digits, letter, roman) => {
      const index = codeIndex(digits, letter?.toLowerCase(), roman);
      if (index === undefined) left.push(all.trim());
      else found.push({ index });
      return `${lead} `;
    });
    const printed = normalize(rest);
    const phrase = lookUp(printed, languages(printed, lang)) ? printed : simplify(printed);
    if (/^\d{3,4}[a-z]?$/.test(phrase) && codes[phrase] !== undefined) {
      found.push({ index: codes[phrase] }); // "(471)" on Asian and Australian packs
    } else if (phrase) {
      const langs = languages(phrase, lang);
      const whole = lookUp(phrase, langs) ?? (hasNoSpaces(phrase) ? undefined : lookUpAnywhere(phrase, true));
      if (whole) found.push({ ...whole, phrase });
      else {
        const scan = hasNoSpaces(phrase) ? scanJoined(phrase.replace(/ /g, ''), langs) : scanWords(phrase.split(' '), langs);
        found.push(...scan.found);
        const sources = sourcesIn(phrase);
        for (const word of scan.left) {
          const source = [...sourcesIn(word)];
          if (sources.size && source.length && !source.some((name) => name === 'animal' || name === 'othermeat')) continue; // "palm", "vegetable": said where it comes from
          // Latin words inside Korean or Japanese text
          const more = hasNoSpaces(phrase) && !hasNoSpaces(word) ? scanWords(word.split(' '), ['en', 'xx']) : { found: [], left: [word] };
          found.push(...more.found);
          left.push(...more.left);
        }
      }
    }
    const noise = hasNoSpaces(phrase)
      ? !phrase.replace(JOINED_NOISE, '').replace(/[\d\s]+/g, '')
      : phrase.split(' ').every((word) => !word || isPlain(NOISE, word, [lang]) || /^(\d+|[a-z])$/.test(word));
    if (!found.length && !left.length && !noise) left.push(phrase);
    return { hits: weigh(found, text, context), left, empty: !found.length && !left.length };
  }

  const joinsTwo = (text) => JOINS_TWO.test(` ${normalize(text)} `) || /&|\+/.test(text);

  /** Applies the words around a match: "fish gelatine", "turkey ham", "rum flavouring". */
  function weigh(found, text, context = '') {
    const own = sourcesIn(text);
    const nearby = sourcesIn(context);
    const sources = new Set([...own, ...nearby]);
    const plain = simplify(normalize(`${text} ${context}`));
    const named = normalize(text);
    // "Turkey ham", or "ham (turkey)". Not "turkey and ham".
    const otherMeat = own.has('othermeat') ? !joinsTwo(text) : nearby.has('othermeat') && !joinsTwo(`${text} ${context}`);
    return [...new Map(found.map((match) => [match.index, match])).values()].map(({ index, inEnglish, phrase }) => {
      let group = items[index][2];
      if (phrase && RANK[groups[group].status] >= RANK.doubtful && isDenied(phrase, plain)) group = 'free-from';
      else if (phrase && isFlavourOf(phrase, plain)) {
        if (NAMED_AFTER_MEAT.has(group)) group = 'meat-flavour';
        else if (NAMED_AFTER_DRINK.has(group)) group = 'drink-flavour';
        else if (NAMED_AFTER_FOOD.has(group)) group = 'flavouring';
      } else if (group === 'drink' && NO_ALCOHOL.test(plain)) group = 'low-alcohol';
      const { fix, status } = groups[group];
      if (status !== 'ok') {
        const blocked = sources.has('animal') || (sources.has('othermeat') && !FROM_MILK.has(group));
        const settled = Object.keys(SETTLES).find((source) => fix.includes(source) && sources.has(source) && (source === 'halal' || source === 'vegan' || !blocked));
        if (settled) group = SETTLES[settled];
        else if (group === 'cheese' && RENNET.test(plain)) group = 'microbe';
        else if (group === 'porkish' && IMITATION.test(named)) group = 'meat-flavour';
        else if ((group === 'porkish' || group === 'cut') && otherMeat) group = 'meat';
      }
      return { group, status: groups[group].status, why: groups[group].why, name: items[index][1], inEnglish, phrase };
    });
  }

  /** One answer from what was understood. */
  function answer({ hits, left }) {
    if (!hits.length) return { status: 'unknown' };
    const top = worst(hits);
    if (left.length && RANK[top.status] < RANK.unknown) return { status: 'unknown' };
    return top;
  }

  const finding = (original, english, result) => (result.status === 'unknown'
    ? { original, english, status: 'unknown', why: '', by: null }
    : { original, english, status: result.status, why: result.why, by: 'list', group: result.group, animal: groups[result.group].animal });

  /** English words stay as printed. Other languages and E-numbers get their English name. */
  const englishOf = ({ hits, left }, printed) => {
    if (hits.length && hits.every((hit) => hit.inEnglish)) return printed;
    return left.length ? '' : [...new Set(hits.map((hit) => hit.name))].join(', ');
  };

  /** Judges a parsed node and what sits inside it. */
  function judgeNode(node, lang) {
    const { inside } = node;
    const isLabel = node.tail && !understand(node.tail, lang).empty; // "Wheat: USA" is wheat, not a kind of USA
    const head = isLabel ? understand(node.head, lang) : null;
    const text = isLabel ? node.tail : node.head ?? node.text;
    const extra = headFinding(head, node);
    const opens = (result, count) => result.group && groups[result.group].opened > 0 && groups[result.group].opened <= count;

    if (inside.length > 1 || inside[0]?.inside.length) {
      const results = inside.flatMap((child) => judgeNode(child, lang));
      if (results.length) {
        const read = understand(text, lang, labelOf(node));
        const itself = answer(read);
        if (RANK[itself.status] >= RANK.doubtful && !opens(itself, inside.length)) results.unshift(finding(node.text, englishOf(read, node.text), itself));
        return [...extra, ...results];
      }
    }

    const child = inside.length === 1 ? inside[0].text : '';
    const context = `${node.head ?? ''} ${inside.map(labelOf).join(' ')}`;
    let read = understand(text, lang, context);
    if (child && !understand(child, lang).empty) {
      // "emulsifier (E471)" is E471. "gelatine (fish)" is read as one phrase.
      read = !text || opens(answer(read), 1) ? understand(child, lang, `${text} ${context}`) : ONLY_ALONE.has(normalize(text)) ? read : understand(`${text} ${child}`, lang, context);
    }
    return read.empty ? extra : [...extra, finding(labelOf(node), englishOf(read, labelOf(node)), answer(read))];
  }

  /** "Pork filling: ..." still counts, "Emulsifier: ..." and "Dough: ..." do not. */
  function headFinding(head, node) {
    if (!head || head.empty) return [];
    const result = answer(head);
    if (RANK[result.status] < RANK.doubtful || groups[result.group].opened) return [];
    return [finding(node.head, englishOf(head, node.head), result)];
  }

  /** A typed or stored ingredient list. */
  function judgeText(text, lang) {
    const { list, warnings } = sections(text);
    return [...parseList(list).flatMap((node) => judgeNode(node, lang)), ...warnings.map((warning) => judgeWarning(warning, lang)).filter(Boolean)];
  }

  /** Looks for pork and alcohol in a sentence next to the list. */
  function judgeWarning(text, lang) {
    const danger = understand(text, lang).hits.find((hit) => PORK.has(hit.group) || hit.group === 'drink');
    if (!danger) return null;
    const what = danger.group === 'drink' ? 'alcohol' : 'pork';
    if (ONLY_NEARBY.test(text)) return finding(tidy(text), danger.name, { status: 'note', why: `Made in a place that also handles ${what}.`, group: 'shared' });
    if (SAYS_CONTAINS.test(text)) return finding(tidy(text), danger.name, danger);
    return finding(tidy(text), danger.name, { status: 'doubtful', why: `The pack mentions ${what} outside the ingredient list.`, group: 'mentioned' });
  }

  /**
   * What the words in a product's name mean. Brand names are full of chance
   * matches, so only the pack's own language and English count.
   */
  function judgeName(name, lang) {
    const phrase = simplify(normalize(name)).replace(ONLY_A_NAME, ' ').replace(/ +/g, ' ').trim();
    if (!phrase) return [];
    const langs = languages(phrase, lang);
    const { found } = hasNoSpaces(phrase) ? scanJoined(phrase.replace(/ /g, ''), langs) : scanWords(phrase.split(' '), langs, { everyLanguage: false });
    return weigh(found, name);
  }

  /** One ingredient, in its own language, in English, or both. */
  function judge({ original = '', english = '', lang } = {}) {
    // Each side is only as good as its worst part.
    const sides = [original && judgeNode(asOne(original), lang), english && judgeNode(asOne(english), 'en')].filter((side) => side && side.length).map(worst);
    const known = sides.filter((side) => side.status !== 'unknown');
    if (!known.length) return finding(original || english, english, { status: 'unknown' });
    // One side fully understood is enough. With two, the worse answer wins.
    const top = worst(known);
    return { ...top, original: original || english, english: english || top.english };
  }

  const asOne = (text) => {
    const nodes = parseList(text);
    return nodes.length === 1 ? nodes[0] : { text: '', inside: nodes };
  };

  return { parse: (text) => parseList(sections(text).list), judge, judgeName, judgeText, judgeWarning, groups };
}

// --- The verdict -----------------------------------------------------------------------

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const nameOf = (found) => found.english || found.original;

/**
 * Turns findings into one result. `complete` must be true: a list that may be
 * missing something, or is empty, is never halal.
 */
export function verdict(findings, { strict = false, halalLogo = false, veganLogo = false, complete = false } = {}) {
  const weighed = findings.map((found) => {
    // Ham and pepperoni are normally pork, but a halal pack makes them from something else.
    if (found.status === 'haram' && found.group !== 'porkish') return found;
    if (halalLogo && found.status !== 'ok') return { ...found, status: 'ok', settled: true, why: 'Covered by the halal logo on the pack.' };
    if (veganLogo && found.status !== 'ok' && found.animal) return { ...found, status: 'ok', settled: true, why: 'Not from an animal: the pack has a vegan logo.' };
    if (strict && found.status === 'note') return { ...found, status: 'doubtful' };
    return found;
  });
  const sorted = [...weighed].sort((a, b) => RANK[b.status] - RANK[a.status]);
  const [first] = sorted;
  const answer = (name, headline) => ({ verdict: name, headline, findings: sorted, inOrder: weighed });

  if (first?.status === 'haram') {
    if (first.itself) return answer('haram', first.why);
    const logo = halalLogo ? 'The pack has a halal logo, but the list names ' : 'Contains ';
    return answer('haram', `${logo}${nameOf(first)}. ${first.why}`);
  }
  if (!findings.length) return answer('doubtful', 'There were no ingredients to check.');
  if (first.status === 'doubtful') return answer('doubtful', `${capital(nameOf(first))}. ${first.why}`);
  if (first.status === 'unknown') return answer('doubtful', `${capital(nameOf(first))} is not on the list and could not be checked.`);
  if (!complete) return answer('doubtful', 'Part of the ingredient list is missing.');
  if (halalLogo) return answer('halal', 'The pack has a halal logo and nothing haram is listed.');
  const notes = sorted.filter((found) => found.status === 'note').length;
  return answer('halal', notes ? `Nothing haram found. ${notes === 1 ? 'One ingredient has' : `${notes} ingredients have`} a small note.` : 'Every ingredient is fine.');
}
