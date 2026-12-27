// Makes any flat drawing behave like jelly. A net of springs lies over it. Push
// the net and every point of the drawing moves along, wobbles and comes back.
import { isCalm, move } from './loop.js';

const SVG = 'http://www.w3.org/2000/svg';
const STEP = 1 / 120;

// --- Drawings --------------------------------------------------------------------------

/** Outlines used by the drawings. All of them are made of absolute M, L, H, V, C and Z. */
export function round(x, y, w, h, r = Math.min(w, h) / 2) {
  const k = Math.min(r, w / 2, h / 2);
  const c = k * 0.45;
  return `M${x + k} ${y}H${x + w - k}C${x + w - c} ${y} ${x + w} ${y + c} ${x + w} ${y + k}V${y + h - k}C${x + w} ${y + h - c} ${x + w - c} ${y + h} ${x + w - k} ${y + h}H${x + k}C${x + c} ${y + h} ${x} ${y + h - c} ${x} ${y + h - k}V${y + k}C${x} ${y + c} ${x + c} ${y} ${x + k} ${y}Z`;
}
export const oval = (cx, cy, rx, ry = rx) => { const [a, b] = [rx * 0.5523, ry * 0.5523]; return `M${cx - rx} ${cy}C${cx - rx} ${cy - b} ${cx - a} ${cy - ry} ${cx} ${cy - ry}C${cx + a} ${cy - ry} ${cx + rx} ${cy - b} ${cx + rx} ${cy}C${cx + rx} ${cy + b} ${cx + a} ${cy + ry} ${cx} ${cy + ry}C${cx - a} ${cy + ry} ${cx - rx} ${cy + b} ${cx - rx} ${cy}Z`; };

/** The points along an outline, close enough together to bend: [{ points: [x, y, x, y, …], closed }]. */
export function flatten(d, gap = 3) {
  const parts = [];
  let part;
  let [x, y] = [0, 0];
  const line = (toX, toY) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - x, toY - y) / gap));
    for (let i = 1; i <= steps; i += 1) part.points.push(x + ((toX - x) * i) / steps, y + ((toY - y) * i) / steps);
    [x, y] = [toX, toY];
  };
  for (const [, command, rest] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
    const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);
    if (command === 'M') { [x, y] = n; part = { points: [x, y], closed: false }; parts.push(part); for (let i = 2; i < n.length; i += 2) line(n[i], n[i + 1]); }
    else if (command === 'L') for (let i = 0; i < n.length; i += 2) line(n[i], n[i + 1]);
    else if (command === 'H') for (const to of n) line(to, y);
    else if (command === 'V') for (const to of n) line(x, to);
    else if (command === 'Z') part.closed = true;
    else for (let i = 0; i < n.length; i += 6) {
      const [ax, ay, bx, by, cx, cy] = n.slice(i, i + 6);
      const long = Math.hypot(ax - x, ay - y) + Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by);
      const steps = Math.max(2, Math.ceil(long / gap));
      const [fromX, fromY] = [x, y];
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        const u = 1 - t;
        part.points.push(u ** 3 * fromX + 3 * u * u * t * ax + 3 * u * t * t * bx + t ** 3 * cx, u ** 3 * fromY + 3 * u * u * t * ay + 3 * u * t * t * by + t ** 3 * cy);
      }
      [x, y] = [cx, cy];
    }
  }
  return parts;
}

// --- The net of springs ---------------------------------------------------------------------

