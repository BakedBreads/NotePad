// Finds lines of print in a picture and reads them, with two small AI models
// that run on the phone (PP-OCRv6 by PaddlePaddle): one marks where print is,
// the other turns one line at a time into letters. There is one of those for
// each alphabet.
import { ALPHABETS } from './alphabets.js';

const LONGEST = 1600; // the picture is searched at this size, but read at full size
const PRINT = 0.2; // chance above which a dot counts as print
const KEEP = 0.4; // average chance a group of dots needs to count as a line
const GROW = 1.4; // the first model marks the middle of the letters, so lines are widened by this much
const TALL = 48; // the reading model wants lines of this height
const SURE = 0.75; // an E-number digit needs this much certainty
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];

/** The picture and ever smaller copies of it, so that large letters shrink without losing strokes. */
function smaller(picture) {
  const sizes = [picture];
  while (sizes.length < 6 && Math.min(sizes.at(-1).width, sizes.at(-1).height) > 64) {
    const { data, width, height } = sizes.at(-1);
    const [w, h] = [width >> 1, height >> 1];
    const half = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) for (let colour = 0; colour < 3; colour += 1) {
      const from = (y * 2 * width + x * 2) * 4 + colour;
      half[(y * w + x) * 4 + colour] = (data[from] + data[from + 4] + data[from + width * 4] + data[from + width * 4 + 4] + 2) >> 2;
    }
    sizes.push({ data: half, width: w, height: h });
  }
  return sizes;
}

/**
 * Copies part of the picture into `target`, the way the models want it: blue,
 * green and red one after the other. `column(i)` says where a column of dots
 * starts and how it runs: [x, y, step right, step down].
 */
function copy(sizes, column, step, width, height, target, stride, scale) {
  const level = Math.min(sizes.length - 1, Math.max(0, Math.floor(Math.log2(Math.max(1, step * 1.0001)))));
  const { data, width: w, height: h } = sizes[level];
  const k = 1 / 2 ** level;
  const row = w * 4;
  for (let i = 0; i < width; i += 1) {
    const [x, y, dx, dy] = column(i);
    for (let j = 0; j < height; j += 1) {
      const px = Math.min(w - 1.001, Math.max(0, (x + (j + 0.5) * dx) * k - 0.5));
      const py = Math.min(h - 1.001, Math.max(0, (y + (j + 0.5) * dy) * k - 0.5));
      const [left, top] = [px | 0, py | 0];
      const [a, b] = [px - left, py - top];
      const at = (top * w + left) * 4;
      for (let colour = 0; colour < 3; colour += 1) {
        const p = at + 2 - colour;
        const value = (data[p] * (1 - a) + data[p + 4] * a) * (1 - b) + (data[p + row] * (1 - a) + data[p + row + 4] * a) * b;
        target[(colour * height + j) * stride + i] = scale(value / 255, colour);
      }
    }
  }
}

/** The outline of a group of dots, as a polygon. */
function outline(points) {
  points.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (list) => {
    const kept = [];
    for (const [x, y] of list) {
      while (kept.length > 1 && (kept.at(-1)[0] - kept.at(-2)[0]) * (y - kept.at(-2)[1]) <= (kept.at(-1)[1] - kept.at(-2)[1]) * (x - kept.at(-2)[0])) kept.pop();
      kept.push([x, y]);
    }
    return kept.slice(0, -1);
  };
  return [...half(points), ...half([...points].reverse())];
}

