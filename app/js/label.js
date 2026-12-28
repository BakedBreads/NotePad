// From the loose lines of text a camera finds on a pack to its ingredient list.
// Everything around the list is left out: slogans, tables, advice, addresses.
import { fold, hasNoSpaces, normalize } from './words.js';
import { AFTER_LIST, HEADING_WORDS, HEADINGS_ELSEWHERE, NOT_A_HEADING, NUTRITION } from './label-words.js';

const UNREADABLE = 0.6; // below this the letters are mostly guesses
const FROM_RIGHT = /[\u0590-\u08ff\ufb1d-\ufefc]/; // Arabic and Hebrew

// --- Putting lines in order ----------------------------------------------------------

/** Joins printed lines. A word cut by a hyphen becomes one word again. */
function joinRows(rows) {
  let text = '';
  for (const row of rows) {
    if (/\p{L}-$/u.test(text) && /^\p{L}/u.test(row.text) && !/^(?:und|oder|u|o|et|ou|and|or|y|e|en|of|og|och|i)\s/iu.test(row.text)) text = text.slice(0, -1);
    else if (text && !(hasNoSpaces(text.at(-1)) && hasNoSpaces(row.text[0]))) text += ' ';
    row.from = text.length;
    text += row.text;
    row.to = text.length;
  }
  return text;
}

/** How far one row stands under another, measured where both have print. */
function between(upper, lower) {
  const at = (Math.max(upper.left, lower.left) + Math.min(upper.right, lower.right)) / 2;
  return lower.yAt(at) - upper.yAt(at);
}

/**
 * Puts lines in reading order: one part for each column or paragraph, as
 * { text, rows }. A line that was seen but could not be read becomes "…".
 */
export function arrange(lines) {
  const seen = lines.filter((line) => line.text || line.w > line.h * 3);
  if (!seen.some((line) => line.text)) return [];
  // Turn everything so that the print runs from left to right.
  const turn = Math.atan2(seen.reduce((sum, line) => sum + line.uy * line.w, 0), seen.reduce((sum, line) => sum + line.ux * line.w, 0));
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const pieces = seen.map((line) => {
    const x = line.cx * cos + line.cy * sin;
    const y = line.cy * cos - line.cx * sin;
    const lean = (line.uy * cos - line.ux * sin) / Math.max(0.2, line.ux * cos + line.uy * sin);
    // Lines on a bottle bend, so their height is taken at the place that matters.
    const yAt = (at) => { const far = Math.max(-line.w / 2, Math.min(line.w / 2, at - x)); return y + lean * far + (line.bend ?? 0) * far ** 2; };
    return { ...line, line, text: line.text || '…', left: x - line.w / 2, right: x + line.w / 2, y, yAt };
  });

  // Pieces of the same printed line stand close together, side by side.
  for (const piece of pieces) {
    let next;
    for (const other of pieces) {
      const h = Math.min(piece.h, other.h);
      const gap = other.left - piece.right;
      if (other === piece || other.left <= piece.left || Math.abs(other.yAt(other.left) - piece.yAt(piece.right)) > h * 0.5 || Math.max(piece.h, other.h) > h * 1.6 || gap < -h * 0.8 || gap > h * 1.25) continue;
      if (findHeadings(other.text)[0]?.start === 0) continue; // the next column starts here
      if (!next || other.left < next.left) next = other;
    }
    if (next && !next.taken) { piece.next = next; next.taken = true; }
  }
  const rows = pieces.filter((piece) => !piece.taken).map((first) => {
    const parts = [];
    for (let piece = first; piece; piece = piece.next) parts.push(piece);
    const width = parts.reduce((sum, part) => sum + part.w, 0);
    const mean = (key) => parts.reduce((sum, part) => sum + part[key] * part.w, 0) / width;
    const words = parts.map((part) => part.text);
    if (FROM_RIGHT.test(words.join(''))) words.reverse();
    const yAt = (at) => (parts.find((part) => at <= part.right) ?? parts.at(-1)).yAt(at);
    const scores = parts.filter((part) => part.line.text).map((part) => part.score);
    return { text: words.join(' '), lines: parts.map((part) => part.line), score: scores.length ? Math.min(...scores) : 0, isUnread: scores.length < parts.length, left: parts[0].left, right: parts.at(-1).right, y: mean('y'), h: mean('h'), yAt };
  });

  // Each line goes on in the nearest one under it, when both agree.
  const distance = (upper, lower) => {
    const h = Math.min(upper.h, lower.h);
    const down = between(upper, lower);
    const shared = Math.min(upper.right, lower.right) - Math.max(upper.left, lower.left);
    if (upper === lower || down < h * 0.4 || down > Math.max(upper.h, lower.h) * 2.1 || Math.max(upper.h, lower.h) > h * 2 || shared < 0.3 * Math.min(upper.right - upper.left, lower.right - lower.left)) return Infinity;
    return down + Math.abs(lower.left - upper.left) * 0.05;
  };
  const nearest = (row, rate) => rows.reduce((best, other) => (rate(other) < (best ? rate(best) : Infinity) ? other : best), undefined);
  for (const row of rows) {
    const under = nearest(row, (other) => distance(row, other));
    if (under && nearest(under, (other) => distance(other, under)) === row) { row.under = under; under.over = row; }
  }
  return rows.filter((row) => !row.over).sort((a, b) => a.y - b.y || a.left - b.left).map((first) => {
    const list = [];
    for (let row = first; row; row = row.under) list.push(row);
    return { rows: list, text: joinRows(list), left: Math.min(...list.map((row) => row.left)), right: Math.max(...list.map((row) => row.right)), top: first.y - first.h / 2, bottom: list.at(-1).y + list.at(-1).h / 2, h: list.reduce((sum, row) => sum + row.h, 0) / list.length };
  });
}

