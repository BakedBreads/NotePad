// Bao, the mascot: a steamed bun a bit like a drop. The steam above him is a
// sign: "?" while he wonders, a tick for halal, a cross for haram. Together
// with the "?" he is the logo.
import { bend, createJelly, flatten, oval } from './jelly.js';
import { isCalm, move, spring } from './loop.js';

const SVG = 'http://www.w3.org/2000/svg';
export const VIEW = [160, 236];
const BUN = 98; // above this there is only steam

const BODY = 'M85 104C90 116 101 124 118 136C140 151 151 170 149 192C147 220 121 232 80 232C39 232 13 220 11 192C9 170 21 152 43 137C61 125 73 118 76 105C77 99 83 98 85 104Z';
const SHADE = 'M12 198C16 222 42 232 80 232C118 232 145 221 148 196C139 212 112 219 80 219C46 219 21 212 12 198Z';
const FOLDS = ['M80 118C70 130 56 137 45 151', 'M81 121C79 134 76 142 74 156', 'M84 118C95 130 107 138 117 153'];
// Each sign is two strokes with the same number of points, so one can turn into another.
const SIGNS = {
  ask: ['M52 40C48 6 112 2 112 38C112 62 82 58 81 86', 'M81 86L81 86.4'],
  yes: ['M46 46L72 74L118 16', 'M118 16L118 16.4'],
  no: ['M54 18L108 74', 'M108 18L54 74'],
  none: ['M80 90L80 90.4', 'M80 90L80 90.4'],
};
const MOUTHS = {
  happy: 'M64 190C68 203 92 203 96 190C88 193 72 193 64 190Z', calm: 'M68 192C73 198 87 198 92 192C87 195 73 195 68 192Z', hmm: 'M66 196C73 190 82 199 94 192C83 203 74 194 66 196Z',
  sad: 'M66 200C72 189 88 189 94 200C88 194 72 194 66 200Z', wow: 'M71 194C71 186 89 186 89 194C89 206 71 206 71 194Z', yum: 'M62 188C64 212 96 212 98 188C88 191 72 191 62 188Z',
};
const BROWS = { hmm: ['M48 158L66 155', 'M94 149L112 153'], sad: ['M47 160L66 152', 'M94 152L113 160'] };
const MOODS = { ask: { sign: 'ask', mouth: 'calm' }, think: { sign: 'ask', mouth: 'hmm', up: 1 }, halal: { sign: 'yes', mouth: 'happy', arms: 1 }, doubtful: { sign: 'ask', mouth: 'hmm', brow: 'hmm' }, haram: { sign: 'no', mouth: 'sad', brow: 'sad' }, talk: { sign: 'none', mouth: 'happy' }, eat: { sign: 'none', mouth: 'yum' }, wow: { sign: 'ask', mouth: 'wow' } };

/** `count` points along a line, evenly spread. */
function spread(d, count) {
  const line = flatten(d, 1).flatMap(({ points }) => points);
  const long = [0];
  for (let i = 2; i < line.length; i += 2) long.push(long.at(-1) + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]));
  return Array.from({ length: count }, (_, i) => {
    const want = (long.at(-1) * i) / (count - 1);
    const k = Math.max(1, long.findIndex((value) => value >= want));
    const part = (want - long[k - 1]) / (long[k] - long[k - 1] || 1);
    return [line[2 * k - 2] + (line[2 * k] - line[2 * k - 2]) * part, line[2 * k - 1] + (line[2 * k + 1] - line[2 * k - 1]) * part];
  });
}
const POINTS = 22;
const signs = Object.fromEntries(Object.entries(SIGNS).map(([name, lines]) => [name, lines.map((line) => spread(line, POINTS))]));

