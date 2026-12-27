// How the app opens: Bao pops up with his question, jumps, and falls into the
// tea. The splash brings up everything else. A tap skips it.
import { h } from '../dom.js';
import { t } from '../i18n.js';
import { createBao } from './bao.js';
import { isCalm, wait } from './loop.js';

export async function enter({ tea, show }) {
  const stage = h('div', { id: 'stage', 'aria-hidden': 'true' });
  if (isCalm()) { document.querySelector('main').replaceChildren(); tea.jump('home'); show(); return; }
  const bao = createBao({ size: Math.min(210, window.innerWidth * 0.48), mood: 'ask' });
  const title = h('p', { class: 'huge', style: { 'text-align': 'center', position: 'absolute', inset: '12vh 20px auto' } }, t('name'));
  const jumper = h('div', { style: { position: 'absolute', left: '50%', top: '50%', translate: '-50% -58%' } }, bao.node);
  stage.append(title, jumper);
  // Bao is already there, as a still picture in index.html. Once he has popped up, the living one takes his place.
  const born = document.querySelector('.first .bao')?.getAnimations?.()[0];
  await (born ? Promise.race([born.finished, wait(700)]) : undefined);
  document.body.append(stage);
  tea.jump('first');
  requestAnimationFrame(() => document.querySelector('.first')?.remove());
  let skipped;
  const skip = new Promise((resolve) => { stage.addEventListener('pointerdown', () => { skipped = true; resolve(); }, { once: true }); });
  const rest = (ms) => (skipped ? undefined : Promise.race([wait(ms), skip]));
  tea.set({ level: 'first' });
  bao.land(0.8);
  await rest(760);
  const far = window.innerHeight * 0.62;
  const jump = jumper.animate([{ transform: 'none', easing: 'cubic-bezier(.2, .7, .4, 1)' }, { transform: 'scale(1.14, .8) translateY(26px)', offset: 0.18, easing: 'cubic-bezier(.1, .7, .4, 1)' }, { transform: 'scale(.92, 1.12) translateY(-130px)', offset: 0.52, easing: 'cubic-bezier(.6, 0, .9, .5)' }, { transform: `scale(.86, 1.2) translateY(${far}px)` }], { duration: skipped ? 1 : 760, fill: 'forwards' });
  title.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-40px)' }], { duration: 420, delay: 180, fill: 'forwards' });
  await Promise.race([jump.finished, skip]);
  tea.set({ level: 'home' });
  tea.splash(window.innerWidth / 2, 2.6);
  stage.remove();
  show();
}
