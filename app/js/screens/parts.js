// What several screens share.
import { button, h, icon, mark, onJelly, roundButton } from '../dom.js';
import { language, nameIn, say, t } from '../i18n.js';
import { verdict } from '../engine.js';

export const VERDICTS = { halal: 'halal', doubtful: 'doubtful', haram: 'haram' };

/** The top of a screen: something on the left, and the way back. */
export const top = (left, onClose, ...more) => h('header', { class: 'top' }, h('div', { class: 'name' }, left), h('div', { class: 'set' }, more, onClose && roundButton(t('close'), 'close', onClose)));

/** The way back of a page. It stays in reach while the page scrolls. */
export const wayBack = (onClose) => h('div', { class: 'way-back' }, roundButton(t('close'), 'close', onClose));

/** A screen to read, with a big melting title. */
export function page(title, onClose, ...content) {
  const heading = h('h1', { class: 'huge', tabindex: '-1' }, title);
  return { node: h('section', { class: 'screen page' }, wayBack(onClose), h('div', { class: 'content' }, heading, content)), focus: heading, level: 'page' };
}

/** One line of a list to choose from: a picture or the name of an icon, a title, some words, and where it leads. */
export const line = (picture, title, text, act, href) => onJelly(h(href ? 'a' : 'button', href ? { class: 'menu', href } : { type: 'button', class: 'menu', onclick: act }, typeof picture === 'string' ? icon(picture) : picture, h('span', {}, title, text && h('small', {}, text)), icon('next')), 'plain', { r: 24 });

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The letters of the languages that do not use A to Z.
const LETTERS = { zh: /\p{Script=Han}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, ko: /\p{Script=Hangul}/u, th: /\p{Script=Thai}/u, ru: /\p{Script=Cyrillic}/u, ar: /\p{Script=Arabic}/u, ur: /\p{Script=Arabic}/u, fa: /\p{Script=Arabic}/u, hi: /\p{Script=Devanagari}/u, bn: /\p{Script=Bengali}/u };
const short = (lang = '') => lang.toLowerCase().split('-')[0];
/** True for the words of a pack in the language the app speaks now. Only a number such as 621 still needs explaining. */
const isOwn = (original, lang) => short(lang) === short(language()) && Boolean(LETTERS[short(lang)]?.test(original)) && !/\d{3}/.test(original);

/** What to call an ingredient, and the words on the pack when they say something else. `lang` is the language of the pack. */
export function namesOf({ english = '', original = '' }, lang) {
  const name = english ? nameIn(english) : nameIn(original);
  if (!original) return [capital(name), ''];
  if (isOwn(original, lang)) return [capital(original), ''];
  // "Potatoes" next to "potato", or "食用明胶" next to "明胶", would only repeat itself.
  const stem = name.toLowerCase().replace(/(oes|es|s|o|y)$/, '');
  return !english || original.toLowerCase().includes(stem) ? [capital(original), ''] : [capital(name), original];
}

/** One ingredient with its mark and the reason for it. `lang` is the language of the pack, if its words were not read from a photo. */
export function row(found, lang) {
  const [name, printed] = namesOf(found, lang);
  // Fine ingredients only give a reason when it is not obvious.
  const why = found.status === 'ok' ? (found.settled || found.opinions ? say(found.why) : '') : say(found.why) || t('notListed');
  const by = (found.opinions?.length ?? 0) > 1 ? ` ${t('checkedBy', { x: found.opinions.map(({ model }) => model).join(language().startsWith('zh') ? '、' : ', ') })}` : '';
  return h('li', { class: 'row' }, mark(found.status), h('div', {},
    h('p', { class: 'row-name', dir: 'auto' }, name),
    printed && h('p', { class: 'row-original', dir: 'auto' }, printed),
    why && h('p', { class: 'row-why' }, why + by)));
}

/** The verdict as it stands now, with the logos the person confirmed. */
export const judge = (entry, settings) => verdict(entry.findings, { strict: settings.strict, complete: entry.complete, halalLogo: Boolean(entry.halalLogo), veganLogo: Boolean(entry.veganLogo) });

/** The sentence under a verdict, in the chosen language. */
export function headline({ reason }, entry) {
  const { key, found, notes } = reason;
  if (!key) return say(found.why);
  if (key === 'head.part' && entry.from === 'machine') return t('head.compare');
  return t(key, { x: found ? namesOf({ english: found.english, original: found.english ? '' : found.original })[0] : '', why: say(found?.why ?? ''), n: notes });
}

/** Messages under an answer, each with something to do about it. */
export const notices = (list, onAction) => list.map(({ kind, message, action }) => h('div', { class: 'notice' }, h('p', {}, kind === 'no-ai' ? t('unknown.help') : say(message)),
  action && (action.href ? button(t(action.label), undefined, { href: action.href, icon: 'external' }) : button(t('ai.title'), () => onAction(action), { icon: 'plug', kind: 'tea' }))));
