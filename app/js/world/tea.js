// The blue tea that everything floats in. It has a real surface: push it and
// the wave runs to both sides. An answer pours its colour into it and it rises.
import { SNACKS } from './things.js';
import { isCalm, move, spring } from './loop.js';

const COLUMNS = 44;
/** How high the tea stands on each kind of screen, as a part of the screen. */
export const LEVELS = { home: 0.47, page: 0.075, work: 0.14, answer: 1.12, low: -0.05, first: 0.1, city: 0.24 };

export function createTea(canvas) {
  const pen = canvas.getContext('2d');
  const style = getComputedStyle(document.documentElement);
  const colour = (name) => style.getPropertyValue(`--${name}`).trim();
  const paint = Object.fromEntries(['tea', 'light', 'foam', 'milk', 'ink', 'hot', 'deep', 'air', 'halal', 'halal-2', 'doubtful', 'doubtful-2', 'haram', 'haram-2'].map((name) => [name, colour(name)]));
  const tones = { tea: [paint.tea, paint.light], halal: [paint.halal, paint['halal-2']], doubtful: [paint.doubtful, paint['doubtful-2']], haram: [paint.haram, paint['haram-2']] };

  let [w, h, sharp] = [0, 0, 1];
  const y = new Float32Array(COLUMNS + 1);
  const v = new Float32Array(COLUMNS + 1);
  const level = spring(LEVELS.low, { stiff: 34, damp: 8 });
  let [now, next] = ['tea', undefined];
  let flood = null; // the new colour spreading from where it was dropped
  let drops = [];
  let bubbles = [];
  let snacks = [];
  let held = null;
  let stop;

  const shapes = SNACKS.map(({ r, layers }) => ({ r, layers: layers.map(([d, tone, line]) => ({ path: new Path2D(d), tone, line })) }));

  function resize() {
    [w, h, sharp] = [window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1)];
    canvas.width = Math.round(w * sharp);
    canvas.height = Math.round(h * sharp);
    if (isCalm()) draw(0);
  }

  const rest = () => h * (1 - level.at);
  /** How high the surface is at this place of the screen. */
  function heightAt(x, time = 0, back = 0) {
    const at = Math.max(0, Math.min(COLUMNS - 0.001, (x / w) * COLUMNS));
    const i = Math.floor(at);
    const swell = isCalm() ? 0 : Math.sin(x * 0.012 + time * (1.15 - back * 0.3) + back * 2) * 6 + Math.sin(x * 0.027 - time * 0.8 + back) * 3;
    return rest() + (y[i] * (1 - (at - i)) + y[i + 1] * (at - i)) * (back ? 0.6 : 1) + swell - back * 13;
  }

  function splash(x, force = 1) {
    if (isCalm()) return;
    const middle = (x / w) * COLUMNS;
    for (let i = 0; i <= COLUMNS; i += 1) v[i] += Math.exp(-(((i - middle) / 2.4) ** 2)) * 380 * force;
    const top = heightAt(x);
    for (let i = 0; i < Math.min(16, 5 + force * 7); i += 1) drops.push({ x: x + (Math.random() - 0.5) * 40, y: top, vx: (Math.random() - 0.5) * 330 * force, vy: -(160 + Math.random() * 380) * force, r: 3 + Math.random() * 8 });
    start();
  }

  /** Lets some snacks fall in, or takes them out. */
  function setSnacks(count) {
    while (snacks.length > count) snacks.pop();
    while (snacks.length < count) {
      const kind = (snacks.length * 4 + 1) % shapes.length;
      const size = 0.72 + ((snacks.length * 37) % 10) / 22;
      snacks.push({ kind, size, r: shapes[kind].r * size, x: ((snacks.length * 0.618 + 0.13) % 1) * w, y: isCalm() ? h * 0.9 : -60 - snacks.length * 90, vx: 0, vy: 0, turn: Math.random() * 6, spin: 0, depth: 0.12 + ((snacks.length * 0.381) % 1) * 0.8, wet: false });
    }
    start();
  }

  function live(passed, time) {
    const surface = rest();
    for (const it of snacks) {
      const top = heightAt(it.x, time);
      const wet = it.y > top;
      if (wet !== it.wet) { if (Math.abs(it.vy) > 130) splash(it.x, Math.min(0.9, Math.abs(it.vy) / 900)); it.wet = wet; }
      if (it === held?.it) {
        it.vx += ((held.x - it.x) * 260 - it.vx * 20) * passed;
        it.vy += ((held.y - it.y) * 260 - it.vy * 20) * passed;
      } else if (wet) {
        const bed = surface + (h - surface) * it.depth;
        it.vy += ((bed - it.y) * 1.9 - it.vy * 1.7) * passed;
        it.vx += (Math.sin(time * 0.35 + it.depth * 20) * 16 - it.vx * 1.1) * passed;
        it.spin += (Math.sin(time * 0.5 + it.depth * 9) * 0.35 - it.spin) * passed;
      } else it.vy += 1500 * passed;
      it.x += it.vx * passed;
      it.y += it.vy * passed;
      it.turn += it.spin * passed;
      if (it.x < it.r) { it.x = it.r; it.vx = Math.abs(it.vx) * 0.7; it.spin += 1; }
      if (it.x > w - it.r) { it.x = w - it.r; it.vx = -Math.abs(it.vx) * 0.7; it.spin -= 1; }
      if (it.y > h - it.r && it !== held?.it) { it.y = h - it.r; it.vy = -Math.abs(it.vy) * 0.5; }
      if (it.y < it.r && it.vy < 0) it.vy *= -0.6;
    }
    for (let i = 0; i < snacks.length; i += 1) for (let k = i + 1; k < snacks.length; k += 1) {
      const [a, b] = [snacks[i], snacks[k]];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const far = Math.hypot(dx, dy) || 1;
      const over = a.r + b.r - far;
      if (over <= 0) continue;
      const [ux, uy] = [dx / far, dy / far];
      const hit = Math.max(0, (a.vx - b.vx) * ux + (a.vy - b.vy) * uy) * 0.8 + over * 6;
      for (const [it, way] of [[a, -1], [b, 1]]) if (it !== held?.it) { it.x += ux * over * 0.5 * way; it.y += uy * over * 0.5 * way; it.vx += ux * hit * 0.5 * way; it.vy += uy * hit * 0.5 * way; it.spin += way * 0.6; }
    }
    // The surface: every column hangs on a spring and pulls at its neighbours.
    for (let part = passed; part > 0; part -= 1 / 90) {
      const t = Math.min(part, 1 / 90);
      for (let i = 0; i <= COLUMNS; i += 1) v[i] += ((((y[i - 1] ?? y[i]) + (y[i + 1] ?? y[i])) / 2 - y[i]) * 900 - y[i] * 26 - v[i] * 2.1) * t;
      for (let i = 0; i <= COLUMNS; i += 1) y[i] += v[i] * t;
    }
    for (const drop of drops) { drop.vy += 1400 * passed; drop.x += drop.vx * passed; drop.y += drop.vy * passed; }
    drops = drops.filter((drop) => drop.y < heightAt(drop.x, time) + 20 || drop.vy < 0);
    if (bubbles.length < 7 && level.at > 0.12 && Math.random() < passed * 1.6) bubbles.push({ x: Math.random() * w, y: h + 10, r: 3 + Math.random() * 7, way: Math.random() * 6 });
    for (const bubble of bubbles) { bubble.y -= (38 + bubble.r * 5) * passed; bubble.x += Math.sin(time * 2 + bubble.way) * 12 * passed; }
    bubbles = bubbles.filter((bubble) => bubble.y > heightAt(bubble.x, time) + bubble.r);
    if (flood) { flood.r += (420 + flood.r * 3.2) * passed; if (flood.r > Math.hypot(w, h) * 1.25) { now = next; next = undefined; flood = null; } }
    level.step(passed);
  }

  function wave(time, back) {
    pen.beginPath();
    pen.moveTo(-4, h + 4);
    for (let x = -4; x <= w + 12; x += 8) pen.lineTo(x, heightAt(x, time, back));
    pen.lineTo(w + 12, h + 4);
    pen.closePath();
  }

  function draw(time) {
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.clearRect(0, 0, w, h);
    const [main, second] = tones[now];
    wave(time, 1);
    pen.fillStyle = second;
    pen.fill();
    wave(time, 0);
    pen.fillStyle = main;
    pen.fill();
    pen.save();
    if (flood) {
      wave(time, 0);
      pen.clip();
      pen.beginPath();
      for (let i = 0; i <= 96; i += 1) { const a = (i / 96) * Math.PI * 2; const r = flood.r * (1 + Math.sin(a * 3 + time * 3) * 0.07 + Math.sin(a * 5 - time * 2) * 0.05); pen.lineTo(flood.x + Math.cos(a) * r, flood.y + Math.sin(a) * r); }
      pen.fillStyle = tones[next][0];
      pen.fill();
    }
    pen.restore();
    const tone = flood ? tones[next] : tones[now];
    pen.fillStyle = tone[1];
    for (const { x, y: at, r } of bubbles) { pen.beginPath(); pen.arc(x, at, r, 0, 7); pen.fill(); }
    pen.fillStyle = tone[0];
    for (const { x, y: at, r } of drops) { pen.beginPath(); pen.arc(x, at, r, 0, 7); pen.fill(); }
    for (const it of snacks) {
      pen.save();
      pen.translate(it.x, it.y);
      pen.rotate(it.turn);
      const pull = Math.min(0.22, Math.hypot(it.vx, it.vy) / 4200);
      pen.scale(it.size * (1 + pull), it.size * (1 - pull));
      for (const { path, tone: name, line } of shapes[it.kind].layers) {
        if (line) { pen.lineWidth = line; pen.lineCap = 'round'; pen.lineJoin = 'round'; pen.strokeStyle = paint[name]; pen.stroke(path); } else { pen.fillStyle = paint[name]; pen.fill(path); }
      }
      pen.restore();
    }
  }

  function start() {
    if (isCalm()) { level.at = level.to; if (next) { now = next; next = undefined; flood = null; } drops = []; bubbles = []; draw(0); return; }
    stop ??= move((passed, time) => { live(passed, time); draw(time); return true; });
  }

  window.addEventListener('resize', resize);
  resize();

  return {
    heightAt: (x) => heightAt(x, performance.now() / 1000),
    splash, setSnacks,
    /** Goes to a level from LEVELS and, if asked, to the colour of an answer, poured in at (x, y). */
    set({ level: name, tone = 'tea', x = w / 2, y: from = h * 0.6 }) {
      level.to = LEVELS[name] ?? name;
      if (tone !== (next ?? now)) { if (flood) now = next; next = tone; flood = { x, y: from, r: 10 }; }
      if (!isCalm()) for (let i = 0; i <= COLUMNS; i += 1) v[i] += (Math.random() - 0.5) * 60;
      start();
    },
    jump(name) { level.at = LEVELS[name]; level.to = level.at; start(); },
    /** Takes hold of a snack at this place, if there is one. */
    grab(x, at) { const it = [...snacks].reverse().find((snack) => Math.hypot(snack.x - x, snack.y - at) < snack.r + 12); held = it ? { it, x, y: at } : null; return Boolean(it); },
    drag(x, at) { if (held) { held.x = x; held.y = at; } },
    drop() { if (held) { held.it.vx *= 1.5; held.it.vy *= 1.5; held.it.spin += held.it.vx / 90; } held = null; },
    start, resize,
  };
}