/** A jelly of `w` by `h`. `soft` above 1 wobbles longer. */
export function createJelly(w, h, { across = 4, down = 4, soft = 1 } = {}) {
  const count = across * down;
  const [x, y, vx, vy, wantX, wantY] = Array.from({ length: 6 }, () => new Float32Array(count));
  const homeX = Float32Array.from({ length: count }, (_, i) => ((i % across) / (across - 1)) * w);
  const homeY = Float32Array.from({ length: count }, (_, i) => (Math.floor(i / across) / (down - 1)) * h);
  const [stiff, damp, pull] = [230 / soft, 8.5 / soft, 190];
  const size = Math.min(w, h);
  let left = 0;

  const each = (px, py, reach, act) => {
    for (let i = 0; i < count; i += 1) {
      const [dx, dy] = [homeX[i] - px, homeY[i] - py];
      const far = Math.hypot(dx, dy);
      act(i, far > 0.01 ? dx / far : 0, far > 0.01 ? dy / far : 0, Math.exp(-((far / reach) ** 2)));
    }
  };

  function tick() {
    for (let i = 0; i < count; i += 1) {
      const [col, row] = [i % across, Math.floor(i / across)];
      let [ax, ay, near] = [0, 0, 0];
      const lean = (j) => { ax += x[j] - x[i]; ay += y[j] - y[i]; near += 1; };
      if (col) lean(i - 1);
      if (col < across - 1) lean(i + 1);
      if (row) lean(i - across);
      if (row < down - 1) lean(i + across);
      vx[i] += ((wantX[i] - x[i]) * stiff + (ax / near) * pull - vx[i] * damp) * STEP;
      vy[i] += ((wantY[i] - y[i]) * stiff + (ay / near) * pull - vy[i] * damp) * STEP;
    }
    for (let i = 0; i < count; i += 1) { x[i] += vx[i] * STEP; y[i] += vy[i] * STEP; }
  }

  return {
    w, h,
    /** A finger at this place: the jelly gives way around it. */
    press(px, py) { each(px, py, size * 0.8, (i, ux, uy, near) => { wantX[i] = ux * near * size * 0.13; wantY[i] = uy * near * size * 0.13 + near * size * 0.06; }); },
    /** The finger is gone: it springs back, and past where it was. */
    release(px, py) {
      wantX.fill(0);
      wantY.fill(0);
      each(px, py, size * 0.9, (i, ux, uy, near) => { vx[i] -= ux * near * size * 1.6; vy[i] -= uy * near * size * 1.6 + near * size * 1.4; });
    },
    /** A push in one direction. */
    push(px, py, fx, fy, reach = size) { each(px, py, reach, (i, ux, uy, near) => { vx[i] += fx * near; vy[i] += fy * near; }); },
    /** Everything leans one way, more so at the top. For things that are dragged or carried by a wave. */
    sway(fx, fy) { for (let i = 0; i < count; i += 1) { const high = 1 - homeY[i] / h; vx[i] += fx * (0.35 + high); vy[i] += fy * (0.35 + high); } },
    /** Squeezed flat and let go, as when something lands. */
    land(force = 1) { for (let i = 0; i < count; i += 1) { vy[i] += (1 - homeY[i] / h) * h * 3.4 * force; vx[i] += (homeX[i] / w - 0.5) * w * 2.6 * force; } },
    /** Moves on. False when it has come to rest. */
    step(passed) {
      left += passed;
      while (left >= STEP) { tick(); left -= STEP; }
      let energy = 0;
      for (let i = 0; i < count; i += 1) energy += Math.abs(vx[i]) + Math.abs(vy[i]) + Math.abs(x[i] - wantX[i]) + Math.abs(y[i] - wantY[i]);
      return energy > count * 0.12;
    },
    /** Where a point of the drawing is now. */
    at(px, py, out) {
      const u = Math.max(0, Math.min(0.9999, px / w)) * (across - 1);
      const v = Math.max(0, Math.min(0.9999, py / h)) * (down - 1);
      const [col, row] = [Math.floor(u), Math.floor(v)];
      const [fu, fv] = [u - col, v - row];
      const i = row * across + col;
      const mix = (list) => (list[i] * (1 - fu) + list[i + 1] * fu) * (1 - fv) + (list[i + across] * (1 - fu) + list[i + across + 1] * fu) * fv;
      out[0] = px + mix(x);
      out[1] = py + mix(y);
      return out;
    },
    /** The same movement as a CSS transform, for the words on it. */
    matrix() {
      const mean = (list, wanted) => { let [sum, n] = [0, 0]; for (let i = 0; i < count; i += 1) if (wanted(i)) { sum += list[i]; n += 1; } return sum / n; };
      const [isLeft, isRight, isTop, isBottom] = [(i) => i % across === 0, (i) => i % across === across - 1, (i) => i < across, (i) => i >= count - across];
      const all = () => true;
      return `matrix(${[1 + (mean(x, isRight) - mean(x, isLeft)) / w, (mean(y, isRight) - mean(y, isLeft)) / w, (mean(x, isBottom) - mean(x, isTop)) / h, 1 + (mean(y, isBottom) - mean(y, isTop)) / h, mean(x, all), mean(y, all)].map((value) => value.toFixed(4)).join()})`;
    },
  };
}

