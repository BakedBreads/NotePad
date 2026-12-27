// Screens with one thing to do: no answer, a problem, typing, history.
import { ALPHABETS } from '../alphabets.js';
import { button, h, icon, mark, onJelly } from '../dom.js';
import { day, say, t } from '../i18n.js';
import { isChinese } from '../snacks.js';
import { createBao } from '../world/bao.js';
import { judge, page, wayBack } from './parts.js';

function message({ title, text, code, mood = 'ask', onClose, inside, actions }) {
  const heading = h('h1', { class: 'huge', tabindex: '-1' }, title);
  return {
    focus: heading, level: 'page',
    node: h('section', { class: 'screen page' }, wayBack(onClose), h('div', { class: 'content back' }, createBao({ size: 132, mood }).node, code && h('p', { class: 'digits' }, code), heading, h('p', {}, text), inside), h('div', { class: 'content' }, actions)),
  };
}

/** Asks which letters are on the pack, when the phone cannot tell. */
const letterChoice = (onLetters) => h('div', { class: 'letters', role: 'group', 'aria-label': t('miss.letters.text') }, Object.entries(ALPHABETS).filter(([name]) => name !== 'latin').map(([name, { label }]) => button(label, () => onLetters(name))));

export function missingScreen(entry, { onPhoto, onType, onLetters, onClose }) {
  const kind = entry.kind === 'text' ? 'typed' : entry.kind === 'barcode' ? (entry.status === 'no_ingredients' ? 'list' : isChinese(entry.code) ? 'cn' : 'code') : entry.askLetters ? 'letters' : entry.status === 'unreadable' ? 'blur' : 'photo';
  const chinese = entry.kind === 'barcode' && isChinese(entry.code);
  return message({
    title: kind === 'list' && entry.name ? entry.name : t(`miss.${kind}`), text: t(chinese ? 'miss.cn.text' : `miss.${kind}.text`), code: entry.code, mood: 'think', onClose,
    inside: entry.askLetters && letterChoice(onLetters),
    actions: [button(t(entry.kind === 'photo' ? 'photoAgain' : chinese ? 'photoCn' : 'photoLong'), onPhoto, { icon: 'camera', kind: 'main', wide: true }), button(t('typeLong'), onType, { icon: 'keyboard', wide: true })],
  });
}

const PROBLEMS = { offline: 'bad.offline', busy: 'bad.busy', unclear: 'bad.busy', limit: 'bad.limit', 'bad-key': 'bad.key', region: 'bad.key', privacy: 'bad.key', money: 'bad.key', verify: 'bad.key', photo: 'bad.photo', reader: 'bad.reader' };

export function problemScreen(error, { onAgain, onType, onClose, onAction }) {
  const { action } = error;
  return message({
    title: t(PROBLEMS[error.kind] ?? 'bad.other'), text: say(error.message), mood: 'haram', onClose,
    actions: [
      action?.href && button(t(action.label), undefined, { href: action.href, icon: 'external', kind: 'main', wide: true }),
      ['bad-key', 'region', 'money'].includes(error.kind) && button(t('set.ai'), () => onAction({ screen: 'ai' }), { icon: 'plug', wide: true }),
      button(t('retry'), onAgain, { icon: 'again', kind: action ? 'plain' : 'main', wide: true }), button(t('typeLong'), onType, { icon: 'keyboard', wide: true })],
  });
}

export function typeScreen({ onCheck, onClose, text = '' }) {
  const box = h('textarea', { id: 'typed', class: 'field', rows: '5', placeholder: t('type.example'), autocapitalize: 'sentences', spellcheck: 'false', dir: 'auto' }, text);
  const send = () => (box.value.trim() ? onCheck(box.value) : box.focus());
  const made = page(t(text ? 'type.fix' : 'type.title'), onClose, h('label', { for: 'typed' }, t(text ? 'type.fixLabel' : 'type.label')), box, button(t('check'), send, { kind: 'main', wide: true }));
  return { ...made, focus: box };
}

export function historyScreen(list, { settings, onOpen, onClear, onClose }) {
  return page(t('history'), onClose,
    list.length ? h('ul', { class: 'past' }, list.map((entry) => {
      const { verdict } = judge(entry, settings);
      return h('li', {}, onJelly(h('button', { type: 'button', class: 'past-item', onclick: () => onOpen(entry) }, mark({ halal: 'ok' }[verdict] ?? verdict), h('span', { class: 'past-name', dir: 'auto' }, entry.name || t('yours')), h('span', { class: 'past-about' }, `${t(verdict)} · ${day(entry.at)}`), icon('next')), 'plain', { r: 24 }));
    })) : h('div', { class: 'tell' }, createBao({ steam: false, mood: 'talk' }).node, h('div', {}, t('history.none'))),
    list.length > 0 && button(t('history.clear'), onClear, { icon: 'trash' }));
}