/** The smallest slanted box around a group of dots. */
function boxAround(points) {
  const edge = outline(points);
  let best;
  edge.forEach(([x1, y1], i) => {
    const [x2, y2] = edge[(i + 1) % edge.length];
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (!length) return;
    const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
    const along = edge.map(([x, y]) => x * ux + y * uy);
    const across = edge.map(([x, y]) => y * ux - x * uy);
    const [a0, a1, b0, b1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
    const [w, h] = [a1 - a0 + 1, b1 - b0 + 1];
    if (best && w * h >= best.w * best.h) return;
    const [a, b] = [(a0 + a1) / 2, (b0 + b1) / 2];
    best = { cx: a * ux - b * uy, cy: a * uy + b * ux, ux, uy, w, h };
  });
  return best;
}

/** The same line, read from its other end. */
const reversed = (line) => ({ ...line, ux: -line.ux, uy: -line.uy, bend: -line.bend });

/** Solves a small set of equations, for the curve through the middle of a line. */
function solve(rows) {
  for (let i = 0; i < 3; i += 1) {
    const best = [0, 1, 2].slice(i).sort((a, b) => Math.abs(rows[b][i]) - Math.abs(rows[a][i]))[0];
    [rows[i], rows[best]] = [rows[best], rows[i]];
    if (Math.abs(rows[i][i]) < 1e-9) return [0, 0, 0];
    for (let j = 0; j < 3; j += 1) if (j !== i) { const factor = rows[j][i] / rows[i][i]; rows[j] = rows[j].map((value, k) => value - factor * rows[i][k]); }
  }
  return rows.map((row, i) => row[3] / row[i]);
}

/**
 * Follows the middle of a group of dots from one end to the other. Print on a
 * bottle bends, so the middle is a curve: `bend` times the distance squared.
 */
function follow(dots, width, box) {
  let { cx, cy, ux, uy, w, h } = box;
  if (h > w) { [ux, uy] = [-uy, ux]; [w, h] = [h, w]; }
  const STEP = 4;
  const strips = Array.from({ length: Math.floor(w / STEP) + 2 }, () => [0, 0]); // dots, and the sum of their heights
  for (const dot of dots) {
    const x = dot % width - cx;
    const y = Math.floor(dot / width) - cy;
    const strip = strips[Math.max(0, Math.floor((x * ux + y * uy + w / 2) / STEP))];
    if (strip) { strip[0] += 1; strip[1] += y * ux - x * uy; }
  }
  const filled = strips.map(([count, sum], i) => ({ at: ((i + 0.5) * STEP - w / 2) / (w / 2), count, middle: sum / count })).filter(({ count }) => count);
  const thick = filled.map(({ count }) => count / STEP).sort((a, b) => a - b)[filled.length >> 1];
  if (w < thick * 5) return { cx, cy, ux, uy, w, h, bend: 0 };
  const total = (power, value) => filled.reduce((sum, strip) => sum + strip.count * strip.at ** power * value(strip), 0);
  const one = () => 1;
  const middle = ({ middle: value }) => value;
  const [p, q, r] = solve([0, 1, 2].map((i) => [total(i, one), total(i + 1, one), total(i + 2, one), total(i, middle)]));
  const lean = q / (w / 2);
  const long = Math.hypot(1, lean);
  return { cx: cx - uy * p, cy: cy + ux * p, ux: (ux - uy * lean) / long, uy: (uy + ux * lean) / long, w: w * long, h: Math.min(h, thick) / long, bend: r / (w / 2) ** 2 / long ** 3 };
}

/** Groups of dots that touch each other, as one line each. */
function groupsIn(chance, width, height) {
  const seen = new Uint8Array(width * height);
  const dots = new Int32Array(width * height);
  const groups = [];
  for (let start = 0; start < seen.length; start += 1) {
    if (seen[start] || chance[start] <= PRINT) continue;
    let size = 0;
    let sum = 0;
    const ends = new Map(); // for each row, its first and last dot
    dots[size++] = start;
    seen[start] = 1;
    for (let next = 0; next < size; next += 1) {
      const dot = dots[next];
      const x = dot % width;
      const y = (dot - x) / width;
      sum += chance[dot];
      const row = ends.get(y);
      if (!row) ends.set(y, [x, x]);
      else { row[0] = Math.min(row[0], x); row[1] = Math.max(row[1], x); }
      for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j += 1) for (let i = Math.max(0, x - 1); i <= Math.min(width - 1, x + 1); i += 1) {
        const other = j * width + i;
        if (!seen[other] && chance[other] > PRINT) { seen[other] = 1; dots[size++] = other; }
      }
    }
    if (size < 12 || sum / size < KEEP) continue;
    const box = boxAround([...ends].flatMap(([y, [from, to]]) => (from === to ? [[from, y]] : [[from, y], [to, y]])));
    if (box && Math.min(box.w, box.h) >= 3) groups.push(follow(dots.subarray(0, size), width, box));
  }
  return groups;
}

