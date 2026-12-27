// The first screen: a scanner that hangs in the air, and everything else
// floating in the tea. All of it can be pulled around, and comes back.
import { button, flag, h, roundButton } from '../dom.js';
import { number, t } from '../i18n.js';
import { createBao, logo } from '../world/bao.js';
import { wobbly } from '../world/jelly.js';
import { isCalm, move, spring } from '../world/loop.js';
import { LEVELS } from '../world/tea.js';
import * as things from '../world/things.js';

// Where things float, from the middle of the screen and from the surface, on a phone of 390 by 844.
const PLACES = {
  folder: { x: -134, y: 26, w: 114 }, camera: { x: 0, y: 34, w: 150 }, key: { x: 134, y: 26, w: 114 },
  receipt: { x: -132, y: 212, w: 100 }, ask: { x: 0, y: 196, w: 116 }, suitcase: { x: 132, y: 216, w: 114 },
};

/** Lets a finger pull something around. A short tap stays a tap. */
function carry(node, item, onMove) {
  let from;
  node.addEventListener('pointerdown', (event) => { from = [event.clientX, event.clientY]; item.moved = false; });
  node.addEventListener('pointermove', (event) => {
    if (!from) return;
    const [dx, dy] = [event.clientX - from[0], event.clientY - from[1]];
    if (!item.moved && Math.hypot(dx, dy) > 10) { item.moved = true; node.setPointerCapture?.(event.pointerId); }
    if (item.moved) onMove(dx, dy);
  });
  for (const kind of ['pointerup', 'pointercancel']) node.addEventListener(kind, () => { from = undefined; if (item.moved) onMove(0, 0, true); });
  node.addEventListener('click', (event) => { if (item.moved && event.detail) { event.stopImmediatePropagation(); event.preventDefault(); } item.moved = false; }, true);
}

