// The three ways to check something: a barcode, photos of a label, or typed
// text. Each one runs the fixed list first and asks the AIs only about what
// is left over. Photos are read on the phone, or by Gemini if there is a code.
import { withIdentity } from './identity.js';
import { readLabel } from './label.js';

const HARMLESS = new Set(['halal', 'not_an_ingredient']);
const NAMED = { halal: 'halal', haram: 'haram', doubtful: 'doubtful', not_an_ingredient: 'not an ingredient' };

const notice = (error) => ({ kind: error.kind ?? 'error', message: error.message, action: error.action });

/** Two opinions become one answer. Fine only when both say so. */
function combine(found, first, second) {
  const opinions = [first, second].filter(Boolean);
  if (!opinions.length) return found;
  const english = found.english || first?.english || second?.english || '';
  const answer = (status, why) => ({ ...found, english, status, why, by: 'ai', opinions });
  if (opinions.length === 1) return answer('doubtful', `Only ${opinions[0].model} could check this one. It says ${NAMED[opinions[0].opinion]}.`);
  if (first.opinion === 'not_an_ingredient' && second.opinion === 'not_an_ingredient') return null;
  if (HARMLESS.has(first.opinion) && HARMLESS.has(second.opinion)) return answer('ok', first.opinion === 'halal' ? first.why : second.why);
  if (first.opinion === second.opinion) return answer(first.opinion, first.why);
  return answer('doubtful', `The two AIs disagree. ${first.model} says ${NAMED[first.opinion]}, ${second.model} says ${NAMED[second.opinion]}.`);
}

/** Asks both AIs about everything the list left unknown. `read` holds opinions Gemini already gave with a photo. */
async function settle(findings, { ai, settings, onStep }, read) {
  const unknown = findings.filter((found) => found.status === 'unknown');
  if (!unknown.length) return { findings, notices: [] };
  if (!settings.googleCode && !settings.routerCode) {
    return { findings, notices: [{ kind: 'no-code', message: 'An ingredient here is not on the app\u2019s list, so it stays yellow. Look it up, or let two extra AIs judge it.', action: { label: 'About the extra AIs', screen: 'settings' } }] };
  }
  onStep?.('second', unknown.length);
  const items = unknown.map(({ original, english }) => ({ original, english }));
  const none = Promise.resolve(null);
  const [first, second] = await Promise.allSettled([
    read ? Promise.resolve({ model: 'Gemini', opinions: unknown.map((found) => read.get(found)) }) : settings.googleCode ? ai.askGemini(items, { key: settings.googleCode }) : none,
    settings.routerCode ? ai.askGlm(items, { key: settings.routerCode }) : none,
  ]);
  const given = (answer, i) => (answer.status === 'fulfilled' && answer.value ? { ...answer.value.opinions[i], model: answer.value.model } : undefined);
  const settled = new Map(unknown.map((found, i) => [found, combine(found, given(first, i), given(second, i))]));

  const notices = [first, second].filter((answer) => answer.status === 'rejected').map((answer) => notice(answer.reason));
  if (!settings.routerCode || !settings.googleCode) {
    notices.push({ kind: 'no-code', message: 'Only one AI is set up. An ingredient that is not on the list needs both to agree before it can be halal.', action: { label: 'Add the other code', screen: 'settings' } });
  }
  return {
    findings: findings.map((found) => (settled.has(found) ? settled.get(found) : found)).filter(Boolean),
    notices: notices.filter((item, i) => notices.findIndex((other) => other.message === item.message) === i),
  };
}

const RISKY = new Set(['haram', 'doubtful']);
const HARMLESS_ON_LIST = new Set(['ok', 'note']);