/** Where the lines of print are, in dots of the full picture. All of them point the same way. */
async function findLines(sizes, find) {
  const { width, height } = sizes[0];
  const longest = Math.max(width, height);
  const zoom = Math.min(LONGEST, Math.max(640, longest)) / longest;
  const [w, h] = [width, height].map((side) => Math.max(32, Math.round((side * zoom) / 32) * 32));
  const input = new Float32Array(3 * w * h);
  const [kx, ky] = [width / w, height / h];
  copy(sizes, (i) => [(i + 0.5) * kx, 0, 0, ky], ky, w, h, input, w, (value, colour) => (value - MEAN[colour]) / SPREAD[colour]);
  const lines = groupsIn(await find(input, [1, 3, h, w]), w, h).map(({ cx, cy, ux, uy, w: long, h: thick, bend }) => {
    const more = (long * thick * GROW) / (long + thick);
    const [along, across] = [Math.hypot(ux * kx, uy * ky), Math.hypot(uy * kx, ux * ky)];
    return { cx: (cx + 0.5) * kx, cy: (cy + 0.5) * ky, ux, uy, w: (long + more) * along, h: (thick + more) * across, bend: (bend * across) / along ** 2 };
  });
  // The direction of the long lines. A short "3%" can be taller than it is wide.
  let [x, y] = [0, 0];
  for (const line of lines) { const weight = line.w * Math.min(4, Math.max(0, line.w / line.h - 1)); x += (line.ux ** 2 - line.uy ** 2) * weight; y += 2 * line.ux * line.uy * weight; }
  const turn = Math.atan2(y, x) / 2; // from -90 to 90 degrees
  const [tx, ty] = [Math.cos(turn), Math.sin(turn)];
  for (const line of lines) {
    if (Math.abs(line.ux * tx + line.uy * ty) < 0.7) { [line.ux, line.uy] = [-line.uy, line.ux]; [line.w, line.h] = [line.h, line.w]; line.bend = 0; }
    if (line.ux * tx + line.uy * ty < 0) Object.assign(line, reversed(line));
  }
  return lines;
}

const FROM_RIGHT = /[\u0590-\u08ff]/;
const MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '«': '»', '»': '«' };
/** The model reads from left to right. Arabic runs the other way, but the numbers in it do not. */
const inReadingOrder = (text) => (FROM_RIGHT.test(text) ? (text.match(/[A-Za-z0-9.*/%+:-]+|[^]/gu) ?? []).reverse().map((part) => MIRROR[part] ?? part).join('') : text);

/** Reads one line. `score` is how sure the model is, from 0 to 1. */
async function readLine(sizes, line, { read, letters }) {
  const step = line.h / TALL;
  const width = Math.max(16, Math.min(3200, Math.round(line.w / step)));
  const stride = Math.max(320, Math.ceil(width / 16) * 16);
  const input = new Float32Array(3 * TALL * stride);
  const { cx, cy, ux, uy, w, h, bend } = line;
  copy(sizes, (i) => {
    const along = ((i + 0.5) / width - 0.5) * w;
    const lean = 2 * bend * along;
    const long = Math.hypot(1, lean);
    const [dx, dy] = [(-uy - ux * lean) / long, (ux - uy * lean) / long]; // straight down from the line at this point
    const down = bend * along ** 2;
    return [cx + ux * along - uy * down - (dx * h) / 2, cy + uy * along + ux * down - (dy * h) / 2, dx * step, dy * step];
  }, step, width, TALL, input, stride, (value) => value * 2 - 1);
  const { data, dims: [, steps, size] } = await read(input, [1, 3, TALL, stride]);
  let text = '';
  const chances = []; // one for every UTF-16 unit of the text
  let last = 0;
  for (let i = 0; i < steps; i += 1) {
    let best = 0;
    for (let letter = 1; letter < size; letter += 1) if (data[i * size + letter] > data[i * size + best]) best = letter;
    if (best && best !== last) {
      const letter = letters[best - 1] ?? ' ';
      text += letter;
      for (let unit = 0; unit < letter.length; unit += 1) chances.push(data[i * size + best]);
    }
    last = best;
  }
  const score = chances.length ? chances.reduce((sum, chance) => sum + chance, 0) / chances.length : 0;
  // "E120" and "E129" are one stroke apart, so a digit that is hard to read is not guessed.
  const safe = text.replace(/(^|[^\p{L}\p{N}])((?:E|INS|SIN)[\s.-]?\d{3,4})/gu, (all, before, code, at) => before + code.replace(/\d/g, (digit, i) => (chances[at + before.length + i] < SURE ? '?' : digit)));
  return { ...line, text: inReadingOrder(safe).trim(), score };
}

