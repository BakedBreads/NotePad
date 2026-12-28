// How the app opens: Bao pops up, hops to his place at home, and around him the
// tea rises and everything else takes its place. A tap skips it.
import { h } from '../dom.js';
import { createBao } from './bao.js';
import { isCalm, wait } from './loop.js';

/** `show` puts the home screen on the page and gives it back. */
export async function enter({ show }) {
  const still = document.querySelector('.first .bao'); // he is already there, as a picture in index.html
  if (isCalm() || !still) { show(); return; }
  const [born] = still.getAnimations?.() ?? [];
  await Promise.race([born?.finished, wait(700)]);
  still.style.animation = 'none';
  const from = still.getBoundingClientRect();
  const bao = createBao({ size: from.width });
  const jumper = h('div', { style: { position: 'absolute', left: `${from.left}px`, top: `${from.top}px`, 'transform-origin': '50% 100%' } }, bao.node);
  const stage = h('div', { id: 'stage', 'aria-hidden': 'true' }, jumper);
  document.body.append(stage);
  const home = show();
  try {
    await hopTo(home, bao, jumper, stage, from);
  } catch { /* only decoration. The home screen comes in any case */ }
  home.come();
  home.arrive();
  stage.remove();
}

/** Bao crouches, hops and lands where he sits at home. Shortly before that everything else comes in. */
async function hopTo(home, bao, jumper, stage, from) {
  let hop;
  let skipped = false;
  const skip = new Promise((resolve) => { stage.addEventListener('pointerdown', () => { skipped = true; hop?.finish(); resolve(); }, { once: true }); });
  bao.land(0.6);
  await Promise.race([wait(380), skip]);
  const to = home.bao.node.getBoundingClientRect();
  const size = to.width / from.width;
  const [dx, dy] = [to.left + to.width / 2 - from.left - from.width / 2, to.bottom - from.bottom];
  bao.setMood('talk');
  hop = jumper.animate([
    { transform: 'none', easing: 'ease-out' },
    { transform: 'scale(1.1, .84)', offset: 0.22, easing: 'cubic-bezier(.2, .7, .4, 1)' },
    { transform: `translate(${dx * 0.5}px, -64px) scale(${(1 + size) / 2.1}, ${(1 + size) / 1.9})`, offset: 0.58, easing: 'cubic-bezier(.5, 0, .9, .6)' },
    { transform: `translate(${dx}px, ${dy}px) scale(${size})` },
  ], { duration: skipped ? 1 : 620, fill: 'forwards' });
  await Promise.race([wait(330), skip]);
  home.come();
  await Promise.race([hop.finished, wait(900)]); // an animation stands still while the app is in the background
}