/** `size` is his width. Without one, the place he is put in decides. Where there is no room he comes without `steam`. */
export function createBao({ size, mood = 'ask', steam: steams = true } = {}) {
  const top = steams ? 0 : BUN;
  const node = document.createElementNS(SVG, 'svg');
  node.setAttribute('viewBox', `0 ${top} ${VIEW[0]} ${VIEW[1] - top}`);
  node.setAttribute('class', steams ? 'bao' : 'bao bun');
  node.setAttribute('aria-hidden', 'true');
  if (size) node.style.width = `${size}px`;
  const add = (parent, tag, attributes, name) => { const child = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(attributes)) child.setAttribute(key, value); if (name) child.setAttribute('class', name); parent.append(child); return child; };

  const steam = [0, 1].map(() => add(node, 'path', {}, 'steam'));
  const arms = [add(node, 'path', { d: oval(14, 186, 13, 17) }, 'milk arm'), add(node, 'path', { d: oval(146, 186, 13, 17) }, 'milk arm late')];
  const soft = [[BODY, 'milk'], [SHADE, 'foam'], ...FOLDS.map((d) => [d, 'fold'])].map(([d, name]) => ({ path: add(node, 'path', {}, name), parts: flatten(d, 6) }));
  const face = add(node, 'g', {}, 'face');
  add(face, 'path', { d: oval(38, 184, 11, 8) }, 'cheek');
  add(face, 'path', { d: oval(122, 184, 11, 8) }, 'cheek');
  const eyes = add(face, 'g', {}, 'eyes');
  for (const x of [58, 102]) { const eye = add(eyes, 'g', {}, 'eye'); add(eye, 'path', { d: oval(x, 173, 8.5, 11) }, 'ink'); add(eye, 'path', { d: oval(x + 3, 169, 3) }, 'milk'); }
  const brows = [add(face, 'path', { d: 'M48 156L66 156' }, 'brow'), add(face, 'path', { d: 'M94 156L112 156' }, 'brow')];
  const mouth = add(face, 'path', {}, 'ink');

  const jelly = createJelly(...VIEW, { across: 4, down: 6, soft: 1.3 });
  const look = [spring(0, { stiff: 120, damp: 15 }), spring(0, { stiff: 120, damp: 15 })];
  let sign = signs[MOODS[mood].sign].map((line) => line.map((point) => [...point, 0, 0])); // x, y and their speeds
  let goal = signs[MOODS[mood].sign];
  let now = mood;
  let stop;
  let talking = 0;

  function show(time, moved = true) {
    if (steams) sign.forEach((line, k) => steam[k].setAttribute('d', line.map(([x, y], i) => `${i ? 'L' : 'M'}${(x + Math.sin(time * 1.9 + i * 0.35 + k) * (isCalm() ? 0 : 1.8)).toFixed(1)} ${y.toFixed(1)}`).join('')));
    if (!moved) return;
    for (const { path, parts } of soft) path.setAttribute('d', bend(parts, jelly));
    const [mx, my] = jelly.at(80, 180, [0, 0]);
    face.setAttribute('transform', `translate(${(mx - 80 + look[0].at * 9).toFixed(2)} ${(my - 180 + look[1].at * 7).toFixed(2)})`);
    eyes.setAttribute('transform', `translate(${(look[0].at * 4).toFixed(2)} ${(look[1].at * 3).toFixed(2)})`);
  }
  function setMood(next) {
    now = MOODS[next] ? next : 'ask';
    const { sign: name, mouth: shape, brow, arms: up } = MOODS[now];
    goal = signs[name];
    mouth.setAttribute('d', MOUTHS[shape]);
    node.dataset.mood = now;
    brows.forEach((line, i) => { line.style.opacity = brow ? 1 : 0; line.setAttribute('d', BROWS[brow || 'hmm'][i]); });
    arms.forEach((arm, i) => { arm.style.transform = up ? `translateY(-34px) rotate(${i ? 24 : -24}deg)` : ''; });
    if (MOODS[now].up) look[1].to = -0.9;
    if (isCalm()) { sign = goal.map((line) => line.map((point) => [...point, 0, 0])); show(0); } else start();
  }
  /** Runs while something about him moves. Without steam he rests in between. */
  function start() {
    if (isCalm()) return;
    stop ??= move((passed, time) => {
      const moved = [jelly.step(passed), ...look.map((axis) => axis.step(passed))].some(Boolean);
      if (steams) for (let rest = passed; rest > 0; rest -= 1 / 120) {
        const part = Math.min(rest, 1 / 120);
        sign.forEach((line, k) => line.forEach((point, i) => { for (const axis of [0, 1]) { point[axis + 2] += ((goal[k][i][axis] - point[axis]) * 150 - point[axis + 2] * 12) * part; point[axis] += point[axis + 2] * part; } }));
      }
      if (talking) mouth.setAttribute('d', Math.sin(time * 17) > 0 ? MOUTHS.wow : MOUTHS.happy);
      show(time, moved);
      const goes = node.isConnected && (moved || steams || talking > 0);
      if (!goes) { show(time); stop = undefined; }
      return goes;
    });
  }
  setMood(mood);
  show(0);
  queueMicrotask(start);

  return {
    node, setMood,
    get mood() { return now; },
    /** Looks towards a place on the screen. */
    lookAt(x, y) { const box = node.getBoundingClientRect(); const [dx, dy] = [x - (box.left + box.width / 2), y - (box.top + box.height * (steams ? 0.75 : 0.55))]; const far = Math.hypot(dx, dy) || 1; const near = Math.min(1, far / 160); look[0].to = (dx / far) * near; look[1].to = (dy / far) * near; start(); },
    /** Looks straight ahead again. */
    lookBack() { look[0].to = 0; look[1].to = 0; start(); },
    talk(on) { talking = on ? 1 : 0; if (on) start(); else mouth.setAttribute('d', MOUTHS[MOODS[now].mouth]); },
    land(force) { jelly.land(force); start(); },
    poke(x, y) { const box = node.getBoundingClientRect(); const [px, py] = [((x - box.left) / box.width) * VIEW[0], top + ((y - box.top) / box.height) * (VIEW[1] - top)]; jelly.press(px, py); start(); setTimeout(() => { jelly.release(px, py); start(); }, 90); },
  };
}

/** The logo as a still picture, for places where nothing should move. */
export function logo() {
  const node = document.createElementNS(SVG, 'svg');
  node.setAttribute('viewBox', '0 0 160 236');
  node.setAttribute('class', 'bao still');
  node.setAttribute('aria-hidden', 'true');
  const layers = [[SIGNS.ask[0], 'steam'], [BODY, 'milk'], [SHADE, 'foam'], ...FOLDS.map((d) => [d, 'fold']), [oval(58, 176, 10, 13), 'ink'], [oval(102, 176, 10, 13), 'ink'], [oval(61, 171, 3.6), 'milk'], [oval(105, 171, 3.6), 'milk'], [oval(36, 192, 11, 8), 'cheek'], [oval(124, 192, 11, 8), 'cheek'], [MOUTHS.happy, 'ink']];
  for (const [d, name] of layers) { const path = document.createElementNS(SVG, 'path'); path.setAttribute('d', d); path.setAttribute('class', name); node.append(path); }
  return node;
}