const mean = (lines) => (lines.length ? lines.reduce((sum, line) => sum + line.score, 0) / lines.length : 0);
/** Which part of the letters belongs to an alphabet, from 0 to 1. */
function share(lines, { own }) {
  const letters = lines.flatMap((line) => line.text.match(/\p{L}/gu) ?? []);
  return letters.length ? letters.filter((letter) => own.test(letter)).length / letters.length : 0;
}

/**
 * Reads all print in a picture ({ data, width, height } with red, green, blue
 * and alpha). `find` runs the model that marks print, `alphabet(name)` hands
 * out a reading model and its letters. Latin comes first, or the Chinese and
 * Japanese model where that is likely, because it reads both. `likely` names
 * other alphabets to try, and `alphabet` in the options skips the choice.
 * The answer also says which alphabet was used and how well it `fits`.
 */
export async function readPage(picture, models, { likely = [], alphabet, onProgress = () => {} } = {}) {
  const sizes = smaller(picture);
  const { width, height } = picture;
  const lines = await findLines(sizes, models.find);
  onProgress(0, lines.length);
  if (!lines.length) return { lines, width, height, alphabet: alphabet ?? 'latin', fits: 0 };

  // The longest lines tell which alphabet it is, and whether the pack is upside down.
  const samples = [...lines].sort((a, b) => b.w - a.w).slice(0, 5);
  const isSideways = Math.abs(samples[0].uy) > 0.7;
  const readAll = async (list, model) => { const read = []; for (const line of list) read.push(await readLine(sizes, line, model)); return read; };
  async function attempt(name) {
    const model = await models.alphabet(name);
    const forwards = await readAll(samples, model);
    const backwards = isSideways || mean(forwards) < 0.8 ? await readAll(samples.map(reversed), model) : [];
    const isReversed = mean(backwards) > mean(forwards);
    const read = isReversed ? backwards : forwards;
    return { name, model, read, isReversed, fits: mean(read), share: share(read, ALPHABETS[name]) };
  }
  const first = alphabet ?? (likely.includes('cjk') ? 'cjk' : 'latin');
  let best = await attempt(first);
  if (!alphabet) {
    if (first === 'latin' && share(best.read, ALPHABETS.cjk) > 0.3) best = await attempt('cjk');
    else if (best.fits < 0.95) {
      for (const name of likely.filter((other) => other !== first)) {
        const next = await attempt(name);
        // A model for another alphabet can read Latin letters too, so its own have to be there.
        if (next.fits > 0.7 && next.share > 0.3) { best = next; break; }
      }
    }
  }

  const read = [];
  for (const line of best.isReversed ? lines.map(reversed) : lines) {
    const known = best.read.find((sample) => sample.cx === line.cx && sample.cy === line.cy);
    read.push(known ?? await readLine(sizes, line, best.model));
    onProgress(read.length, lines.length);
  }
  return { lines: read, width, height, alphabet: best.name, fits: best.fits };
}
