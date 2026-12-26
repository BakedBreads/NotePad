// The three ways to check something: a barcode, photos of a label, or typed
// text. Each one runs the fixed list first and asks the AIs only about what
// is left over.
import { AppError } from './errors.js';
import { withIdentity } from './identity.js';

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
    return { findings, notices: [{ kind: 'no-code', message: 'Some ingredients are not on the list. Add your free AI codes and the app can check those too.', action: { label: 'Add AI codes', screen: 'settings' } }] };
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

export async function checkBarcode(code, ctx) {
  ctx.onStep?.('lookup');
  const product = await ctx.products.lookup(code);
  const about = { code, name: product.name, brand: product.brand, image: product.image, edited: product.edited, printed: product.text, seen: { halal: product.labels.halal ? 'database' : '', vegan: product.labels.vegan } };
  if (!product.found) return result('barcode', { ...about, status: 'not_found' });
  ctx.onStep?.('list');
  const findings = readProduct(product, ctx.engine);
  if (!findings.length) return result('barcode', { ...about, status: 'no_ingredients' });
  return result('barcode', { ...about, ...await settle(findings, ctx), complete: true });
}

export async function checkPhotos(photos, ctx) {
  const { engine, ai, settings } = ctx;
  if (!settings.googleCode) {
    throw new AppError('no-code', 'To read photos, the app needs your free Google code. It takes about two minutes to get one.', { label: 'Add my Google code', screen: 'settings' });
  }
  ctx.onStep?.('read');
  const label = await ai.readLabel(photos, { key: settings.googleCode });
  const about = { name: label.product, seen: { halal: label.halalLogo, vegan: label.veganLogo } };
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
  const findings = ctx.engine.judgeText(text);
  const name = text.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!findings.length) return result('text', { name, status: 'no_ingredients' });
  return result('text', { name, ...await settle(findings, ctx), complete: true });
}