export function homeScreen({ tea, place, known, showInstall, onPhoto, onGallery, onType, onHistory, onTips, onAsk, onSettings, onPlace, onCamera, onInstall, onHideInstall, onLight }) {
  // --- the scanner
  const video = h('video', { playsinline: true, muted: true, autoplay: true, 'aria-label': t('camera.live') });
  video.muted = true;
  const lcd = h('p', { class: 'lcd', role: 'status' }, t('scan'));
  const lens = h('div', { class: 'lens' }, video, h('div', { class: 'laser' }));
  const device = h('div', { class: 'device' }, h('div', { class: 'cord' }), lens, lcd);
  const body = wobbly(device, things.device.draw, { view: things.device.view, soft: 1.2 });
  const swing = { angle: spring(0, { stiff: 26, damp: 2.4 }), pull: 0 };
  carry(device, swing, (dx) => { swing.pull = dx; });

  // --- what floats
  const floating = [];
  const thing = (name, label, long, onclick, inside = []) => {
    const { view, draw } = things[name] ?? { view: [116, 171] };
    const spot = PLACES[name];
    const node = h('button', { type: 'button', class: `thing ${name}`, 'aria-label': long, onclick, style: { '--w': spot.w, '--h': (spot.w * view[1]) / view[0] } }, inside, label && h('span', { class: 'on' }, label));
    const item = { node, spot, x: spring(0, { stiff: 90, damp: 9 }), y: spring(0, { stiff: 90, damp: 9 }), h: (spot.w * view[1]) / view[0], skin: draw && wobbly(node, draw, { view }) };
    carry(node, item, (dx, dy, done) => { item.x.to = dx; item.y.to = dy; if (done) tea.splash(centre(item)[0], 0.7); });
    floating.push(item);
    return node;
  };
  const bao = createBao();
  const nodes = [
    thing('folder', t('gallery'), t('galleryLong'), onGallery), thing('camera', t('photo'), t('photoLong'), onPhoto), thing('key', t('type'), t('typeLong'), onType),
    thing('receipt', t('history'), t('history'), onHistory), thing('ask', '', t('ask'), onAsk, bao.node), thing('suitcase', t('tips'), t('tips'), onTips, h('div', { class: 'sticker' }, flag(place))),
  ];
  const baoItem = floating.find((item) => item.spot === PLACES.ask);

  // --- what Bao says
  const words = [[t('hi.2'), onAsk], [t('hi.1'), onAsk], [t('hi.3'), onAsk], [t('hi.4', { n: number(known) }), onAsk]];
  if (showInstall) words.unshift([t('install'), onInstall]);
  const bubble = h('div', { class: 'bubble rise', style: { '--i': 9 } });
  let turn = 0;
  const speak = () => {
    const [text, act] = words[turn % words.length];
    bubble.replaceChildren(button(text, act, act === onInstall ? { icon: 'download' } : {}), ...(act === onInstall ? [roundButton(t('hide'), 'close', onHideInstall)] : []));
  };
  speak();

  const flagButton = h('button', { type: 'button', class: 'round', 'aria-label': t('language'), onclick: onPlace }, flag(place));
  const node = h('section', { class: 'screen home' },
    h('header', { class: 'top' }, h('div', { class: 'brand rise' }, logo(), h('span', {}, t('name'))), h('div', { class: 'set rise', style: { '--i': 1 } }, flagButton, roundButton(t('settings'), 'settings', onSettings))),
    device, nodes, bubble);

  // --- where everything is
  let [w, high, s, middle, surface] = [0, 0, 1, 0, 0];
  const centre = ({ spot, x, y, h: tall }) => (wide() ? [w * (0.57 + (spot.x / 134 + 1) * 0.165) + x.at, high * (spot.y < 100 ? 0.44 : 0.74) + y.at] : [middle + spot.x * s + x.at, Math.min(surface + spot.y * s, high - 68 - (tall * s) / 2) + y.at]);
  const wide = () => w > high * 1.05;
  function layout() {
    [w, high] = [window.innerWidth, window.innerHeight];
    s = wide() ? Math.max(0.5, Math.min(1.2, w / 830, high / 440)) : Math.max(0.6, Math.min(1.35, w / 390, high / 844));
    [middle, surface] = [w / 2, high * (1 - LEVELS.home)];
    document.documentElement.style.setProperty('--s', s.toFixed(3));
    document.documentElement.style.setProperty('--d', (wide() ? Math.min(1, (surface - 22) / 292) : s).toFixed(3)); // its display stays above the tea
    place_(0);
  }
  function place_(time) {
    for (const [i, item] of floating.entries()) {
      const [cx, cy] = centre(item);
      const wave = isCalm() ? 0 : item.spot.y < 100 && !wide() ? tea.heightAt(cx) - surface : Math.sin(time * 1.1 + i * 1.7) * 6;
      const tilt = isCalm() ? 0 : item.spot.y < 100 && !wide() ? Math.atan2(tea.heightAt(cx + 30) - tea.heightAt(cx - 30), 60) * 40 : Math.sin(time * 0.9 + i * 2.3) * 3.4;
      item.node.style.transform = `translate(${(cx - (item.spot.w * s) / 2).toFixed(1)}px, ${(cy - (item.h * s) / 2 + wave).toFixed(1)}px) rotate(${(tilt + item.x.speed * 0.012).toFixed(2)}deg)`;
    }
  }
  let nextWord = 7;
  let nextNudge = 2;
  function live(passed, time) {
    if (!node.isConnected) return false;
    for (const item of floating) {
      const before = item.x.speed;
      item.x.step(passed);
      item.y.step(passed);
      const jolt = item.x.speed - before;
      if (Math.abs(jolt) > 24) { item.skin?.sway(-jolt * 0.35, 0); if (item === baoItem) bao.push(-jolt * 0.3, 0); }
    }
    swing.angle.to = swing.moved ? Math.max(-26, Math.min(26, -swing.pull * 0.14)) : Math.sin(time * 0.7) * 1.1;
    swing.angle.step(passed);
    device.style.transform = `rotate(${swing.angle.at.toFixed(2)}deg)`;
    if ((nextNudge -= passed) < 0) { nextNudge = 1.4 + Math.random() * 2; const item = floating[Math.floor(Math.random() * floating.length)]; if (item.skin) item.skin.nudge(0.7); else bao.push((Math.random() - 0.5) * 200, 0); bao.lookAt(Math.random() * w, Math.random() * high); }
    if ((nextWord -= passed) < 0) { nextWord = 7; turn += 1; if (!bubble.matches(':focus-within')) speak(); }
    place_(time);
    return true;
  }

  // --- snacks to throw, and rings in the tea
  let throwing = false;
  node.addEventListener('pointerdown', (event) => {
    bao.lookAt(event.clientX, event.clientY);
    if (event.target.closest('button, a, .device')) return;
    throwing = tea.grab(event.clientX, event.clientY);
    if (throwing) node.setPointerCapture?.(event.pointerId);
    else if (event.clientY > surface - 20) tea.splash(event.clientX, 0.8);
  });
  node.addEventListener('pointermove', (event) => { bao.lookAt(event.clientX, event.clientY); if (throwing) tea.drag(event.clientX, event.clientY); });
  for (const kind of ['pointerup', 'pointercancel']) node.addEventListener(kind, () => { throwing = false; tea.drop(); });

  const onResize = () => { if (node.isConnected) layout(); else window.removeEventListener('resize', onResize); };
  window.addEventListener('resize', onResize);

  let torch;
  return {
    node, video, bao,
    level: 'home',
    /** Called once it is on the page. `first` lets everything fall in from above and rise from the tea. */
    shown(first) {
      layout();
      if (isCalm()) return;
      for (const [i, item] of floating.entries()) { item.y.at = first ? high * 0.7 : 90; item.y.speed = 0; item.x.at = first ? (i % 2 ? 60 : -60) : 0; setTimeout(() => { item.skin?.land(0.8); if (item === baoItem) bao.land(0.8); }, 260 + i * 70); }
      swing.angle.at = first ? 14 : 4;
      device.animate([{ translate: `0 ${first ? -high : -120}px` }, { translate: '0 0' }], { duration: first ? 900 : 480, easing: 'cubic-bezier(.3, 1.5, .5, 1)' });
      setTimeout(() => body.land(1), first ? 640 : 260);
      move(live);
    },
    /** Shows the flags once they have arrived. */
    flags(code) { flagButton.replaceChildren(flag(code)); node.querySelector('.sticker')?.replaceChildren(flag(code)); },
    /** What the scanner is doing: loading, waiting, looking, stuck, broken. */
    scanning(state) {
      const text = t(state === 'looking' ? 'scan' : `scan.${state}`);
      if (lcd.textContent !== text) { lcd.textContent = text; body.nudge(0.6); }
    },
    /** A code was read: the window flashes and the device jumps. */
    found(code) { lcd.textContent = code; device.classList.add('found'); body.land(1.3); swing.angle.speed += 60; bao.setMood('wow'); },
    /** Shows the switch for the phone's light, when it has one. */
    light(onSwitch) {
      torch?.remove();
      let on = false;
      torch = roundButton(t('light'), 'light', () => { on = !on; torch.setAttribute('aria-pressed', String(on)); onSwitch(on); onLight?.(on); });
      torch.classList.add('torch');
      torch.setAttribute('aria-pressed', 'false');
      device.append(torch);
    },
    cameraOff() {
      device.classList.add('no-camera');
      lcd.textContent = t('camera.off');
      lens.replaceChildren(h('div', {}, h('p', {}, t('camera.why')), button(t('camera.on'), onCamera)));
    },
  };
}
