// The checker. It splits a label into ingredients, looks every word up in the
// fixed list, and gives each ingredient one of five answers:
//   haram, doubtful, note (a small doubt), ok, or unknown (ask the two AIs).
// Anything it does not fully understand is "unknown". It is never "ok".
import { normalize, fold, hasNoSpaces, packed, runs } from './words.js';
import { closeShape, createSpeller, readCodes, sameShape, strokesApart } from './misread.js';
import { CROPS_JOINED, sourcesIn } from './sources.js';
import { BASICS, FILLERS, HEADING, JOINED_FILLERS, JOINED_NOISE, JOINING, LESS_THAN, NOISE, NOT_INGREDIENTS, ONLY_ALONE, ONLY_NEARBY, PROSE, PURPOSE, RUNS_ON, SAYS_CONTAINS, WITHOUT } from './label-words.js';

const RANK = { ok: 0, note: 1, unknown: 2, doubtful: 3, haram: 4 };
const worst = (list) => list.reduce((a, b) => (RANK[b.status] > RANK[a.status] ? b : a));

// Which source words settle a doubt, and what the ingredient then is.
const SETTLES = { halal: 'settled', fish: 'fish', egg: 'egg', microbe: 'microbe', plant: 'plant', synthetic: 'additive', vegan: 'plant', vegetarian: 'plant' };
const FROM_MILK = new Set(['cheese', 'whey', 'rennet', 'casein']); // "goat cheese" names the milk, not meat
const PORK = new Set(['pork', 'porkish']);
const NAMED_AFTER_MEAT = new Set(['pork', 'porkish', 'meat', 'mixed-meat', 'blood', 'animal-part']);
const NAMED_AFTER_DRINK = new Set(['drink', 'drink-trace', 'wine-grape', 'cider', 'low-alcohol']);
const NAMED_AFTER_FOOD = new Set(['cheese', 'whey', 'shellfish', 'casein']);
// Words that only name a job. They are dropped when the additive itself is named.
const JOB = new Set(['emulsifier', 'helper', 'gelling-agent']);
const NAMES_AN_ADDITIVE = /lecithin|glycerid|ester|polysorbate|ricinole|pgpr|stearoyl|lactylate|\bgum\b|pectin|agar|carrageenan|cellulose|alginate|phosphate|citrate|gelatin/i;
// For these, only "vegetable" or "microbial" will do. "Gelatin (soy)" makes no sense.
const NOT_FROM_CROPS = new Set(['gelatine', 'gelling-agent', 'gelatine-food', 'rennet', 'cheese', 'whey', 'casing', 'nucleotide', 'cysteine', 'stock', 'enzyme']);
const MADE_OF_FAT = new Set(['fat-based', 'emulsifier', 'glycerine', 'any-fat', 'oil', 'lecithin', 'gum-base', 'rarely-animal', 'vitamin', 'helper']);
const FROM = '(?:from|of|de|d|du|des|aus|von|vom|di|da|van|uit|av|af|från|fra|z|ze|din|origin|origine|based on|out of)';
// Traces of these are an allergy note. Gelatine or E471 after "may contain" is a list.
const TRACES = new Set(['pork', 'porkish', 'drink', 'meat', 'mixed-meat', 'cheese', 'whey', 'cider', 'stock', 'wine-grape', 'blood', 'mentioned']);
const LINK = '(?:(?:type|style|like|natural|artificial|raisin|smoky|smoked|naturel|naturale|fum[ée]|de|di|du|d|a|au|à) )*';
const FLAVOUR = '(?:flavou?r(?:ed|ing|ings|s)?|aromas?|aroması|aromalı|taste|smaak|smak|geschmack|seasoning)';
const FLAVOUR_FIRST = '(?:ar[oô]mes?|aromas?|aromat|aromi|aromatisante?|aromatizantes?|saborizantes?|sabor|gusto|go[uû]t|sapore|perisa|flavou?r(?:ing)?s?(?: substances?)?)';
const ENDS_IN_FLAVOUR = new RegExp(`(?:^| )${FLAVOUR}$`, 'u');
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
const IMITATION = /\b(?:imitation|artificial|mock|fake|meatless|meat free|plant based)\b/;
const SOY = '(?:soy|soya|soja|tofu|seitan|tempeh)';
/** "Soy bacon" and "bacon bits (soy)". Not "ham … soja" far apart in a list without commas. */
const isImitation = (phrase, plain) => IMITATION.test(plain) || new RegExp(`(?:^| )(?:${SOY} (?:\\S+ )?${phrase}|${phrase} (?:\\S+ )?${SOY})(?: |$)`, 'u').test(plain);
// "Pancetta di suino" and "pepperoni (pork)" leave no doubt.
const SAYS_PORK = /(?:^| )(?:pork|porc|porcin[eoa]?|suin[oaei]|maiale|cerdo|porco|suín[oa]s?|schwein\S*|varken\S*|svin\S*|fläskkött|griskött|flæskekød|wieprz\S*|vepř\S*|bravč\S*|sertés\S*|disznó\S*|domuz\S*|свин(?!ец|ц)\S*|χοιρ\S*)(?= |$)/u;

