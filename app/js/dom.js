// Builds page elements. Text always goes in as text, so nothing from a
// database, a food pack or an AI can run as code.
import { t } from './i18n.js';
import { ICONS } from './icons.js';
import { wobbly } from './world/jelly.js';
import { card, pill } from './world/things.js';

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'style') for (const [name, setting] of Object.entries(value)) node.style.setProperty(name, setting);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

const SVG = 'http://www.w3.org/2000/svg';
export function shape(tag, attributes, children = []) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export const icon = (name) => shape('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, ICONS[name].map(([tag, attributes]) => shape(tag, attributes)));

// Each answer has its own outline as well as its own colour, so it can be told
// apart without seeing colour: circle, triangle, square, ring.
const MARKS = {
  ok: [['circle', { cx: 12, cy: 12, r: 11, class: 'fill' }], ['path', { d: 'm7 12.4 3.4 3.4L17 9', class: 'cut' }]],
  doubtful: [['path', { d: 'M12 2.6 22.4 21H1.6Z', class: 'fill join' }], ['path', { d: 'M12 9v5M12 17.4v.1', class: 'cut' }]],
  haram: [['rect', { x: 1.5, y: 1.5, width: 21, height: 21, rx: 6, class: 'fill' }], ['path', { d: 'm8 8 8 8m0-8-8 8', class: 'cut' }]],
  note: [['circle', { cx: 12, cy: 12, r: 11, class: 'ring' }], ['path', { d: 'M12 11v5.4M12 7.6v.1', class: 'line' }]],
};
const NAMES = { ok: 'fine', doubtful: 'doubtful', unknown: 'doubtful', haram: 'haram', note: 'note' };
MARKS.unknown = MARKS.doubtful;
export const mark = (status) => shape('svg', { class: `mark ${status}`, viewBox: '0 0 24 24', role: 'img', 'aria-label': t(NAMES[status]) }, MARKS[status].map(([tag, attributes]) => shape(tag, attributes)));

const FILLS = { main: 'var(--ink)', plain: 'var(--milk)', hot: 'var(--hot)', tea: 'var(--tea)', foam: 'var(--foam)' };

/** Makes any element wobble on a skin of one colour. */
export function onJelly(node, fill = 'plain', { r, soft } = {}) {
  wobbly(node, (r ? card(FILLS[fill] ?? fill, r) : pill(FILLS[fill] ?? fill)).draw, { soft });
  return node;
}

/** A button of jelly with a label, and an icon if it helps. `kind` is main, plain, hot, tea or quiet. */
export function button(label, onclick, { icon: name, kind = 'plain', wide, href, ...props } = {}) {
  const inside = h('span', { class: 'on' }, name && icon(name), h('span', {}, label));
  const node = href ? h('a', { class: `button ${kind}${wide ? ' wide' : ''}`, href, target: '_blank', rel: 'noopener noreferrer', onclick, ...props }, inside)
    : h('button', { type: 'button', class: `button ${kind}${wide ? ' wide' : ''}`, onclick, ...props }, inside);
  return kind === 'quiet' ? node : onJelly(node, kind);
}

/** A round button with only an icon. Its label is read out. */
export function roundButton(label, name, onclick, kind = 'plain') {
  const node = h('button', { type: 'button', class: 'round', 'aria-label': label, onclick }, h('span', { class: 'on' }, icon(name)));
  if (kind === 'tea' || kind === 'main') node.style.color = 'var(--milk)';
  return onJelly(node, kind);
}

export const outside = (label, href) => h('a', { class: 'link', href, target: '_blank', rel: 'noopener noreferrer' }, h('span', {}, label), icon('external'));

/** Makes big words smaller until none of them is wider than its place. No word is ever broken. */
export function fit(node) {
  node.style.fontSize = '';
  for (let i = 0; i < 6 && node.scrollWidth > node.clientWidth + 1; i += 1) node.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(node).fontSize) * Math.max(0.5, Math.min(0.97, node.clientWidth / node.scrollWidth)))}px`;
}

// --- Flags -------------------------------------------------------------------------------

let flags = {};
export const setFlags = (all) => { flags = all; };
const BLOBS = [
  'M256 8C370 -6 498 70 505 200C512 330 440 500 280 505C120 510 14 420 8 270C2 120 130 22 256 8Z',
  'M200 14C330 -10 470 30 500 170C530 310 460 470 320 500C180 530 40 470 12 320C-16 170 70 38 200 14Z',
  'M290 10C420 24 516 150 502 290C488 430 370 520 230 502C90 484 -2 370 10 230C22 90 160 -4 290 10Z',
];
let made = 0;
/** The flag of a country in a soft shape. */
export function flag(code) {
  made += 1;
  const id = `flag-${made}`;
  const parsed = new DOMParser().parseFromString(`<svg xmlns="${SVG}" class="flag" viewBox="0 0 512 512" aria-hidden="true"><clipPath id="${id}"><path d="${BLOBS[(code.charCodeAt(0) + code.charCodeAt(1)) % BLOBS.length]}"/></clipPath><g clip-path="url(#${id})">${flags[code] ?? '<path fill="#dde2ff" d="M0 0h512v512H0z"/>'}</g></svg>`, 'image/svg+xml');
  return document.importNode(parsed.documentElement, true);
}
