// Settings, plugging in an AI, installing, and what the app is made of.
import { button, h, icon, onJelly, outside } from '../dom.js';
import { LANGUAGES, language, number, placeName, say, t } from '../i18n.js';
import { ORDER, PROVIDERS } from '../providers.js';
import { createBao } from '../world/bao.js';
import { page } from './parts.js';

const box = (...inside) => onJelly(h('section', { class: 'box' }, inside), 'plain', { r: 28, soft: 0.8 });
const line = (name, title, text, act, href) => onJelly(h(href ? 'a' : 'button', href ? { class: 'menu', href } : { type: 'button', class: 'menu', onclick: act }, icon(name), h('span', {}, title, text && h('small', {}, text)), icon('next')), 'plain', { r: 24 });
const plugged = (keys) => ORDER.filter((id) => keys[id]).map((id) => PROVIDERS[id].name).join(', ');

export function settingsScreen(settings, { place, installed, mail, onPlace, onAi, onInstall, onStrict, onCalm, onShare, onAbout, onClose }) {
  const choice = (label, value, text) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'strict', checked: settings.strict === value, onchange: () => onStrict(value) }), h('span', {}, h('strong', {}, label), h('span', {}, text)));
  return page(t('settings'), onClose,
    line('pin', t('language'), `${placeName(place)}, ${LANGUAGES[language()].name}`, onPlace),
    line('plug', t('set.ai'), plugged(settings.keys) || t('chat.plugButton'), onAi),
    !installed && line('download', t('install'), t('in.text'), onInstall),
    h('h2', {}, t('set.careful')),
    box(h('fieldset', {}, h('legend', { class: 'hidden' }, t('set.careful')), choice(t('set.normal'), false, t('set.normalText')), choice(t('set.strict'), true, t('set.strictText')))),
    box(h('label', { class: 'choice' }, h('input', { type: 'checkbox', checked: !settings.calm, onchange: (event) => onCalm(!event.target.checked) }), h('span', {}, h('strong', {}, t('set.motion')), h('span', {}, t('set.motionText'))))),
    h('h2', {}, t('set.help')),
    mail && line('mail', t('set.mail'), t('set.helpText'), undefined, mail),
    line('share', t('set.shareApp'), '', onShare),
    line('info', t('set.about'), '', onAbout));
}

export function aiScreen({ keys, inChina, back = false, onConnect, onTry, onRemove, onClose }) {
  const said = h('p', { class: 'said', role: 'status' });
  const field = h('input', { type: 'password', class: 'field', id: 'key', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'sk-or-…', 'aria-label': t('ai.field') });
  const bao = createBao({ size: 120, mood: plugged(keys) ? 'halal' : 'ask' });
  const now = h('div', {});
  const show = (have) => now.replaceChildren(...ORDER.filter((id) => have[id]).map((id) => box(h('h3', {}, t('ai.now', { x: PROVIDERS[id].name })), button(t('ai.remove'), () => show(onRemove(id)), { icon: 'unplug', kind: 'foam' }))));
  show(keys);

  async function save(value) {
    if (!value.trim()) { field.focus(); return; }
    field.value = value.trim();
    said.textContent = t('ai.testing');
    bao.setMood('think');
    try {
      show(await onTry(value));
      said.textContent = t('ai.works');
      field.value = '';
      bao.setMood('halal');
      bao.land(1.2);
    } catch (error) {
      said.replaceChildren(error.kind === 'unknown-key' ? t('ai.unknown') : error.kind === 'bad-key' ? t('ai.wrong') : say(error.message), ...(error.action?.href ? [' ', outside(t(error.action.label), error.action.href)] : []));
      bao.setMood('haram');
    }
  }
  const paste = async () => {
    try { await save(await navigator.clipboard.readText()); } catch { field.focus(); }
  };
  const tags = ({ price, china, phone }) => [t(`ai.${price}`), phone && t('ai.phone'), !china && t('ai.noChina')].filter(Boolean).map((text) => h('span', { class: 'tag' }, text));
  const others = ORDER.filter((id) => !(inChina && !PROVIDERS[id].china));
  const made = page(t('ai.title'), onClose, bao.node, h('p', {}, t('ai.text')), now,
    box(h('h3', {}, t('ai.one')), h('p', {}, t('ai.oneText')), button(t('ai.connect'), onConnect, { icon: 'plug', kind: 'tea', wide: true })),
    box(h('h3', {}, t('ai.hand')),
      h('ol', { class: 'steps' }, h('li', {}, h('span', {}, t('ai.step1'))), h('li', {}, h('span', {}, t('ai.step2'))), h('li', {}, h('span', {}, t('ai.step3')))),
      h('ul', { style: { display: 'grid', gap: '10px', width: '100%' } }, others.map((id) => h('li', {}, button(PROVIDERS[id].name, undefined, { href: PROVIDERS[id].keys, icon: 'external', kind: 'foam' }), tags(PROVIDERS[id])))),
      back && h('p', {}, h('strong', {}, t('ai.back'))),
      button(t('ai.paste'), paste, { icon: 'paste', kind: 'main', wide: true }), field, button(t('ai.save'), () => save(field.value), { icon: 'check', kind: 'foam', wide: true }), said),
    h('p', { class: 'quietly' }, t('ai.privacy')));
  return { ...made, save };
}

export function installScreen({ apple, canPrompt, onInstall, onClose }) {
  const steps = apple ? [[t('in.i1')], [icon('share'), ' ', t('in.i2')], [icon('addSquare'), ' ', t('in.i3')]] : [[t('in.a1')], [t('in.a2')], [t('in.a3')]];
  return page(t('install'), onClose, h('p', {}, t('in.text')),
    canPrompt ? button(t('in.button'), onInstall, { icon: 'download', kind: 'main', wide: true }) : box(h('ol', { class: 'steps' }, steps.map((step) => h('li', {}, h('span', {}, step))))));
}

export function aboutScreen({ count, version, mail, onClose }) {
  const links = [['MUIS, Singapore: halal additive list', 'https://www.muis.gov.sg/halal/Religious-Guidelines/Food-Additives-Listing'], ['Open Food Facts (Open Database Licence)', 'https://world.openfoodfacts.org'], ['JAKIM, Malaysia: recognised halal bodies', 'https://www.halal.gov.my'], ['PaddleOCR (Apache Licence)', 'https://github.com/PaddlePaddle/PaddleOCR'], ['Circle Flags (MIT)', 'https://github.com/HatScripts/circle-flags'], ['OpenCC (Apache Licence)', 'https://github.com/BYVoid/OpenCC']];
  return page(t('set.about'), onClose, createBao({ size: 112, mood: 'talk' }).node,
    h('p', {}, t('about.how', { n: number(count) })), h('p', {}, t('smallprint')), h('p', {}, t('about.private')), h('p', {}, t('about.ai')),
    h('h2', {}, t('about.sources')), h('ul', { style: { display: 'grid', gap: '10px' } }, links.map(([label, href]) => h('li', {}, outside(label, href)))),
    mail && button(t('set.mail'), undefined, { href: mail, icon: 'mail', wide: true }),
    h('p', { class: 'quietly' }, t('version', { x: version })));
}