/** When a record has an English version, both are read, in case one left something out. */
function readList({ lang, text, english }, engine) {
  if (!english || !text || english === text) return engine.judgeText(english || text, english ? 'en' : lang);
  const inEnglish = engine.judgeText(english, 'en');
  const inOriginal = engine.judgeText(text, lang);
  // An English version with clearly fewer ingredients is not a full translation.
  const [main, other] = inEnglish.length >= inOriginal.length * 0.75 ? [inEnglish, inOriginal] : [inOriginal, inEnglish];
  const groups = new Set(main.map((found) => found.group));
  return [...main, ...other.filter((found) => RISKY.has(found.status) && !groups.has(found.group))];
}

/** Judges a database record: its ingredients and what the product itself is. */
export const readProduct = (product, engine) => withIdentity(product, readList(product, engine), engine);

const result = (kind, extra) => ({ kind, status: 'done', name: '', findings: [], complete: false, seen: { halal: '', vegan: false }, notices: [], ...extra });

/**
 * Where an answer for a barcode comes from, in this order:
 *   mine      a pack this phone has photographed before
 *   list      the Chinese products that come with the app, typed in by people
 *   database  Open Food Facts, over the internet
 *   machine   a photo of the pack in that database, read by a computer. It has
 *             to be compared with the pack, so it is never complete.
 */
export async function checkBarcode(code, ctx) {
  const { engine, snacks, products } = ctx;
  const answer = async (product, from, findings, complete) => {
    const about = { code, from, name: product.name, brand: product.brand ?? '', image: product.image ?? '', edited: product.edited ?? null, printed: product.text, seen: { halal: product.labels?.halal ? 'database' : '', vegan: product.labels?.vegan ?? false } };
    if (!findings.length) return result('barcode', { ...about, status: product.found ? 'no_ingredients' : 'not_found' });
    ctx.onStep?.('list');
    return result('barcode', { ...about, ...await settle(findings, ctx), complete });
  };
  const readByMachine = (product) => withIdentity(product, engine.judgeText(product.text, product.lang, { photo: true }), engine);

  ctx.onStep?.('lookup');
  const mine = snacks?.mine(code);
  if (mine) return answer({ found: true, ...mine }, 'mine', mine.typed ? engine.judgeText(mine.text, mine.lang) : readByMachine(mine), mine.complete);

  const listed = await snacks?.find(code);
  if (listed && !listed.machine) return answer(listed, 'list', readProduct(listed, engine), true);

  let product;
  try {
    product = await products.lookup(code);
  } catch (error) {
    if (!listed) throw error;
  }
  const findings = product?.found ? readProduct(product, engine) : [];
  if (findings.length) return answer(product, 'database', findings, true);
  if (listed) return answer({ ...listed, name: listed.name || product?.name || '', image: product?.image }, 'machine', readByMachine(listed), false);
  if (product.photo) {
    const label = await readPicture(product.photo, ctx).catch(() => undefined);
    if (label?.findings.length) return answer({ ...product, text: label.printed }, 'machine', withIdentity({ ...product, lang: label.language }, label.findings, engine), false);
  }
  return answer(product, 'database', [], false);
}

/** Reads the photo of an ingredient list that somebody put into the database. */
async function readPicture(url, ctx) {
  const photo = await ctx.products.picture(url);
  ctx.onStep?.('read');
  const page = await ctx.reader.read(photo, { onStep: ({ step, part, done, total }) => ctx.onStep?.(step, part ?? done, total) });
  const label = readLabel([page], ctx.engine);
  return label.found === 'ingredients' ? label : undefined;
}

/** Photos are read by the phone itself. With a Google code Gemini goes first, and the phone is there when that fails. */
export async function checkPhotos(photos, ctx) {
  if (!ctx.settings.googleCode || ctx.alphabet) return readOnPhone(photos, ctx);
  let problem;
  try {
    return await readByGemini(photos, ctx);
  } catch (error) {
    if (!error.kind) throw error;
    problem = error;
  }
  const result = await readOnPhone(photos, ctx).catch(() => undefined);
  if (result?.status !== 'done') throw problem;
  return { ...result, notices: [notice(problem), ...result.notices] };
}

