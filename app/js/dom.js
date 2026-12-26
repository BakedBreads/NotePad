// Builds page elements. Text always goes in as text, so nothing from a
// database, a food pack or an AI can run as code.
import { ICONS } from './icons.js';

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
function shape(tag, attributes, children = []) {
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
  doubtful: [['path', { d: 'M12 1.6 23.2 21.4H.8Z', class: 'fill join' }], ['path', { d: 'M12 8.6v5.6M12 17.6v.1', class: 'cut' }]],
  haram: [['rect', { x: 1.5, y: 1.5, width: 21, height: 21, rx: 2, class: 'fill' }], ['path', { d: 'm7.5 7.5 9 9m0-9-9 9', class: 'cut' }]],
  note: [['circle', { cx: 12, cy: 12, r: 9.6, class: 'ring' }], ['path', { d: 'M12 11v5.4M12 7.6v.1', class: 'line' }]],
};
const NAMES = { ok: 'Fine', doubtful: 'Doubtful', haram: 'Haram', note: 'Small note' };
MARKS.unknown = MARKS.doubtful;
NAMES.unknown = 'Doubtful';

export const mark = (status) => shape('svg', { class: `mark ${status}`, viewBox: '0 0 24 24', role: 'img', 'aria-label': NAMES[status] }, MARKS[status].map(([tag, attributes]) => shape(tag, attributes)));

/** A button with an icon and a label. */
export const button = (label, onclick, { icon: name, kind = 'plain', ...props } = {}) => h('button', { type: 'button', class: `button ${kind}`, onclick, ...props }, name && icon(name), h('span', {}, label));

export const iconButton = (label, name, onclick) => h('button', { type: 'button', class: 'icon-button', 'aria-label': label, onclick }, icon(name));

export const outside = (label, href, kind = 'link') => h('a', { class: kind === 'link' ? 'link' : `button ${kind}`, href, target: '_blank', rel: 'noopener noreferrer' }, h('span', {}, label), icon('external'));
