// The blue tea. At home it is a low pond, and the lower row of things stands in
// it. An answer pours its colour in, and it rises over the whole screen. On all
// other pages it is gone. When nothing in it can be seen moving, it rests.
import { createFloaters } from './floaters.js';
import { isCalm, move, spring } from './loop.js';
import { SNACKS } from './things.js';

const COLUMNS = 36;
/** How high the tea stands on each kind of screen, as a part of the screen. At home the lower row says it exactly. */
export const LEVELS = { home: 0.14, page: -0.08, work: 0.1, answer: 1.1 };

export function createTea(canvas) {
  const pen = canvas.getContext('2d');
  const style = getComputedStyle(document.documentElement);
  const paint = Object.fromEntries(['tea', 'light', 'milk', 'ink', 'hot', 'deep', 'air', 'halal', 'halal-2', 'doubtful', 'doubtful-2', 'haram', 'haram-2'].map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
  const tones = { tea: [paint.tea, paint.light], halal: [paint.halal, paint['halal-2']], doubtful: [paint.doubtful, paint['doubtful-2']], haram: [paint.haram, paint['haram-2']] };
  const shapes = SNACKS.map((layers) => layers.map(([d, tone, line]) => ({ path: new Path2D(d), tone, line })));

  let [w, h, sharp] = [0, 0, 1];
  const y = new Float32Array(COLUMNS + 1);
  const v = new Float32Array(COLUMNS + 1);
  const level = spring(LEVELS.page, { stiff: 46, damp: 11 });
  const floaters = createFloaters();
  let [now, next] = ['tea', undefined];
  let flood = null; // the new colour spreading from where it was dropped
  let drops = [];
  let base = 0; // the level at which the snacks have their places. They come and go with the tea
  let sunk = -1; // how far they have gone down, once they are to leave
  let stop;

  function resize() {
    [w, h, sharp] = [window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1)];
    canvas.width = Math.round(w * sharp);
    canvas.height = Math.round(h * sharp);
    draw(0);
  }

  /** How high the surface is at this place of the screen. */
  function heightAt(x, time = 0, back = 0) {
    const at = Math.max(0, Math.min(COLUMNS - 0.001, (x / w) * COLUMNS));
    const i = Math.floor(at);
    const swell = isCalm() ? 0 : Math.sin(x * 0.013 + time * (0.9 - back * 0.25) + back * 2) * 3.5 + Math.sin(x * 0.027 - time * 0.6 + back) * 1.5;
    return h * (1 - level.at) + (y[i] * (1 - (at - i)) + y[i + 1] * (at - i)) * (back ? 0.6 : 1) + swell - back * 8;
  }

  /** Something falls in: a wave to both sides and a few drops. */
  function splash(x, force = 1) {
    if (isCalm()) return;
    const middle = (x / w) * COLUMNS;
    for (let i = 0; i <= COLUMNS; i += 1) v[i] += Math.exp(-(((i - middle) / 2.6) ** 2)) * 230 * force;
    const top = heightAt(x);
    for (let i = 0; i < Math.round(3 + force * 3); i += 1) drops.push({ x: x + (Math.random() - 0.5) * 30, y: top, vx: (Math.random() - 0.5) * 200, vy: -(150 + Math.random() * 200) * Math.sqrt(force), r: 2.5 + Math.random() * 3.5 });
    start();
  }

  /** Moves everything on. False when nothing is left that anyone could see moving. */
  function live(passed, time) {
    for (const { x, force } of floaters.step(passed, time, { surface: (at) => heightAt(at, time), w, h })) splash(x, force);
    // The surface: every column hangs on a spring and pulls at its neighbours.
    for (let part = passed; part > 0; part -= 1 / 90) {
      const t = Math.min(part, 1 / 90);
      for (let i = 0; i <= COLUMNS; i += 1) v[i] += ((((y[i - 1] ?? y[i]) + (y[i + 1] ?? y[i])) / 2 - y[i]) * 800 - y[i] * 30 - v[i] * 2.8) * t;
      for (let i = 0; i <= COLUMNS; i += 1) y[i] += v[i] * t;
    }
    for (const drop of drops) { drop.vy += 1400 * passed; drop.x += drop.vx * passed; drop.y += drop.vy * passed; }
    drops = drops.filter((drop) => drop.vy < 0 || drop.y < Math.min(h + 10, heightAt(drop.x, time) + 10));
    if (flood) { flood.r += (420 + flood.r * 3.2) * passed; if (flood.r > Math.hypot(w, h) * 1.25) { now = next; next = undefined; flood = null; } }
    if (sunk >= 0 && (sunk += 600 * passed) > h * 0.2) { floaters.place([]); sunk = -1; }
    const goes = level.step(passed);
    return goes || sunk >= 0 || Boolean(flood) || drops.length > 0 || (level.at > -0.05 && level.at < 1.05);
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
    if (level.at < -0.05 && !drops.length) return;
    const [main, second] = tones[now];
    wave(time, 1);
    pen.fillStyle = second;
    pen.fill();
    wave(time, 0);
    pen.fillStyle = main;
    pen.fill();
    if (flood) {
      pen.save();
      pen.clip();
      pen.beginPath();
      for (let i = 0; i <= 96; i += 1) { const a = (i / 96) * Math.PI * 2; const r = flood.r * (1 + Math.sin(a * 3 + time * 3) * 0.07 + Math.sin(a * 5 - time * 2) * 0.05); pen.lineTo(flood.x + Math.cos(a) * r, flood.y + Math.sin(a) * r); }
      pen.fillStyle = tones[next][0];
      pen.fill();
      pen.restore();
    }
    pen.fillStyle = tones[flood ? next : now][0];
    for (const { x, y: at, r } of drops) { pen.beginPath(); pen.arc(x, at, r, 0, 7); pen.fill(); }
    const lower = Math.max(0, (base - level.at) * h) + Math.max(0, sunk);
    for (const { kind, x, y: at, r, turn } of floaters.all) {
      pen.save();
      pen.translate(x, at + lower);
      pen.rotate(turn);
      pen.scale(r / 24, r / 24);
      for (const { path, tone, line } of shapes[kind]) {
        if (line) { pen.lineWidth = line; pen.lineCap = 'round'; pen.strokeStyle = paint[tone]; pen.stroke(path); } else { pen.fillStyle = paint[tone]; pen.fill(path); }
      }
      pen.restore();
    }
  }

  function start() {
    if (isCalm()) { level.at = level.to; level.speed = 0; if (next) { now = next; next = undefined; flood = null; } drops = []; y.fill(0); v.fill(0); draw(0); return; }
    stop ??= move((passed, time) => {
      const goes = !isCalm() && live(passed, time);
      draw(isCalm() ? 0 : time);
      if (!goes) stop = undefined;
      return goes;
    });
  }

  window.addEventListener('resize', resize);
  resize();

  return {
    splash, start,
    /** Goes to a level, by name or as a part of the screen, and if asked to the colour of an answer, poured in at (x, y). */
    set({ level: name, tone = 'tea', x = w / 2, y: from = h * 0.6 }) {
      level.to = LEVELS[name] ?? name;
      if (tone !== (next ?? now)) { if (flood) now = next; next = tone; flood = { x, y: from, r: 10 }; }
      start();
    },
    /** Puts one snack at each of these places: [{ x, y, r }]. Without places they sink. */
    float(spots) {
      if (spots.length || isCalm()) { [base, sunk] = [level.to, -1]; floaters.place(spots, { calm: isCalm() }); } else if (floaters.all.length) sunk = Math.max(sunk, 0);
      start();
    },
    grab: (x, at) => floaters.grab(x, at),
    drag: (x, at) => floaters.drag(x, at),
    drop: () => floaters.drop(),
  };
}