const spot = [0, 0];
/** An outline as it looks on the jelly now. */
export function bend(parts, jelly) {
  let d = '';
  for (const { points, closed } of parts) {
    for (let i = 0; i < points.length; i += 2) {
      jelly.at(points[i], points[i + 1], spot);
      d += `${i ? 'L' : 'M'}${spot[0].toFixed(1)} ${spot[1].toFixed(1)}`;
    }
    if (closed) d += 'Z';
  }
  return d;
}

// --- On the page --------------------------------------------------------------------------------------

/**
 * Puts a drawing behind an element and makes both wobble. `draw(w, h)` gives the
 * layers: [{ d, fill, line, width, part }]. `part` names a layer that can be moved.
 * Give `view: [w, h]` for a drawing with its own size.
 */
export function wobbly(node, draw, { view, soft = 1, gap } = {}) {
  const skin = document.createElementNS(SVG, 'svg');
  skin.setAttribute('class', 'skin');
  skin.setAttribute('aria-hidden', 'true');
  node.prepend(skin);
  node.classList.add('jelly');
  let jelly;
  let layers = [];
  let scale = 1;
  let stop;

  function show() {
    for (const { path, parts } of layers) path.setAttribute('d', bend(parts, jelly));
    const shape = jelly.matrix();
    for (const label of node.querySelectorAll(':scope > .on')) label.style.transform = shape;
  }
  function start() {
    if (!jelly || isCalm()) return;
    stop ??= move((passed) => {
      const goes = node.isConnected && jelly.step(passed);
      show();
      if (goes) return true;
      stop = undefined;
      return false;
    });
  }
  function build() {
    const box = [node.offsetWidth, node.offsetHeight];
    const [w, h] = view ?? box;
    if (!w || !h) return;
    scale = view ? box[0] / w : 1;
    if (jelly && jelly.w === w && jelly.h === h && layers.length) return;
    jelly = createJelly(w, h, { soft });
    skin.setAttribute('viewBox', `0 0 ${w} ${h}`);
    layers = draw(w, h).map(({ d, fill = 'none', line, width, part }) => {
      const path = document.createElementNS(SVG, 'path');
      path.style.fill = fill;
      if (line) { path.style.stroke = line; path.style.strokeWidth = width; path.style.strokeLinecap = 'round'; path.style.strokeLinejoin = 'round'; }
      if (part) path.setAttribute('class', `part ${part}`);
      return { path, parts: flatten(d, gap) };
    });
    skin.replaceChildren(...layers.map(({ path }) => path));
    show();
  }

  const place = (event) => { const box = node.getBoundingClientRect(); return [(event.clientX - box.left) / (box.width / node.offsetWidth || 1) / scale, (event.clientY - box.top) / (box.height / node.offsetHeight || 1) / scale]; };
  let held;
  const letGo = () => { if (held) { jelly?.release(...held); held = undefined; start(); } };
  node.addEventListener('pointerdown', (event) => { if (!jelly) return; held = place(event); jelly.press(...held); start(); });
  node.addEventListener('pointermove', (event) => { if (held) { held = place(event); jelly.press(...held); start(); } });
  for (const kind of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(kind, letGo);
  node.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse' && jelly && !held) { const [x, y] = place(event); jelly.push(x, y, (jelly.w / 2 - x) * 1.2, (jelly.h / 2 - y) * 1.6); start(); } });
  node.addEventListener('keydown', (event) => { if ((event.key === 'Enter' || event.key === ' ') && jelly && !held) { held = [jelly.w / 2, jelly.h / 2]; jelly.press(...held); start(); } });
  node.addEventListener('keyup', letGo);
  node.addEventListener('blur', letGo);
  new ResizeObserver(build).observe(node);

  return {
    skin,
    get jelly() { return jelly; },
    get scale() { return scale; },
    start,
    /** A little wobble without being touched. */
    nudge(force = 1) { if (jelly) { jelly.push(jelly.w * (0.2 + Math.random() * 0.6), jelly.h * 0.3, (Math.random() - 0.5) * jelly.w * force, -jelly.h * 0.7 * force); start(); } },
    land(force) { if (jelly) { jelly.land(force); start(); } },
    sway(fx, fy) { if (jelly) { jelly.sway(fx, fy); start(); } },
  };
}