// Fixed expressions in which a dangerous word is harmless.
const WINES = 'wine|sherry|champagne|brandy|cognac|port|burgundy|beer|sake|chardonnay|merlot|pinot noir|cabernet sauvignon';
const VINS = 'vins?|vi|vino|vinho|blanc|blanco|branco|bianco|rouge|rosso|rojo|tinto|brandy|cognac|sherry|jerez|xérès|xeres|cidre|sidra|sidro|champagne|rioja|alcool|alcohol|alcol|álcool|aguardiente';
const EXPRESSIONS = [
  [/\b(?:blood|blut) (?=orangen?)/g, ''],
  [/\b(?:chicken|hens?|ducks?|quails?|goose|turkey) (?:s )?(?=eggs?\b)/g, ''],
  // "milk (cow)" names the milk, not beef
  [/\b(?:milk|cheese|lait|fromage|milch|käse|latte|formaggio|leche|queso|leite|queijo|melk|kaas)\b.*/, (rest) => rest.replace(/ (?:cows?|goats?|sheep|ewes?|buffalo|vache|chèvre|brebis|kuh|ziege|schaf|mucca|vacca|capra|pecora|bufala|vaca|cabra|oveja|búfala|koe|geit|schaap)(?= |$)/g, '')],
  [/\b(?:avoid|drink|drinking|consume|consuming|with) (?:any )?alcoholic (?:beverages?|drinks?)\b/g, ' '],
  // health claims and warnings: "helps to produce red blood cells", "high blood pressure"
  [/^(?!.*\b(?:dried|spray|animal|powder\S*)\b)(?=.*\b(?:cells?|vessels?|pressure|sugar|glucose|chol?est\S*|cotest\S*|colest\S*|lipids?|flow|clot\S*|circulation|brain|levels?|globules|glóbulos|globuli|formation|formación|formazione|bildung|vorming|normal\S*)(?= |$)).*$/u, (text) => text.replace(/(^| )(?:blood|bloed|blut|sang|sangre|sangue|h[ae]?[ée]?moglobin\S*|emoglobina|hämoglobin\S*)(?= |$)/gu, '$1 ')],
  [new RegExp(`\\b(?:(?:organic|red|white|rice|grande) )*(?:(?:${WINES}) )+vinegars?(?: powder)?\\b`, 'g'), 'wine vinegar'],
  [new RegExp(`(^| )(?:vinaigres?|aceto|vinagre)(?: balsami(?:que|co))?(?:(?: (?:et|e|y))? (?:de|d|di|del|du)(?: (?:${VINS}))+)+(?= |$)`, 'gu'), '$1wine vinegar'],
  [/(^| )(?:\S*wein \S*essig|\S*essig aus \S*wein)(?= |$)/gu, '$1wine vinegar'],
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
// "Tomatenpulver" is tomato, "Schinkenpulver" is ham.
const COMPOUND = /^(\p{L}{3,}?)(?:pulver|poeder|püree|puree|mark|saftkonzentrat|konzentrat|concentraat|koncentrat|extrakt|extract|raspeln?|flocken|vlokken|stücke|stückchen|würfel|sirup|siroop|paste|pasta|sap|saft)$/u;
const stems = (word) => { const stem = COMPOUND.exec(word)?.[1]; return stem ? [stem, `${stem}n`, `${stem}en`, `${stem}e`, ...(/[ns]$/.test(stem) ? [stem.slice(0, -1)] : [])] : []; };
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

/** "Bacon (cured with salt) beef": the text goes on after the brackets, maybe because a comma is missing. */
function goOn(node, text) {
  node.parts = [...(node.parts ?? [node.text]), text];
  node.text = `${node.text} ${text}`;
}

/** Splits "a, b (c, d), e: f" into nodes { text, head, inside, parts }. */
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
      if (text) goOn(node, text);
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
      } else if (text) goOn(node, text);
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
    } else if (char === '.' && /\bno$/i.test(buffer) && /^\.\s*\d/.test(source.slice(i, i + 3))) buffer += ' '; // "Yellow No. 5"
    else if (char === '.' && (after === '' || (/\s/.test(after) && !/\d/.test(before)) || /^\.\s+[\p{Lu}]/u.test(source.slice(i, i + 4)))) flush();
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

/** Where a sentence stops: at a full stop, a new line, or the end of the brackets it is in. A remark also stops at a comma. */
function sentenceEnd(text, start, isRemark) {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (OPEN.includes(text[i])) depth += 1;
    else if (CLOSE.includes(text[i])) {
      if (!depth) return i;
      depth -= 1;
    } else if (isRemark && !depth && /[,;]/.test(text[i])) return i;
    else if (text[i] === '\n' || text[i] === '。' || (text[i] === '.' && !/[\p{Ll}\p{N}]/u.test(text[i + 1] ?? ' '))) return i;
  }
  return text.length;
}

/**
 * Splits label text into ingredients and the sentences around them. Nothing is
 * dropped: a second list, or a list after an allergy note, is still read. A
 * sentence stays in the list too when `isList` finds ingredients in it.
 */
