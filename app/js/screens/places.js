// Where in the world: choosing a country and its language, tips for finding
// halal food there, and what is in Chinese snacks.
import { button, flag, h, onJelly } from '../dom.js';
import { LANGUAGES, language, nameIn, number, pick, placeName, t } from '../i18n.js';
import { normalize } from '../words.js';
import { page, VERDICTS } from './parts.js';

/** Every country with its flag. Picking one also picks its language, if the app speaks it. */
export function placesScreen({ places, here, onPick, onLanguage, onClose }) {
  const all = Object.keys(places).map((code) => ({ code, name: placeName(code) }));
  const english = new Intl.DisplayNames(['en'], { type: 'region' });
  all.sort((a, b) => (b.code === here) - (a.code === here) || a.name.localeCompare(b.name, LANGUAGES[language()].tag ?? language()));
  const list = h('ul', { class: 'places' }, all.map(({ code, name }) => h('li', { 'data-find': normalize(`${name} ${english.of(code.toUpperCase())} ${code}`) }, h('button', { type: 'button', class: `place${code === here ? ' here' : ''}`, onclick: (event) => { const box = event.currentTarget.getBoundingClientRect(); onPick(code, box.left + box.width / 2, box.top + 33); } }, flag(code), h('span', {}, name)))));
  const nothing = h('p', { hidden: true }, t('place.none'));
  const find = h('input', { type: 'search', class: 'field', id: 'find', placeholder: t('place.find'), 'aria-label': t('place.find'), autocomplete: 'off' });
  find.addEventListener('input', () => {
    const wanted = normalize(find.value);
    let found = 0;
    for (const item of list.children) { item.hidden = !item.dataset.find.includes(wanted); found += item.hidden ? 0 : 1; }
    nothing.hidden = found > 0;
  });
  const tongues = h('div', { class: 'tongues' }, Object.entries(LANGUAGES).map(([code, { name, tag }]) => button(name, () => onLanguage(code), { kind: code === language() ? 'main' : 'plain', lang: tag ?? code, 'aria-pressed': String(code === language()) })));
  return page(t('place.title'), onClose, h('p', {}, t('place.text')), find, list, nothing, h('h2', {}, t('place.lang')), tongues);
}

/** The language of a country's packs that the app speaks, or "". */
export const languageOf = (place, places) => pick(places[place]?.l ?? []);

const MAPS = { cn: ['https://uri.amap.com/search?keyword=', '清真'], default: ['https://www.google.com/maps/search/', 'halal food'] };