// --- Finding the start of a list --------------------------------------------------------

/** How many letters two words differ by, up to `limit`. */
function differs(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > limit) return false;
    row = next;
  }
  return row[b.length] <= limit;
}

const isHeadingWord = (word) => HEADING_WORDS.some((heading) => differs(word, heading, heading.length > 8 ? 2 : heading.length > 6 ? 1 : 0));

/** Where "Ingredients" starts a list, in any language, as [{ start, end }]. Forgives a few wrong letters. */
export function findHeadings(text) {
  const found = [];
  const add = (start, end) => {
    const last = found.at(-1);
    if (last && !/[\p{L}\p{N}]/u.test(text.slice(last.end, start))) last.end = Math.max(end, last.end); // "Ingredients / Zutaten:"
    else found.push({ start, end });
  };
  for (const match of text.matchAll(HEADINGS_ELSEWHERE)) add(match.index, match.index + match[0].length);
  for (const match of text.matchAll(/[\p{Script=Latin}\p{M}]{4,}/gu)) {
    const word = fold(normalize(match[0]));
    const glued = HEADING_WORDS.find((heading) => heading.length > 8 && word.length > heading.length + 2 && word.startsWith(heading)); // "INGREDIENTSMADE"
    if (!glued && !isHeadingWord(word)) continue;
    const start = match.index;
    const end = glued ? start + glued.length : start + match[0].length;
    const before = text.slice(0, start).trimEnd();
    const after = text.slice(end);
    const mark = /^\s*[)\]]?\s*[:：./;]\s*/.exec(after)?.[0];
    const opens = !before || /[.;:,)\]|•·/\-–*]$/.test(before);
    const isCapital = /^\p{Lu}/u.test(match[0]);
    const next = /^\s*[\p{L}]+/u.exec(after)?.[0].trim() ?? '';
    const startsList = /^\s*[\p{Lu}\d*•·\-–([\p{Script=Han}\p{Script=Kana}\p{Script=Thai}\p{Script=Arabic}]/u.test(after) && !NOT_A_HEADING.has(fold(normalize(next)));
    if (mark && (/[:：]/.test(mark) || (opens && isCapital) || isCapital && word === fold(normalize(match[0])) && !/[.]/.test(mark))) add(start, end + mark.length);
    else if (glued || (!mark && ((startsList && (isCapital || opens)) || (!after.trim() && opens && (isCapital || !before))))) add(start, end + /^\s*/.exec(after)[0].length);
  }
  return found.sort((a, b) => a.start - b.start);
}

// --- Judging what the lists say --------------------------------------------------------------

