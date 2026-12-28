// While something is checked, and the answer. The tea behind it has the colour
// of the answer, and the steam over Bao is its sign.
import { button, h, onJelly, icon, shape } from '../dom.js';
import { day, t } from '../i18n.js';
import { createBao } from '../world/bao.js';
import { headline, judge, notices, row, top, VERDICTS } from './parts.js';

const STEPS = { first: 'step.first', lookup: 'step.lookup', download: 'step.download', read: 'step.read', list: 'step.list', second: 'step.second' };

export function workingScreen({ photo, code, onCancel }) {
  const title = h('h1', { class: 'title', role: 'status', tabindex: '-1' }, t(photo ? 'step.read' : code ? 'step.lookup' : 'step.list'));
  const line = h('progress', { max: 1, 'aria-label': t('step.download'), hidden: true });
  const more = h('p', { class: 'more' });
  const bao = createBao({ mood: photo ? 'think' : 'eat', steam: !photo }); // he looks over the edge of the photo
  const node = h('section', { class: 'screen work' }, bao.node, photo && h('div', { class: 'shot' }, h('img', { src: photo, alt: '' })), code && h('p', { class: 'digits' }, code), title, line, more, button(t('cancel'), onCancel));
  return {
    node, bao, focus: title, level: 'work',
    /** `done` is a number of things, or for a download the part that has arrived. */
    step(name, done, total) {
      const words = t(STEPS[name] ?? 'step.list');
      if (title.textContent !== words) title.textContent = words; // read out only when it changes
      const part = name === 'download' ? done : name === 'read' && total ? done / total : undefined;
      line.hidden = part === undefined;
      if (part !== undefined) line.value = part;
      more.textContent = name === 'download' || name === 'first' ? t('step.once') : '';
      bao.setMood(name === 'read' || name === 'second' ? 'think' : 'eat');
    },
  };
}

/** Nothing talks away pork or wine. "Pepperoni" can be beef when the pack is halal. */
const isFinal = (result) => result.findings.some((found) => found.status === 'haram' && found.group !== 'porkish');

function logoQuestion(entry, result, onLogo) {
  const answered = entry.halalLogo || entry.veganLogo;
  if (isFinal(result) || (result.verdict === 'halal' && !answered) || !entry.complete) return null;
  const { halal, vegan } = entry.seen ?? {};
  const question = halal === 'database' ? t('logo.db') : halal ? t('logo.seen', { x: halal }) : vegan ? t('logo.vegan') : t('logo.ask');
  const toggle = (label, key) => onJelly(h('button', { type: 'button', class: 'button', 'aria-pressed': String(Boolean(entry[key])), onclick: () => onLogo(key) }, h('span', { class: 'on' }, icon(entry[key] ? 'check' : 'plus'), h('span', {}, label))), entry[key] ? 'plain' : 'rgb(255 255 255 / .55)');
  return h('div', { class: 'logos rise', style: { '--i': 4 } }, h('p', {}, question), h('div', { class: 'pair' }, toggle(t('logo.halal'), 'halalLogo'), toggle(t('logo.veganName'), 'veganLogo')));
}

/** Where the ingredients come from, and how far to trust that. */
function source(entry) {
  if (entry.kind === 'text') return t('from.text');
  if (entry.kind === 'photo') return entry.reader === 'phone' ? t('from.phone') : t('from.ai', { x: 'Gemini' });
  if (entry.from === 'mine') return t('from.mine');
  if (entry.from === 'machine') return t('from.machine');
  return `${t('from.list')}${entry.edited ? ` (${day(entry.edited)})` : ''}`;
}

const group = (title, list, lang) => list.length > 0 && h('section', { class: 'group' }, h('h2', {}, `${title} (${list.length})`), h('ul', {}, list.map((found) => row(found, lang))));

export function answerScreen(entry, { settings, onLogo, onPhoto, onMore, onWhole, onFix, onAsk, onShare, onClose, onAgain, onAction }) {
  const result = judge(entry, settings);
  const by = (...statuses) => result.findings.filter((found) => statuses.includes(found.status));
  const name = t(VERDICTS[result.verdict]);
  const word = h('h1', { class: 'word', tabindex: '-1' }, name);
  const bao = createBao({ mood: result.verdict });
  const open = !entry.complete && !isFinal(result); // the rest of the list could still change the answer
  const lang = entry.kind === 'photo' || ['machine', 'mine'].includes(entry.from) ? '' : entry.lang; // what was read from a photo may be misread, so it always stands next to what the app made of it
  const node = h('section', { class: `screen answer ${result.verdict}` },
    top([entry.image && h('img', { class: 'thumb', src: entry.image, alt: '', crossorigin: 'anonymous', onerror: (event) => event.currentTarget.remove() }), h('span', { dir: 'auto' }, entry.name || t('yours'))], onClose),
    h('div', { class: 'verdict' }, bao.node, word, h('p', { class: 'reason rise', style: { '--i': 3 } }, headline(result, entry)),
      logoQuestion(entry, result, onLogo),
      open && button(t(entry.from === 'machine' ? 'same' : 'whole'), onWhole, { icon: 'check', kind: 'main', wide: true }),
      open && button(t(entry.from === 'machine' ? 'usePhoto' : 'more'), entry.from === 'machine' ? onPhoto : onMore, { icon: 'camera', wide: true })),
    h('div', { class: 'sheet' }, shape('svg', { class: 'edge', viewBox: '0 0 400 22', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, [shape('path', { d: 'M0 22V12C30 -4 62 -2 100 9C140 21 168 18 204 7C244 -5 280 0 312 10C346 20 374 16 400 6V22Z' })]),
      group(t('haram'), by('haram'), lang), group(t('doubtful'), by('doubtful', 'unknown'), lang), group(t('note'), by('note'), lang), group(t('fine'), by('ok'), lang),
      entry.printed && h('section', { class: 'group' }, h('h2', {}, t(entry.kind === 'photo' || entry.from === 'machine' ? 'read' : 'printed')), h('p', { class: 'printed', dir: 'auto' }, entry.printed),
        entry.kind === 'photo' && button(t('fix'), () => onFix(entry.printed), { icon: 'edit', kind: 'quiet' })),
      notices(entry.notices ?? [], onAction),
      h('div', { class: 'stack' }, button(t('askThis'), onAsk, { icon: 'chat', kind: 'foam' }), button(t('share'), onShare, { icon: 'share', kind: 'foam' })),
      h('div', { class: 'small-print' }, h('p', {}, source(entry)), h('p', {}, `${t('smallprint')}${settings.strict ? ` ${t('strict.on')}` : ''}`))),
    h('footer', { class: 'actions' },
      entry.kind === 'barcode' && entry.complete && button(t('usePhoto'), onPhoto, { icon: 'camera' }),
      button(t('another'), onAgain, { icon: 'barcode', kind: 'main' })));
  return { node, focus: word, verdict: result.verdict, bao, level: 'answer', tone: result.verdict };
}