/** The first few ingredients, as a name for something that has none. */
function shorten(text) {
  const line = text.trim().replace(/\s+/g, ' ');
  return line.length > 60 ? `${line.slice(0, 57).replace(/[,;、，]?[^,;、，\s]*$/, '').replace(/[\s(,;]+$/, '')} …` : line;
}

async function readOnPhone(photos, ctx) {
  const pages = [];
  ctx.onStep?.('read');
  const onStep = ({ step, part, done, total }) => ctx.onStep?.(step, part ?? done, total);
  for (const photo of photos) pages.push(await ctx.reader.read(photo, { alphabet: ctx.alphabet ?? pages[0]?.alphabet, onStep }));
  ctx.onStep?.('list');
  const label = readLabel(pages, ctx.engine);
  const about = { reader: 'phone', name: shorten(label.printed), printed: label.printed, seen: { halal: label.halal, vegan: false } };
  // Drinks have to show their strength, even when they show no ingredients.
  const product = { lang: label.language, kinds: label.strength > 1.2 ? ['drink'] : [], strength: label.strength };
  const findings = withIdentity(product, label.findings, ctx.engine);
  if (!findings.length) return result('photo', { ...about, status: label.found, askLetters: !ctx.alphabet && pages.some((page) => page.lines.length > 0 && page.fits < 0.93) });
  const complete = label.complete || label.found !== 'ingredients';
  // The barcode scanned just before belongs to this pack. Next time it is known.
  if (ctx.code && label.printed) ctx.snacks?.learn(ctx.code, { name: ctx.name || about.name, lang: label.language, text: label.printed, complete, labels: { halal: false, vegan: false } });
  return result('photo', { ...about, code: ctx.code, name: ctx.name || about.name, ...await settle(findings, ctx), complete });
}

async function readByGemini(photos, ctx) {
  const { engine, ai, settings } = ctx;
  ctx.onStep?.('read');
  const label = await ai.readLabel(photos, { key: settings.googleCode });
  const about = { reader: 'gemini', name: label.product, seen: { halal: label.halalLogo, vegan: label.veganLogo } };
  const product = { name: label.product, lang: label.language, kinds: label.drink ? ['drink'] : [], strength: label.strength };
  if (label.found !== 'ingredients' || !label.items.length) {
    const findings = withIdentity(product, [], engine);
    if (findings.length) return result('photo', { ...about, findings, complete: true });
    return result('photo', { ...about, status: label.found === 'unreadable' ? 'unreadable' : 'no_ingredients' });
  }

  ctx.onStep?.('list', label.items.length);
  const read = new Map();
  const findings = label.items.map((item) => {
    const found = engine.judge({ original: item.original, english: item.english, lang: label.language });
    read.set(found, item);
    // The list decides, but an AI may make it more careful. It never makes it less careful.
    if (item.opinion !== 'haram' || !HARMLESS_ON_LIST.has(found.status)) return found;
    return { ...found, status: 'doubtful', by: 'ai', group: undefined, why: `The list has this as fine, but Gemini says it is haram: ${item.why}` };
  });
  for (const warning of label.warnings) {
    const found = engine.judgeWarning(warning.english) ?? engine.judgeWarning(warning.original, label.language);
    if (found) findings.push({ ...found, original: warning.original || warning.english });
  }
  return result('photo', { ...about, ...await settle(withIdentity(product, findings, engine), ctx, read), complete: label.complete });
}

export async function checkText(text, ctx) {
  ctx.onStep?.('list');
  const lang = ctx.engine.guessLanguage(text);
  const findings = ctx.engine.judgeText(text, lang);
  const name = ctx.name || shorten(text);
  if (!findings.length) return result('text', { name, status: 'no_ingredients' });
  if (ctx.code) ctx.snacks?.learn(ctx.code, { name, lang, text, complete: true, typed: true, labels: { halal: false, vegan: false } });
  return result('text', { name, code: ctx.code, ...await settle(findings, ctx), complete: true });
}
