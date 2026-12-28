// The first screen: the scanner, and under it six things in two straight rows.
// The lower row stands in the tea. Nothing here moves by itself but the tea, the
// line that scans, and Bao. Everything can be pulled, and springs back.
import { button, flag, h, roundButton } from '../dom.js';
import { t } from '../i18n.js';
import { createBao, logo } from '../world/bao.js';
import { wobbly } from '../world/jelly.js';
import { isCalm, move, spring } from '../world/loop.js';
import * as things from '../world/things.js';

/** Lets a finger pull something away. Let go, and it springs back. A short tap stays a tap. */
function elastic(node, skin, give = 1) {
  const axes = [0, 1].map(() => spring(0, { stiff: 150, damp: 11 }));
  let from;
  let moved = false;
  let stop;
  const go = () => {
    stop ??= move((passed) => {
      const before = axes[0].speed;
      const goes = axes.map((axis) => axis.step(passed)).some(Boolean) && node.isConnected;
      const jolt = axes[0].speed - before;
      if (Math.abs(jolt) > 24) skin.sway(-jolt * 0.35, 0);
      node.style.transform = axes.some(({ at }) => at) ? `translate(${axes[0].at.toFixed(1)}px, ${axes[1].at.toFixed(1)}px)` : '';
      if (!goes) stop = undefined;
      return goes;
    });
  };
  node.addEventListener('pointerdown', (event) => { from = [event.clientX, event.clientY]; moved = false; });
  node.addEventListener('pointermove', (event) => {
    if (!from || isCalm()) return;
    const by = [event.clientX - from[0], event.clientY - from[1]];
    if (!moved && Math.hypot(...by) > 10) { moved = true; node.classList.add('held'); node.setPointerCapture?.(event.pointerId); }
    if (moved) { axes.forEach((axis, i) => { axis.to = by[i] * give; }); go(); }
  });
  for (const kind of ['pointerup', 'pointercancel']) node.addEventListener(kind, () => { from = undefined; node.classList.remove('held'); if (moved) { for (const axis of axes) axis.to = 0; go(); } });
  node.addEventListener('click', (event) => { if (moved && event.detail) { event.stopImmediatePropagation(); event.preventDefault(); } moved = false; }, true);
}