const RISKY = new Set(['haram', 'doubtful']);
const isKnown = (found) => found.status !== 'unknown';

// "Vit. E" and "min. 5%" go on after their full stop.
const SHORTENED = /(?:^|[^\p{L}])(?:[Nn][or]|NO|NR|[Vv]it|VIT|z\.B|[Bb]zw|[Cc]a|[Ii]nkl|[Mm]in|[Mm]ax|[Dd]ist|DIST|[AaÁá]c)$/u;

/** Splits text at full stops and where advice or an address starts (`aside`). */
function sentences(text) {
  const asides = [...text.matchAll(AFTER_LIST)].map((match) => ({ at: match.index + /^[^\p{L}\p{N}]*/u.exec(match[0])[0].length, to: match.index + match[0].length }));
  const stops = [...text.matchAll(/[.。](?=\s*["“„«(*]?[\p{Lu}\p{Lo}])/gu)].filter(({ index }) => !SHORTENED.test(text.slice(Math.max(0, index - 9), index))).map((match) => match.index + match[0].length).filter((at) => !asides.some((aside) => at > aside.at && at <= aside.to));
  const edges = [...new Set([0, ...stops, ...asides.map((aside) => aside.at), text.length])].sort((a, b) => a - b);
  return edges.slice(1).map((to, i) => ({ from: edges[i], to, text: text.slice(edges[i], to), aside: asides.some((aside) => aside.at === edges[i]) })).filter((part) => part.text.trim());
}

/**
 * Judges the text after a heading. The first sentence is the list. A later one
 * only counts when it names ingredients, or is so short that it may be one.
 */
function judgeList(text, engine) {
  const lang = engine.guessLanguage(text);
  let isOver = false; // advice has started, so a stray word is no ingredient any more
  const parts = sentences(text).map((found, i) => {
    let findings = engine.judgeText(found.text, lang, { photo: true });
    // "Oats, gluten free, cheese, salt": a word of advice in the middle does not end the list.
    const known = findings.filter(isKnown).length;
    const isSameSentence = i > 0 && !/[.。!?]\s*$/.test(text.slice(0, found.from));
    const goesOn = found.aside && !NUTRITION.test(found.text) && ((known > 2 && known * 2 >= findings.length) || (isSameSentence && findings.some((one) => RISKY.has(one.status) && !one.isGuess)));
    const part = { ...found, aside: found.aside && !goesOn };
    // Advice is only searched for pork and alcohol. Allergy notes are the checker's own work.
    if (part.aside) findings = [engine.judgeWarning(part.text, lang)].filter(Boolean);
    const risky = findings.some((found) => RISKY.has(found.status) && (i === 0 || !found.isGuess));
    isOver ||= part.aside;
    const short = !isOver && findings.length < 3 && findings.every((found) => normalize(found.original).split(' ').length < 4 && !/[\d@/&]/.test(found.original));
    return { ...part, findings, keep: findings.length > 0 && (risky || (!part.aside && (i === 0 || findings.filter(isKnown).length * 2 >= findings.length || short))) };
  });
  const used = parts.filter((part) => part.keep);
  const listed = used.filter((part) => !part.aside);
  return { lang, parts, used, findings: used.flatMap((part) => part.findings), end: listed.at(-1)?.to ?? 0, printed: listed.map((part) => part.text.trim()).join(' ').replace(/[\s,]*…[\s,…]*/g, ', … ').replace(/^, /, '') };
}

// --- Is it all there? ----------------------------------------------------------------------------

/**
 * True when the photo cuts the list off at the side. Print may stand close to
 * the edge of a cropped photo, but then whole words stand there.
 */
function isCutOff(text, rows, { width, height }, engine, lang) {
  const wordAt = (at) => `${/[\p{L}\p{M}]*$/u.exec(text.slice(0, at))[0]}${/^[\p{L}\p{M}]*/u.exec(text.slice(at))[0]}`;
  const edges = rows.flatMap((row) => [[row.lines[0], -1, /^[^\p{L}]*/u.exec(row.text)[0].length], [row.lines.at(-1), 1, row.text.trimEnd().length]].filter(([line, side]) => {
    const x = line.cx + (side * line.ux * line.w) / 2; const y = line.cy + (side * line.uy * line.w) / 2;
    return Math.min(x, width - x, y, height - y) < line.h * 0.12;
  }).map(([, , at]) => wordAt(row.from + at)));
  const half = edges.filter((word) => !engine.isWord(word, lang)).length;
  return edges.length < 3 ? half > 0 : half * 4 > edges.length;
}

/** True when the photo shows something under a row, even if that is only empty space. */
function hasRoomUnder(row, { width, height }) {
  return row.lines.every(({ cx, cy, ux, uy, h }) => { const x = cx - uy * h * 1.4; const y = cy + ux * h * 1.4; return x > 0 && y > 0 && x < width && y < height; });
}

/** True when the text stops in the middle of something. */
const stopsShort = (text) => /(?:[,;:\-–(（]|\b(?:and|or|und|oder|et|ou|y|o|e|en|of|ve|dan|with|mit|avec|con))\s*$/iu.test(text) || (/[([（][^)\]）]*$/.test(text) && !/[.。]\s*$/.test(text) && text.length - Math.max(text.lastIndexOf('('), text.lastIndexOf('（')) < 60);

// --- The whole label ---------------------------------------------------------------------------------

/** The alcohol printed on a pack, such as "11,5% vol" or "Alc. 4.7%", or null. */
function strengthIn(text) {
  const found = [...text.matchAll(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*(?:vol\b|alc\b|abv\b|alk\b)|(?:\balc(?:ohol)?|\balk(?:ohol)?|\babv)\.?\s*[:.]?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%/giu)].map((match) => Number((match[1] ?? match[2]).replace(',', '.')));
  return found.length ? Math.max(...found) : null;
}

/** A halal mark that is written in letters, such as 清真 on Chinese packs, or "". */
function halalMark(text) {
  if (/非\s*清真|(?:non|not|tidak|bukan|ไม่)[\s-]*halal/i.test(text)) return '';
  const mark = /清真|حلال|할랄|ハラール|ハラル|ฮาลาล|(?:^|[^\p{L}])(halal)(?!\p{L})/iu.exec(text);
  return mark?.[1] ?? mark?.[0] ?? '';
}

const UNCLEAR = { original: '', english: 'Part of the list', status: 'doubtful', group: 'unclear', why: 'It is hard to read in this photo.', by: null };

/** Reads one part of a photo from a heading to where the list stops. */
function readSegment(photo, part, from, to, below, engine, hasStart) {
  let rows = part.rows.filter((row) => row.to > from && row.from < to);
  let text = part.text.slice(from, to);
  const shift = (row, offset) => ({ ...row, from: row.from + offset, to: row.to + offset });
  rows = rows.map((row) => shift(row, -from));
  // The heading stands alone, or the list goes on in a new paragraph.
  for (let next = below(part); next && to === part.text.length && !findHeadings(next.text).length; next = below(next)) {
    const goesOn = !/[\p{L}\p{N}]/u.test(text) || (!/[.。]\s*$/.test(text) && engine.judgeText(next.text, engine.guessLanguage(next.text), { photo: true }).filter(isKnown).length * 2 > next.text.split(/[,;，、]/).length);
    if (!goesOn) break;
    rows = [...rows, ...next.rows.map((row) => shift(row, text.length + 1))];
    text = `${text} ${next.text}`;
  }
  // Print is missing where the rows of a list stand far apart.
  const all = [part.rows.findLast((row) => row.from < from), ...rows].filter((row, i, list) => row && list.findIndex((other) => other && other.lines[0] === row.lines[0]) === i);
  const hasGap = all.some((row, i) => i > 0 && between(all[i - 1], row) > Math.max(row.h, all[i - 1].h) * 1.9);
  const unclear = rows.filter((row) => row.score < UNREADABLE);
  let clean = text;
  for (const row of unclear) clean = clean.slice(0, Math.max(0, row.from)) + ',…,'.padEnd(Math.min(row.to, clean.length) - Math.max(0, row.from), ' ') + clean.slice(row.to);
  const list = judgeList(clean, engine);
  const inside = rows.filter((row) => row.from < list.end);
  const last = inside.at(-1);
  const isEnd = list.end < text.length ? !stopsShort(clean.slice(0, list.end).trim()) || list.parts.length > list.used.length : last !== undefined && !stopsShort(clean.trim()) && (to < part.text.length || /[.。]\s*$/.test(text) || hasRoomUnder(last, photo));
  return {
    ...list, hasStart, isEnd, isCut: hasGap || isCutOff(clean, inside, photo, engine, list.lang),
    findings: inside.some((row) => row.isUnread || row.score < UNREADABLE) ? [...list.findings, UNCLEAR] : list.findings,
  };
}

/** The part right under another one, if it is close. */
const partBelow = (parts) => (part) => parts.filter((other) => other !== part && other.top > part.bottom - part.h && other.top - part.bottom < part.h * 3 && Math.min(other.right, part.right) - Math.max(other.left, part.left) > 0.3 * Math.min(other.right - other.left, part.right - part.left)).sort((a, b) => a.top - b.top)[0];

/** Without a heading: the part that reads most like a list. */
function bestGuess(photo, parts, engine) {
  const lists = parts.map((part) => readSegment(photo, part, 0, part.text.length, () => undefined, engine, false)).filter(({ findings }) => findings.filter(isKnown).length > 2 && findings.filter(isKnown).length * 2 >= findings.length);
  return lists.sort((a, b) => b.findings.filter(isKnown).length - a.findings.filter(isKnown).length)[0];
}

/**
 * Finds and judges the ingredient list in one or more photos of a pack.
 * `photos` holds { lines, width, height }. The answer has the same meaning as
 * the one from the AI: found, complete and findings.
 */
export function readLabel(photos, engine) {
  const pages = photos.map((photo) => ({ photo, parts: arrange(photo.lines) }));
  const everything = pages.flatMap(({ parts }) => parts.map((part) => part.text)).join(' ; ');
  const [strength, halal] = [strengthIn(everything), halalMark(everything)];
  const lists = pages.flatMap(({ photo, parts }) => {
    const found = parts.flatMap((part) => findHeadings(part.text).map((heading, i, all) => readSegment(photo, part, heading.end, all[i + 1]?.start ?? part.text.length, partBelow(parts), engine, true)));
    const good = found.filter((list) => list.findings.length);
    const guess = good.length ? undefined : bestGuess(photo, parts, engine);
    return guess ? [guess] : good;
  });
  if (!lists.length) {
    const rows = pages.flatMap(({ parts }) => parts.flatMap((part) => part.rows));
    const poor = rows.filter((row) => row.score < 0.8).length;
    const hasHeading = pages.some(({ parts }) => parts.some((part) => findHeadings(part.text).length));
    return { found: hasHeading || poor * 2 > rows.length ? 'unreadable' : 'no_ingredients', complete: false, findings: [], printed: '', language: '', strength, halal };
  }

  // Lists in one language are different products or photos and all count. The
  // same list in another language only counts for what is dangerous in it.
  const languages = [...new Set(lists.map((list) => list.lang))].map((lang) => lists.filter((list) => list.lang === lang));
  const size = (group) => group.reduce((sum, list) => sum + list.findings.length, 0);
  const doubts = (group) => group.reduce((sum, list) => sum + list.findings.filter((found) => !isKnown(found) || found.group === 'unclear').length + (list.isCut ? 1 : 0), 0);
  const most = Math.max(...languages.map(size));
  const [main] = languages.filter((group) => size(group) >= most * 0.75).sort((a, b) => doubts(a) - doubts(b) || size(b) - size(a));
  const findings = main.flatMap((list) => list.findings);
  const groups = new Set(findings.map((found) => found.group));
  for (const found of lists.filter((list) => !main.includes(list)).flatMap((list) => list.findings)) if (RISKY.has(found.status) && found.group !== 'unclear' && !groups.has(found.group)) findings.push(found);

  const later = main.some((list) => !list.hasStart && list.isEnd); // a second photo with the rest
  const complete = main.some((list) => list.hasStart) && main.every((list) => !list.isCut && (list.isEnd || (list.hasStart && later)));
  return { found: 'ingredients', complete, findings, printed: main.map((list) => list.printed).join('\n'), language: main[0].lang, strength, halal };
}
