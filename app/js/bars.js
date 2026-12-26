// The app's one moving shape: a barcode. Its bars ripple while the app is
// looking, and grow to fill the screen with the colour of the answer.
import { h } from './dom.js';

// Real EAN widths, 1 to 4 units each, taken from the pattern of a barcode.
const WIDTHS = [1, 1, 3, 2, 1, 1, 2, 2, 1, 4, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 4, 1, 2, 1, 3, 1, 1, 2, 1, 1];
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const bars = (pace = '') => h('div', { class: `bars ${pace}`, 'aria-hidden': 'true' }, WIDTHS.map((width, i) => h('i', { style: { '--w': width, '--i': i } })));

/** Bars grow from the middle until the answer's colour covers everything. */
export async function reveal(verdict) {
  if (calm()) return () => {};
  const cover = h('div', { class: `cover ${verdict}`, 'aria-hidden': 'true' }, Array.from({ length: 15 }, (_, i) => h('i', { style: { '--from-middle': Math.abs(i - 7) } })));
  document.body.append(cover);
  await new Promise((resolve) => { setTimeout(resolve, 560); });
  return () => {
    cover.classList.add('gone');
    setTimeout(() => cover.remove(), 260);
  };
}