export function homeScreen({ tea, place, showInstall, onPhoto, onGallery, onType, onHistory, onTips, onAsk, onSettings, onPlace, onCamera, onInstall, onHideInstall }) {
  // --- the scanner
  const video = h('video', { playsinline: true, muted: true, autoplay: true, 'aria-label': t('camera.live') });
  video.muted = true;
  const lcd = h('p', { class: 'lcd', role: 'status' }, t('scan'));
  const lens = h('div', { class: 'lens' }, video, h('div', { class: 'aim' }, h('i'), h('i'), h('i'), h('i')), h('div', { class: 'laser' }));
  const device = h('div', { class: 'device', style: { '--i': 1 } }, lens, lcd);
  const body = wobbly(device, things.device.draw, { soft: 1.1, gap: 6 });
  elastic(device, body, 0.22);

  // --- the six things
  const bao = createBao({ steam: false, mood: 'talk' });
  const skins = [];
  const thing = (name, label, long, onclick, inside = []) => {
    const { view, draw } = name === 'ask' ? things.sign : things[name];
    const node = h('button', { type: 'button', class: `thing ${name}`, 'aria-label': long, onclick, style: { '--i': 2 + skins.length } }, inside, h('span', { class: 'on' }, label));
    skins.push(wobbly(node, draw, { view }));
    elastic(node, skins.at(-1));
    return node;
  };
  const nodes = [
    thing('folder', t('gallery'), t('galleryLong'), onGallery), thing('camera', t('photo'), t('photoLong'), onPhoto), thing('key', t('type'), t('typeLong'), onType),
    thing('receipt', t('history'), t('history'), onHistory), thing('ask', t('ask'), t('ask'), onAsk, bao.node), thing('suitcase', t('tips'), t('tips'), onTips, h('span', { class: 'sticker' }, flag(place))),
  ];

  // --- under them the pond, with the offer to install the app or a few snacks
  const offer = showInstall && h('div', { class: 'offer', style: { '--i': 9 } }, button(t('install'), onInstall, { icon: 'download' }), roundButton(t('hide'), 'close', () => { onHideInstall(); offer.remove(); settle(); }));
  const pond = h('div', { class: 'pond' }, offer);

  const flagButton = h('button', { type: 'button', class: 'round', 'aria-label': t('language'), onclick: onPlace }, flag(place));
  const node = h('section', { class: 'screen home' },
    h('header', { class: 'top' }, h('div', { class: 'brand' }, logo(), h('span', {}, t('name'))), h('div', { class: 'set' }, flagButton, roundButton(t('settings'), 'settings', onSettings))),
    device, h('div', { class: 'shelf' }, nodes), pond);

  /** The six words get one size, in which the longest one fits on its thing. */
  function sizeWords() {
    node.style.removeProperty('--word');
    const words = nodes.map((each) => each.querySelector('.on'));
    const range = document.createRange();
    const part = Math.min(1, ...words.map((word) => { range.selectNodeContents(word); return word.clientWidth / (range.getBoundingClientRect().width || 1); }));
    if (part < 1) node.style.setProperty('--word', `${Math.max(10, Math.floor(parseFloat(getComputedStyle(words[0]).fontSize) * part * 2) / 2)}px`);
  }

  /** The tea reaches up to the lower row, and a snack floats under each thing in it. */
  function settle() {
    if (!node.isConnected) return; // another page has the tea now
    sizeWords();
    const row = nodes[3].getBoundingClientRect();
    const { top, height } = pond.getBoundingClientRect();
    tea.set({ level: 1 - (row.top + row.height * 0.68) / window.innerHeight });
    const r = Math.min(19, height / 2 - 9);
    tea.float(pond.contains(offer || null) || r < 11 ? [] : nodes.slice(3).map((each) => { const { left, width } = each.getBoundingClientRect(); return { x: left + width / 2, y: top + height / 2, r }; }));
  }
  const onResize = () => { if (node.isConnected) settle(); else window.removeEventListener('resize', onResize); };
  window.addEventListener('resize', onResize);
  document.fonts?.ready.then(() => { if (node.isConnected) sizeWords(); });

  // --- snacks to throw, and rings in the tea
  let throwing = false;
  node.addEventListener('pointerdown', (event) => {
    bao.lookAt(event.clientX, event.clientY);
    if (event.target.closest('button, a, .device')) return;
    throwing = tea.grab(event.clientX, event.clientY);
    if (throwing) node.setPointerCapture?.(event.pointerId);
    else if (event.clientY > pond.getBoundingClientRect().top) tea.splash(event.clientX, 0.6);
  });
  node.addEventListener('pointermove', (event) => { if (event.buttons) bao.lookAt(event.clientX, event.clientY); if (throwing) tea.drag(event.clientX, event.clientY); });
  for (const kind of ['pointerup', 'pointercancel']) node.addEventListener(kind, () => { bao.lookBack(); if (throwing) tea.drop(); throwing = false; });

  let torch;
  return {
    node, video, bao,
    level: 'home',
    /** Called once it is on the page. The very `first` time everything waits for Bao to arrive. */
    shown(first) {
      if (first && !isCalm()) { sizeWords(); node.classList.add('waiting'); return; }
      settle();
      node.classList.add('again');
    },
    /** Everything takes its place, one after the other. */
    come() { if (node.classList.contains('waiting')) { settle(); node.classList.replace('waiting', 'come'); } },
    /** Bao is in his place. */
    arrive() { if (!node.isConnected) return; node.classList.add('there'); bao.land(1.1); skins[4].land(0.7); const { left, width } = nodes[4].getBoundingClientRect(); tea.splash(left + width / 2, 0.9); },
    /** Shows the flags once they have arrived. */
    flags(code) { flagButton.replaceChildren(flag(code)); node.querySelector('.sticker').replaceChildren(flag(code)); },
    /** What the scanner is doing: loading, waiting, looking, stuck, broken. */
    scanning(state) {
      const text = t(state === 'looking' ? 'scan' : `scan.${state}`);
      if (lcd.textContent !== text) lcd.textContent = text;
    },
    /** A code was read: the window flashes and the device jumps. */
    found(code) { lcd.textContent = code; device.classList.add('found'); body.land(0.5); bao.setMood('wow'); bao.land(0.8); },
    /** Shows the switch for the phone's light, when it has one. */
    light(onSwitch) {
      torch?.remove();
      let on = false;
      torch = roundButton(t('light'), 'light', () => { on = !on; torch.setAttribute('aria-pressed', String(on)); onSwitch(on); });
      torch.classList.add('torch');
      torch.setAttribute('aria-pressed', 'false');
      lens.append(torch);
    },
    cameraOff() {
      device.classList.add('no-camera');
      lcd.textContent = t('camera.off');
      lens.replaceChildren(h('div', {}, h('p', {}, t('camera.why')), button(t('camera.on'), onCamera)));
    },
  };
}