function sections(text, isList) {
  const plain = String(text)
    .replace(/<\/?(?:span|b|i|u|strong|em|p|br|div|sup|sub)\b[^<>]*>/gi, '') // <span class="allergen">
    .replace(/&(quot|lt|gt|amp|nbsp|#39|apos);?/g, (all, name) => ENTITIES[name])
    .replace(/_/g, ' ') // the database marks allergens with underscores
    .replace(/(^|[^\p{L}])[aá]c\.\s*(?=\p{Ll})/giu, '$1ácido ') // Spanish "ac. fólico"
    .replace(/([单單])\s*[，,、]\s*(?=[双雙]甘油)/g, '$1') // "单，双甘油脂肪酸酯" is one additive
    .replace(LESS_THAN, ' ; ');
  const heading = HEADING.exec(plain);
  const isTitle = heading && !/[,;،、，(（]/.test(plain.slice(0, heading.index)); // "Crunchy snack Ingredients:"
  const all = (isTitle ? plain.slice(heading.index + heading[0].length) : plain).replace(new RegExp(HEADING.source, 'giu'), '\n');

  const warnings = isTitle ? [plain.slice(0, heading.index)] : [];
  let list = '';
  let from = 0;
  NOT_INGREDIENTS.lastIndex = 0;
  for (let hit = NOT_INGREDIENTS.exec(all); hit; hit = NOT_INGREDIENTS.exec(all)) {
    // "Without pork" has to start a sentence or stand after a comma. In "sauce without pork" it belongs to the sauce.
    if (hit.groups.free && !/(?:^|[.;,\n•(])\s*$/.test(all.slice(0, hit.index + hit[0].length - hit.groups.free.length))) { NOT_INGREDIENTS.lastIndex = hit.index + 1; continue; }
    const start = hit.index + (/^[(]/.test(hit[0]) ? 1 : 0);
    const isRemark = hit.groups.remark !== undefined;
    const end = sentenceEnd(all, hit.index + hit[0].length, isRemark);
    const sentence = all.slice(start, end);
    warnings.push(sentence);
    list += `${all.slice(from, start)}\n${isList(sentence, isRemark) ? `${sentence}\n` : ''}`;
    from = end;
    NOT_INGREDIENTS.lastIndex = Math.max(end, hit.index + 1);
  }
  return { list: list + all.slice(from), warnings };
}

// --- The checker -------------------------------------------------------------------

export function createEngine({ groups, items, e: codes, names, hanzi = ['', ''] }) {
  const statusOf = (index) => groups[items[index][2]].status;
  const pork = items.findIndex(([id]) => id === 'en:pork');
  const worseIndex = (a, b) => (a === undefined || RANK[statusOf(b)] > RANK[statusOf(a)] ? b : a);

  // Taiwan and Hong Kong write 雞 where China writes 鸡. Both count as the same word.
  const short = new Map([...hanzi[0]].map((char, i) => [char, [...hanzi[1]][i]]));
  const simplified = (text) => text.replace(/\p{Script=Han}/gu, (char) => short.get(char) ?? char);

  const books = new Map(); // per language: exact phrases, without accents, without spaces
  function book(lang) {
    if (!books.has(lang)) {
      const exact = new Map(Object.entries(names[lang] ?? {}));
      const plain = new Map();
      const joined = new Map();
      for (const [phrase, index] of exact) {
        if (lang !== 'vi' && fold(phrase) !== phrase) plain.set(fold(phrase), worseIndex(plain.get(fold(phrase)), index));
        if (!hasNoSpaces(phrase)) continue;
        const word = phrase.replace(/ /g, '');
        for (const form of lang === 'zh' ? new Set([word, simplified(word)]) : [word]) joined.set(form, worseIndex(joined.get(form), index));
      }
      books.set(lang, { exact, plain, joined, shapes: undefined });
    }
    return books.get(lang);
  }

  /** The unspaced names again, for characters that look alike in a photo. */
  function shapes(lang) {
    const kept = book(lang);
    if (!kept.shapes) {
      kept.shapes = { same: new Map(), close: new Map(), korean: new Map() };
      for (const [phrase, index] of kept.joined) for (const [map, shape] of [[kept.shapes.same, sameShape(phrase)], [kept.shapes.close, closeShape(phrase)]]) map.set(shape, worseIndex(map.get(shape), index));
    }
    if (lang === 'ko' && !kept.shapes.korean.size) for (const [phrase, index] of kept.joined) if (/^[가-힣]{3,}$/.test(phrase)) kept.shapes.korean.set(phrase.length, [...(kept.shapes.korean.get(phrase.length) ?? []), [phrase, index]]);
    return kept.shapes;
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

  /** Finds one phrase in the given languages: { index, inEnglish }, or undefined. */
  function lookUp(phrase, langs) {
    for (const lang of langs) {
      const { exact, plain } = book(lang);
      const whole = exact.get(phrase);
      if (whole !== undefined) return { index: whole, inEnglish: lang === 'en' };
      const same = lang === 'zh' ? book(lang).joined.get(simplified(phrase.replace(/ /g, ''))) : undefined;
      if (same !== undefined) return { index: same };
      for (const form of ADDS_S.has(lang) ? [phrase, ...singulars(phrase)] : lang === 'ar' ? [phrase, withoutArticle(phrase)] : [phrase]) {
        const index = exact.get(form) ?? (lang === 'vi' ? undefined : plain.get(fold(form)));
        if (index !== undefined) return { index, inEnglish: lang === 'en' };
      }
    }
    for (const stem of phrase.includes(' ') ? [] : stems(phrase)) {
      for (const lang of langs) {
        const index = book(lang).exact.get(stem);
        if (index !== undefined) return { index };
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
          if (size === 1 && words.length > 1 && !(langs[0] === 'en' && start === words.length - 1 && /^(?:ale|stout|port|mead|scotch)$/.test(phrase)) && [phrase, ...singulars(phrase)].some((form) => ONLY_ALONE.has(form))) continue;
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

  const isRisky = (index) => RANK[statusOf(index)] >= RANK.doubtful;
  /** True when a dangerous name is printed inside an unspaced phrase. */
  function holdsRisk(lang, phrase) {
    for (let start = 0; start < phrase.length - 1; start += 1) for (let end = start + 2; end <= phrase.length; end += 1) {
      const index = book(lang).joined.get(phrase.slice(start, end));
      if (index !== undefined && isRisky(index)) return true;
    }
    return false;
  }

  /** The same for Korean, Japanese, Chinese and Thai, where words are not spaced. */
  function scanJoined(text, langs) {
    const taken = new Array(text.length).fill(false);
    const found = [];
    const look = (lang, printed) => {
      const { joined } = book(lang);
      if (joined.has(printed)) return { index: joined.get(printed) };
      const phrase = lang === 'zh' ? simplified(printed) : printed;
      if (joined.has(phrase)) return { index: joined.get(phrase) };
      if (!fromPhoto || phrase.length < 2) return undefined;
      const { same, close, korean } = shapes(lang);
      const index = same.get(sameShape(phrase));
      if (index !== undefined) return { index };
      // "잠올레인유" is one stroke away from palm olein. When several names are that close, the worst counts.
      const nearby = /^[가-힣]{3,}$/.test(phrase) ? (korean.get(phrase.length) ?? []).filter(([name]) => strokesApart(name, phrase) === 1) : [];
      const guess = close.get(closeShape(phrase)) ?? (nearby.length ? nearby.map(([, near]) => near).reduce(worseIndex) : undefined);
      // "オレンジビール" is close to orange peel, but it says beer
      return guess === undefined || (!isRisky(guess) && holdsRisk(lang, phrase)) ? undefined : { index: guess, isGuess: phrase.length < 4 };
    };
    for (let size = Math.min(text.length, 24); size > 0; size -= 1) {
      for (let start = 0; start + size <= text.length; start += 1) {
        if (taken[start] || taken.slice(start, start + size).some(Boolean)) continue;
        const phrase = text.slice(start, start + size);
        const match = langs.map((lang) => look(lang, phrase)).find(Boolean);
        if (!match) continue;
        // Japanese "ラム" (rum) is also the end of "グラム" (gram).
        if (phrase.length <= 3 && /^[ァ-ヺー]+$/.test(phrase) && /[ァ-ヺー]/.test(text[start - 1] ?? '')) continue;
        // Thai "หมู่" (group) is not "หมู" (pork): the next mark changes the word.
        if (/^\p{M}/u.test(text.slice(start + size))) continue;
        found.push({ ...match, phrase });
        taken.fill(true, start, start + size);
      }
    }
    const rest = [...text].length === text.length ? text.split('').map((char, i) => (taken[i] ? '\n' : char)).join('') : text;
    return { found, left: rest.replace(JOINED_FILLERS, '\n').replace(/\d+/g, '\n').split('\n').flatMap(runs) };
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

  const speller = createSpeller(names);
  let fromPhoto = false; // while text from a photo is being judged

  /** Everything the list knows about one piece of text. */
  function understand(text, lang, context = {}) {
    const read = readAsPrinted(fromPhoto ? readCodes(text) : text, lang, context);
    return fromPhoto && read.left.length ? respelled(text, lang, context, read) : read;
  }

  /** True for a word that is used in ingredient names. Half a word is not. */
  const isWord = (word, lang) => speller.knows(normalize(word), [lang, 'en'].filter(Boolean));

  const mayBe = (words) => ({ status: 'doubtful', isGuess: true, why: `This may say “${words}”. Look at your pack.` });
  const worstRank = ({ hits }) => Math.max(-1, ...hits.map((hit) => RANK[hit.status]));

  /**
   * Tries other spellings for the words nobody knows. When one of them is
   * dangerous, that one counts. A short word standing alone only counts then.
   */
  function respelled(text, lang, context, printed) {
    let best = printed;
    let words = normalize(tidy(readCodes(text)));
    const guesses = [];
    // the dangerous things a spelling brings in
    const brings = (read, spelling) => read.hits.filter((hit) => RANK[hit.status] >= RANK.doubtful && (hit.phrase ?? '').split(' ').some((word) => spelling.split(' ').includes(word)));
    for (const word of new Set(printed.left)) {
      const versions = speller.respell(word, [...new Set([lang, 'en'].filter(Boolean))]).map((spelling) => {
        const next = ` ${words} `.replace(` ${word} `, ` ${spelling} `).trim();
        return { next, spelling, read: readAsPrinted(next, lang, context) };
      }).filter(({ read }) => read.left.length < best.left.length).sort((a, b) => worstRank(b.read) - worstRank(a.read));
      if (!versions.length) continue;
      const [top] = versions;
      const isRisky = brings(top.read, top.spelling).length > 0;
      if (words === word && word.length < 6 && !isRisky) continue;
      if (isRisky && (word.length < 6 || versions.some(({ read, spelling }) => !brings(read, spelling).length))) guesses.push(top.spelling);
      best = top.read;
      words = top.next;
    }
    for (const spelling of guesses) for (const hit of brings(best, spelling)) Object.assign(hit, mayBe(spelling));
    return best;
  }

  function readAsPrinted(text, lang, context = {}) {
    const found = [];
    const left = [];
    // "Branntwein- und Weißweinessig" is two vinegars.
    let rest = tidy(text.replace(/\p{L}*wein-\s*(?:und|oder|u\.)\s+(?=\p{L}*essig)/giu, '')).replace(CODE, (all, lead, digits, letter, roman) => {
      const index = codeIndex(digits, letter?.toLowerCase(), roman);
      if (index === undefined) left.push(all.trim());
      else found.push({ index, code: normalize(all) });
      return `${lead} `;
    });
    const printed = normalize(rest);
    const phrase = lookUp(printed, languages(printed, lang)) ? printed : simplify(printed);
    if (/^\d{3,4}[a-z]?$/.test(phrase) && codes[phrase] !== undefined) {
      found.push({ index: codes[phrase], code: phrase }); // "(471)" on Asian and Australian packs
    } else if (phrase) {
      const langs = languages(phrase, lang);
      const whole = lookUp(phrase, langs) ?? (hasNoSpaces(phrase) ? undefined : lookUpAnywhere(phrase, true));
      if (whole) found.push({ ...whole, phrase });
      else {
        const scan = hasNoSpaces(phrase) ? scanJoined(packed(phrase), langs) : scanWords(phrase.split(' '), langs);
        found.push(...scan.found);
        const sources = sourcesIn(phrase);
        for (const word of scan.left) {
          const source = [...sourcesIn(word)];
          if (sources.size && source.length && (!word.includes(' ') || isOnlySource(word)) && !source.some((name) => name === 'animal' || name === 'othermeat')) continue; // "palm", "vegetable": said where it comes from
          // Latin words inside Korean or Japanese text
          const more = hasNoSpaces(phrase) && !hasNoSpaces(word) ? scanWords(word.split(' '), [...new Set([lang, 'en', 'xx'].filter(Boolean))]) : { found: [], left: [word] };
          found.push(...more.found);
          left.push(...more.left);
        }
      }
    }
    // "Soy lecithin as an emulsifier" says which emulsifier it is.
    const named = found.some((match) => match.code || NAMES_AN_ADDITIVE.test(items[match.index][1]));
    const kept = named ? found.filter((match) => !JOB.has(items[match.index][2])) : found;
    const noise = hasNoSpaces(phrase)
      ? !phrase.replace(JOINED_NOISE, '').replace(/[\d\s]+/g, '')
      : phrase.split(' ').every((word) => !word || isPlain(NOISE, word, [lang]) || /^(\d+|[a-z])$/.test(word));
    if (!found.length && !left.length && !noise) left.push(phrase);
    return { hits: weigh(kept.length ? kept : found, text, lang, context), left, empty: !found.length && !left.length };
  }

  const joinsTwo = (text) => JOINS_TWO.test(` ${normalize(text)} `) || /&|\+/.test(text);
  const joints = (lang) => `(?:${JOINING[lang] ?? 'et|und|y|och|og'}|and|or)`;
  const monoDi = (phrase) => phrase.replace(/\bmono(?:gl[iy]c[ée]rides?)? (?:\S+ )?di/g, 'mono di');

  /**
   * What the words right next to a match say about it: "soy lecithin", "E471 of
   * vegetable origin". Not "E471 and soy lecithin", and not "potato starch
   * gelatin", where a comma is missing.
   */
  function beside({ phrase, code }, group, text, lang) {
    if (hasNoSpaces(text)) {
      const joined = normalize(text).replace(/ /g, '');
      const found = sourcesIn(text);
      if (phrase && CROPS_JOINED.some((crop) => new RegExp(`${crop}(?:油|유|由来|유래)?${phrase}`, 'u').test(joined))) found.add('plant');
      return found;
    }
    const all = ` ${monoDi(normalize(text.replace(/[&+]/g, ' and ')))} `;
    const key = ` ${monoDi(phrase ?? code ?? '')} `;
    const at = all.indexOf(key);
    if (at < 0) return joinsTwo(text) ? new Set() : sourcesIn(text);
    const joint = new RegExp(` ${joints(lang)} `, 'u');
    const before = all.slice(0, at + 1).split(joint).at(-1).trim();
    const after = all.slice(at + key.length - 1).split(joint)[0].trim();

    const found = new Set([...sourcesIn(`${before} ; ${after}`)].filter((source) => ['halal', 'vegan', 'vegetarian'].includes(source)));
    const take = (words, crops) => { for (const source of sourcesIn(words)) found.add(crops && isCrop(source, group) ? 'plant' : source); };
    // directly in front, or with "oil" or "based" in between
    if (phrase) take(phrase, true); // "hydrogenated palm oil" names it itself
    const front = new RegExp(`(?:^| )((?:non |not )?\\S+)(?: (?:origin|origine|based|derived|source${MADE_OF_FAT.has(group) ? '|oil|oils|öl|fat|fruit|kernel' : ''}))?$`, 'u').exec(before);
    if (front) take(front[1], !code);
    take(after.split(' ')[0], false);
    const from = new RegExp(`^(?:\\S+ ){0,4}?${FROM} ((?:\\S+ ?){1,4})`, 'u').exec(after);
    if (from) take(from[1], true);
    return found;
  }

  /** Palm can be made into an emulsifier. Wheat cannot, but it can be made into a protein. */
  const isCrop = (source, group) => source === 'crop' || (source === 'starchy' && !MADE_OF_FAT.has(group));

  /** "(palm, rapeseed)" says where it comes from. "(corn syrup)" is one more ingredient. */
  const isOnlySource = (text) => normalize(text).split(' ').every((word) => !word || FILLERS.has(word) || /^(?:\d+|oils?|öl|fats?|based|derived|origine?|sources?)$/.test(word) || sourcesIn(word).size > 0);

  /**
   * Applies the words around a match: "fish gelatine", "turkey ham", "rum flavouring".
   * `around` is what stands in front ("emulsifier:"), `inside` what stands in brackets.
   */
  function weigh(found, text, lang, { around = '', inside = '' } = {}) {
    const title = joinsTwo(around) ? new Set() : sourcesIn(around);
    const bracket = sourcesIn(inside);
    const isShort = normalize(around).split(' ').length <= 3; // "palm oil emulsifier: E471", not a whole run-on list
    const isSource = isOnlySource(inside);
    const own = sourcesIn(text);
    const everything = new Set([...own, ...sourcesIn(around), ...bracket]);
    const plain = simplify(normalize(`${around} ${text} ${inside}`));
    const alone = simplify(normalize(text));
    const isFlesh = (group) => group === 'pork' || group === 'blood'; // "flavouring (pork)" holds pork, "pork flavouring" may not
    // "Turkey ham", or "ham (turkey)". Not "turkey and ham".
    const otherMeat = own.has('othermeat') ? !joinsTwo(text) : everything.has('othermeat') && !joinsTwo(`${text} ${around} ${inside}`);
    return [...new Map(found.map((match) => [match.index, match])).values()].map((match) => {
      const { index, inEnglish, phrase } = match;
      let group = items[index][2];
      if (phrase && RANK[groups[group].status] >= RANK.doubtful && isDenied(phrase, plain)) group = 'free-from';
      else if (phrase && !(isFlesh(group) && normalize(inside).includes(phrase)) && isFlavourOf(phrase, isFlesh(group) ? alone : plain)) {
        if (NAMED_AFTER_MEAT.has(group)) group = 'meat-flavour';
        else if (NAMED_AFTER_DRINK.has(group)) group = 'drink-flavour';
        else if (NAMED_AFTER_FOOD.has(group)) group = 'flavouring';
      } else if (group === 'drink' && NO_ALCOHOL.test(plain)) group = 'low-alcohol';
      const { fix, status } = groups[group];
      if (status !== 'ok') {
        const sources = new Set([...beside(match, group, text, lang), ...title, ...bracket]);
        if ((isShort && [...title].some((source) => isCrop(source, group))) || (isSource && [...bracket].some((source) => isCrop(source, group)))) sources.add('plant');
        if (NOT_FROM_CROPS.has(group) && !sourcesIn(`${text} ${around} ${inside}`).has('plant')) sources.delete('plant');
        const blocked = everything.has('animal') || (everything.has('othermeat') && !FROM_MILK.has(group));
        const settled = Object.keys(SETTLES).find((source) => fix.includes(source) && sources.has(source) && (source === 'halal' || source === 'vegan' || !blocked));
        if (settled) group = SETTLES[settled];
        else if (group === 'cheese' && RENNET.test(plain)) group = 'microbe';
        else if (group === 'porkish' && SAYS_PORK.test(normalize(`${text} ${inside}`))) group = 'pork';
        else if (group === 'porkish' && isImitation(phrase ?? '', normalize(text))) group = 'meat-flavour';
        else if ((group === 'porkish' || group === 'cut') && otherMeat) group = 'meat';
      }
      if (match.isGuess && RANK[groups[group].status] >= RANK.doubtful) return { group, name: items[index][1], phrase, ...mayBe(items[index][1]) };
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
    : { original, english, status: result.status, why: result.why, by: 'list', group: result.group, animal: groups[result.group].animal, ...(result.isGuess ? { isGuess: true } : {}) });

  /** English words stay as printed. Other languages and E-numbers get their English name. */
  const englishOf = ({ hits, left }, printed) => {
    if (hits.length && hits.every((hit) => hit.inEnglish)) return printed;
    return left.length ? '' : [...new Set(hits.map((hit) => hit.name))].join(', ');
  };

  const isComplete = ({ hits, left }) => hits.length > 0 && !left.length;

  /** "E471 & soya lecithin" are two ingredients when each side makes sense by itself. */
  function splitPair(node, lang) {
    const text = node.head ? node.tail : node.text;
    if (!text || lookUp(normalize(text), languages(normalize(text), lang))) return null;
    for (const joint of text.matchAll(new RegExp(`\\s+(?:and/or|et/ou|und/oder|y/o|e/o|en/of|och/eller|og/eller|${joints(lang)})\\s+|\\s*[&+]\\s*`, 'giu'))) {
      const left = text.slice(0, joint.index);
      const right = text.slice(joint.index + joint[0].length);
      // "mono & diglycerides", "Branntwein- und Weinessig" and "rum and raisin flavour" are one thing
      if (/(?:\bmono|-)\s*$/i.test(left) || ENDS_IN_FLAVOUR.test(normalize(right))) continue;
      // "vinaigre d'alcool et de vin": the second half still belongs to the first word
      if (/^(?:de|du|des|di|del|della|do|da|of|from|von|vom|van|av|af|från|fra|z|ze)\s|^d['’]/i.test(right)) continue;
      if (!left || !right || !isComplete(understand(left, lang)) || !isComplete(understand(right, lang))) continue;
      const part = (words, inside) => (node.head ? { text: `${node.head}: ${words}`, head: node.head, tail: words, inside } : { text: words, inside });
      return [part(left, []), part(right, node.inside)];
    }
    return null;
  }

  /**
   * "Lecithin (soy) gelatin, sugar" misses a comma, so the gelatin stands by
   * itself. "Soya (non-GM) lecithin" is one thing, and the list knows it whole.
   */
  function splitAfterBrackets(node, lang) {
    if (!node.parts) return null;
    const [first, ...later] = node.parts;
    const front = node.head ? node.tail : first;
    const isWhole = (words) => lookUp(normalize(words), languages(normalize(words), lang)) !== undefined;
    if (!isComplete(understand(front, lang))) return null; // "coating (12%) maize flour" is read in one go
    let text = first;
    const alone = [];
    for (const part of later) {
      if (!isWhole(`${front} ${part}`) && isComplete(understand(part, lang))) alone.push({ text: part, inside: [] });
      else text = `${text} ${part}`;
    }
    return [withHead({ text, inside: node.inside, wide: node.wide }), ...alone];
  }

  /** Judges a parsed node and what sits inside it. */
  function judgeNode(node, lang) {
    const pieces = splitAfterBrackets(node, lang);
    if (pieces) return pieces.flatMap((piece) => judgeNode(piece, lang));
    const pair = splitPair(node, lang);
    if (pair) return pair.flatMap((part) => judgeNode(part, lang));
    const { inside } = node;
    const isLabel = node.tail && !understand(node.tail, lang).empty; // "Wheat: USA" is wheat, not a kind of USA
    const head = isLabel ? understand(node.head, lang) : null;
    const text = isLabel ? node.tail : node.head ?? node.text;
    const extra = headFinding(head, node);
    const opens = (result, count) => result.group && groups[result.group].opened > 0 && groups[result.group].opened <= count;

    if (inside.length > 1 || inside[0]?.inside.length) {
      const results = inside.flatMap((child) => judgeNode(child, lang));
      if (results.length) {
        const read = understand(text, lang, { around: node.head, inside: inside.map(labelOf).join(' ') });
        const itself = answer(read);
        if (RANK[itself.status] >= RANK.doubtful && !opens(itself, inside.length)) results.unshift(finding(node.text, englishOf(read, node.text), itself));
        return [...extra, ...results];
      }
    }

    const child = inside.length === 1 && !(PURPOSE.test(inside[0].text) && isHarmless(understand(inside[0].text, lang))) ? inside[0].text : '';
    const context = { around: isLabel ? node.head : '', inside: inside.map(labelOf).join(' ') };
    let read = understand(text, lang, context);
    if (child && !understand(child, lang).empty) {
      // "emulsifier (E471)" is E471. "gelatine (fish)" is read as one phrase.
      read = !text || opens(answer(read), 1) ? understand(child, lang, { around: `${context.around} ${text}`.trim() }) : ONLY_ALONE.has(normalize(text)) ? read : understand(`${text} ${child}`, lang, { ...context, around: `${context.around} ${text}`.trim() });
    }
    return read.empty || isSentence(node, read) ? extra : [...extra, finding(labelOf(node), englishOf(read, labelOf(node)), answer(read))];
  }

  const isHarmless = ({ hits }) => hits.every((hit) => RANK[hit.status] < RANK.doubtful);

  /** "Store in a cool place" after the list is no ingredient. A sentence that names something risky is kept. */
  function isSentence(node, read) {
    if (!read.left.length || !isHarmless(read)) return false;
    const text = labelOf(node);
    if (/\bwww\.|https?:|@\S+\.|\b\d+ ?(?:kj|kcal)\b/i.test(text)) return true;
    const list = normalize(text).split(' ');
    const prose = list.filter((word) => PROSE.has(word)).length;
    return prose >= 2 && (!read.hits.length || prose >= list.length / 4);
  }

  /** "Pork filling: ..." still counts, "Emulsifier: ..." and "Dough: ..." do not. */
  function headFinding(head, node) {
    if (!head || head.empty) return [];
    const result = answer(head);
    if (RANK[result.status] < RANK.doubtful || groups[result.group].opened) return [];
    return [finding(node.head, englishOf(head, node.head), result)];
  }

  /** "Free from pork, lard and alcohol." Not when it goes on with "contains", or with water and salt. */
  const isWithout = (sentence) => WITHOUT.test(sentence) && !BASICS.test(sentence) && !/[,;.]\s*(?:but |and |it )*(?:contains?|contient|enthält|contiene|bevat)(?!\S* (?:no|pas|kein))/i.test(sentence.replace(WITHOUT, ''));

  /** Finds ingredients in a sentence that looked like an allergy or storage note. */
  const isList = (sentence, lang, isRemark) => {
    if (isWithout(sentence)) return false;
    const table = /nutrition|nährwert|valeurs? nutri|nutricional|brennwert|\bk(?:j|cal)\b/i.test(sentence); // lists fat and protein by weight
    if (!isRemark && !table && (RUNS_ON.test(sentence) || BASICS.test(sentence))) return true;
    return parseList(sentence).some((node) => understand(labelOf(node), lang).hits.some((hit) => RANK[hit.status] >= RANK.doubtful && !TRACES.has(hit.group) && !(table && ['any-fat', 'protein'].includes(hit.group))));
  };

  /** A typed or stored ingredient list. With `photo`, letters the camera got wrong are forgiven. */
  function judgeText(text, lang, { photo = false } = {}) {
    fromPhoto = photo;
    try {
      const { list, warnings } = sections(text, (sentence, isRemark) => isList(sentence, lang, isRemark));
      return [...parseList(list).flatMap((node) => judgeNode(node, lang)), ...warnings.map((warning) => judgeWarning(warning, lang)).filter(Boolean)];
    } finally {
      fromPhoto = false;
    }
  }

  /** The language of a list: the one that knows most of its words. "" when none does. */
  function guessLanguage(text) {
    const words = normalize(text).split(' ').filter((word) => word.length > 2 && !/\d/.test(word));
    const joined = words.filter(hasNoSpaces).join('');
    if (joined.length > words.join('').length / 2) return languages(joined)[0] ?? '';
    let best = ['', 0];
    for (const [lang, known] of Object.entries(names)) {
      let hits = 0;
      words.forEach((word, i) => { if (known[word] !== undefined) hits += 1; if (known[`${word} ${words[i + 1]}`] !== undefined) hits += 1.5; });
      if (hits > best[1] || (hits === best[1] && lang === 'en')) best = [lang, hits];
    }
    return best[0];
  }

  /** Looks for pork and alcohol in a sentence next to the list. */
  function judgeWarning(text, lang) {
    if (isWithout(text)) return null;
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

  return { parse: (text) => parseList(sections(text, (sentence, isRemark) => isList(sentence, undefined, isRemark)).list), judge, judgeName, judgeText, judgeWarning, guessLanguage, isWord, groups };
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
  // `reason` is the headline in pieces, for i18n.js to say in another language.
  const answer = (name, headline, key, more = {}) => ({ verdict: name, headline, reason: { key, ...more }, findings: sorted, inOrder: weighed });

  if (first?.status === 'haram') {
    if (first.itself) return answer('haram', first.why, '', { found: first });
    const logo = halalLogo ? 'The pack has a halal logo, but the list names ' : 'Contains ';
    return answer('haram', `${logo}${nameOf(first)}. ${first.why}`, halalLogo ? 'head.logoBut' : 'head.contains', { found: first });
  }
  if (!findings.length) return answer('doubtful', 'There were no ingredients to check.', 'head.nothing');
  if (first.status === 'doubtful') return answer('doubtful', `${capital(nameOf(first))}. ${first.why}`, 'head.first', { found: first });
  if (first.status === 'unknown') return answer('doubtful', `${capital(nameOf(first))} is not on the list and could not be checked.`, 'head.unknown', { found: first });
  if (!complete) return answer('doubtful', 'The photo may not show the whole ingredient list.', 'head.part');
  if (halalLogo) return answer('halal', 'The pack has a halal logo and nothing haram is listed.', 'head.logo');
  const notes = sorted.filter((found) => found.status === 'note').length;
  return notes ? answer('halal', `Nothing haram found. ${notes === 1 ? 'One ingredient has' : `${notes} ingredients have`} a small note.`, 'head.notes', { notes }) : answer('halal', 'Every ingredient is fine.', 'head.fine');
}