export function tipsScreen({ place, places, words, onPlace, onSnacks, onCard, onAsk, onClose }) {
  const { l: [first], m, k = [], t: tips = [] } = places[place];
  const say = words[first];
  const name = placeName(place);
  const card = (word, meaning, good) => onJelly(h('div', { class: `word-card${good ? ' good' : ''}`, lang: first, dir: 'auto' }, h('b', {}, word), meaning && h('span', { lang: language(), dir: 'auto' }, meaning)), 'plain', { r: 22 });
  const look = [...new Set([...say.halal.split(/[,、]/).map((word) => word.trim()), ...(first === 'en' ? [] : ['Halal'])])];
  // A word in brackets helps with a foreign language. In one's own it only repeats itself.
  const tip = ([key, word = '']) => { const text = t(`t.${key}`, { x: first === language() && !['sign', 'app'].includes(key) ? '' : word }); return text.replace(/\s*[(（]\s*[)）]/, ''); };
  const shop = onJelly(h('button', { type: 'button', class: 'shop', onclick: () => onCard(say.card, first), style: { color: 'var(--milk)' } }, h('b', { lang: first, dir: 'auto' }, say.card), first !== language() && h('span', {}, t('tips.card'))), 'tea', { r: 28 });
  const [map, wanted] = MAPS[place] ?? MAPS.default;
  return page(t('tips.title', { place: name }), onClose,
    h('div', { class: 'head' }, flag(place), h('div', { class: 'tongues' }, button(t('tips.other'), onPlace, { icon: 'swap' }))),
    h('h2', {}, t('tips.look')), h('div', { class: 'words' }, look.map((word) => card(word, '', true))),
    h('h2', {}, t('tips.know')), h('ul', { class: 'know' }, [[m], ...tips].map((one) => h('li', {}, h('span', {}, tip(one))))),
    h('h2', {}, t('tips.avoid')), h('div', { class: 'words' }, ['pork', 'lard', 'ham', 'gelatine', 'alcohol', 'wine'].map((key) => card(say[key], first === language() ? '' : t(`word.${key}`)))),
    h('h2', {}, t('tips.show')), h('p', { class: 'quietly' }, t('tips.show.text')), shop,
    k.length > 0 && [h('h2', {}, t('tips.marks')), h('p', { class: 'quietly' }, t('tips.marks.text')), h('ul', { class: 'marks' }, k.map((one) => h('li', {}, one)))],
    button(t('tips.near'), undefined, { icon: 'pin', kind: 'main', wide: true, href: map + encodeURIComponent(wanted) }),
    button(t('tips.snacks'), onSnacks, { icon: 'search', kind: ['cn', 'hk', 'mo', 'tw'].includes(place) ? 'hot' : 'plain', wide: true }),
    button(t('chat.q4', { place: name }), onAsk, { icon: 'chat', wide: true }),
    h('p', { class: 'quietly' }, t('tips.check')));
}

/** The sentence for the shop, as big as the screen. It can also be read out. */
export function bigCard(text, lang, onClose) {
  const speaks = 'speechSynthesis' in window;
  const say = () => { const voice = new SpeechSynthesisUtterance(text); voice.lang = lang === 'zh-Hant' ? 'zh-TW' : lang === 'zh' ? 'zh-CN' : lang; voice.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(voice); };
  const node = h('div', { class: 'big-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('tips.show') }, h('b', { lang, dir: 'auto' }, text), h('p', {}, t('tips.card')),
    h('div', { class: 'pair' }, speaks ? button(t('tips.say'), say, { icon: 'sound' }) : null, button(t('close'), () => { if (speaks) speechSynthesis.cancel(); onClose(); }, { icon: 'close' })));
  return { node, focus: node.querySelector('button') };
}

/** How many real packs of each kind were halal, doubtful and haram. */
export function snacksScreen({ guide, onAsk, onClose }) {
  const tones = Object.keys(VERDICTS);
  return page(t('snack.title'), onClose,
    h('p', {}, t('snack.text', { n: number(guide.total) })),
    h('p', { class: 'key-line' }, tones.map((tone) => h('span', {}, h('i', { style: { background: `var(--${tone})` } }), t(tone)))),
    h('div', { class: 'kinds' }, guide.kinds.map(({ key, halal, doubtful, haram, watch }) => {
      const all = halal + doubtful + haram;
      const share = (count) => Math.round((count / all) * 100);
      return onJelly(h('section', { class: 'kind box' }, h('h3', { style: { width: '100%' } }, t(`snack.${key}`), h('span', {}, number(all))),
        h('div', { class: 'bar', role: 'img', style: { width: '100%' }, 'aria-label': tones.map((tone, i) => `${t(tone)} ${share([halal, doubtful, haram][i])}%`).join(', ') }, [halal, doubtful, haram].map((count, i) => count > 0 && h('i', { class: tones[i], style: { '--n': count } }, share(count) > 11 ? `${share(count)}%` : ''))),
        watch.length > 0 && h('p', {}, h('strong', {}, `${t('snack.watch')}: `), watch.map((name) => nameIn(name)).join(language().startsWith('zh') ? '、' : ', '))), 'plain', { r: 26 });
    })),
    button(t('chat.q2'), onAsk, { icon: 'chat', kind: 'main', wide: true }));
}
