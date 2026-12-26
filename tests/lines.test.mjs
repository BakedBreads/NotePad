// The part that finds lines of print in a picture and reads them, with small
// stand-ins for the two reading models.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPage } from '../app/js/lines.js';

const LETTERS = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789,.()سكرمل'];

/** A picture in which each strip has its own grey, so a stand-in can tell which strip it was given. */
function picture(width, height, strips) {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const { cx, cy, w, h, degrees = 0, bend = 0, grey } of strips) {
    const turn = (degrees * Math.PI) / 180;
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const along = (x - cx) * Math.cos(turn) + (y - cy) * Math.sin(turn); const across = (y - cy) * Math.cos(turn) - (x - cx) * Math.sin(turn) - bend * along ** 2;
      if (Math.abs(along) <= w / 2 && Math.abs(across) <= h / 2) data.fill(along < 0 ? grey : grey + 8, (y * width + x) * 4, (y * width + x) * 4 + 3);
    }
  }
  return { data, width, height };
}

/** Marks everything dark as print, like the real model does. */
const find = async (input, [, , height, width]) => Float32Array.from({ length: width * height }, (_, i) => (input[i] < 1.5 ? 0.9 : 0));

/** Turns text into the answer of a reading model: one row of chances for every step. */
function spell(text, sure = 0.98) {
  const steps = [...text].flatMap((letter) => [0, letter === ' ' ? LETTERS.length + 1 : LETTERS.indexOf(letter) + 1]);
  const size = LETTERS.length + 2; const data = new Float32Array(steps.length * size);
  steps.forEach((letter, i) => { data[i * size + letter] = letter ? (Array.isArray(sure) ? sure[(i - 1) / 2] : sure) : 0.99; });
  return { data, dims: [1, steps.length, size] };
}
/** Reads a strip by its grey. The left half of each strip is darker, so a strip held upside down is noticed. */
const reader = (texts, asked = []) => async (input, dims) => {
  const [, , height, width] = dims; const row = Math.floor(height / 2) * width;
  const used = input.slice(row, row + width); const grey = (from) => Math.round((used[from] / 2 + 0.5) * 255);
  const end = used.findLastIndex((value) => value !== 0); // the rest of the row is only padding
  const [left, right] = [grey(Math.round(end * 0.3)), grey(Math.round(end * 0.7))];
  asked.push(dims);
  const known = Object.keys(texts).map(Number).find((value) => Math.abs(Math.min(left, right) - value) < 4);
  return left > right + 3 ? spell('zq', 0.3) : spell(texts[known] ?? '');
};
/** The reading models: `texts` for the Latin one, or one answer for each alphabet. */
const models = (texts, { read, more = {}, asked = [] } = {}) => ({ find, alphabet: async (name) => { asked.push(name); return name === 'latin' ? { read: read ?? reader(texts), letters: LETTERS } : more[name]; } });

test('every line of print is found, with its place and size', async () => {
  const strips = [{ cx: 200, cy: 60, w: 240, h: 20, grey: 40 }, { cx: 230, cy: 120, w: 300, h: 20, grey: 90 }];
  const { lines, width, height } = await readPage(picture(480, 320, strips), models({ 40: 'Sugar, salt', 90: 'palm oil' }));
  assert.deepEqual(lines.map((line) => line.text), ['Sugar, salt', 'palm oil']);
  assert.deepEqual([width, height], [480, 320]);
  for (const [i, strip] of strips.entries()) {
    assert.ok(Math.abs(lines[i].cx - strip.cx) < 6 && Math.abs(lines[i].cy - strip.cy) < 6, `line ${i} at ${lines[i].cx}, ${lines[i].cy}`);
    assert.ok(lines[i].w > strip.w && lines[i].w < strip.w * 1.2 && lines[i].h > strip.h && lines[i].h < strip.h * 2.5, `line ${i} is ${lines[i].w} by ${lines[i].h}`);
    assert.ok(lines[i].score > 0.95);
  }
});

test('a pack held at an angle, sideways or upside down is read from the right side', async () => {
  for (const degrees of [15, -25, 90, 180, 270]) {
    const { lines } = await readPage(picture(480, 480, [{ cx: 240, cy: 240, w: 300, h: 24, degrees, grey: 60 }]), models({ 60: 'gelatine' }));
    assert.deepEqual(lines.map((line) => line.text), ['gelatine'], `${degrees} degrees`);
    const turn = (degrees * Math.PI) / 180;
    assert.ok(lines[0].ux * Math.cos(turn) + lines[0].uy * Math.sin(turn) > 0.98, `reads along ${degrees} degrees`);
  }
});

test('print that curves around a bottle is followed', async () => {
  for (const bend of [-0.0012, 0.0008, 0.0016]) for (const degrees of [0, 20, 90]) {
    let dark = 0;
    const read = async (input, dims) => {
      const [, , height, width] = dims; const row = Array.from(input.slice(Math.floor(height / 2) * width, Math.floor(height / 2) * width + width));
      const print = row.slice(0, row.findLastIndex((value) => value !== 0) + 1);
      dark = Math.max(dark, print.filter((value) => value < 0.5).length / print.length);
      return spell('sugar');
    };
    const { lines } = await readPage(picture(560, 560, [{ cx: 280, cy: 280, w: 420, h: 20, bend, degrees, grey: 60 }]), models({}, { read }));
    assert.equal(lines.length, 1, `bend ${bend}, ${degrees} degrees`);
    assert.ok(dark > 0.88, `only ${Math.round(dark * 100)}% of the line was followed at bend ${bend}, ${degrees} degrees`);
    assert.ok(Math.abs(lines[0].h - 48) < 14, `the line is ${lines[0].h} high`);
    assert.ok(Math.abs(Math.abs(lines[0].bend) - Math.abs(bend)) < 0.0004, `it bends ${lines[0].bend}`);
  }
});

test('print that cannot be read is still reported', async () => {
  const { lines } = await readPage(picture(480, 160, [{ cx: 240, cy: 80, w: 300, h: 20, grey: 60 }]), models({}, { read: async () => ({ data: new Float32Array(10 * (LETTERS.length + 2)), dims: [1, 10, LETTERS.length + 2] }) }));
  assert.equal(lines.length, 1);
  assert.deepEqual([lines[0].text, lines[0].score], ['', 0]);
});

test('letters that repeat and spaces survive', async () => {
  const { lines } = await readPage(picture(480, 160, [{ cx: 240, cy: 80, w: 300, h: 20, grey: 60 }]), models({ 60: 'coffee (Arabica 100) and butter' }));
  assert.equal(lines[0].text, 'coffee (Arabica 100) and butter');
});

test('Arabic is put in reading order, with numbers and brackets the right way round', async () => {
  // The model reads from left to right: ") رمس (E471 ركس"
  const { lines } = await readPage(picture(480, 160, [{ cx: 240, cy: 80, w: 300, h: 20, grey: 60 }]), models({ 60: '(E471) ركس' }));
  assert.equal(lines[0].text, 'سكر (E471)');
});

test('an E-number that is hard to read is not trusted', async () => {
  const sure = [...'salt, E120'].map((letter, i) => (i === 8 ? 0.55 : 0.99));
  const read = async () => spell('salt, E120', sure);
  const { lines } = await readPage(picture(480, 160, [{ cx: 240, cy: 80, w: 300, h: 20, grey: 60 }]), models({}, { read }));
  assert.equal(lines[0].text, 'salt, E1?0');
});

test('it says how far it is, and an empty picture is fine', async () => {
  const steps = [];
  await readPage(picture(480, 320, [{ cx: 200, cy: 60, w: 240, h: 20, grey: 40 }, { cx: 230, cy: 120, w: 300, h: 20, grey: 90 }]), models({ 40: 'a', 90: 'b' }), { onProgress: (done, total) => steps.push(`${done}/${total}`) });
  assert.deepEqual(steps, ['0/2', '1/2', '2/2']);
  assert.deepEqual((await readPage(picture(200, 200, []), models({}))).lines, []);
});

test('a big photo is searched small but read sharp', async () => {
  let searched; const asked = [];
  const big = picture(2400, 600, [{ cx: 1200, cy: 300, w: 1800, h: 60, grey: 60 }]);
  await readPage(big, { ...models({}, { read: reader({ 60: 'sugar' }, asked) }), find: (input, dims) => { searched = dims; return find(input, dims); } });
  assert.deepEqual(searched, [1, 3, 416, 1600]);
  assert.equal(asked[0][2], 48);
  assert.ok(asked[0][3] > 600, `read at ${asked[0][3]} wide`);
});

// --- which alphabet is it? -----------------------------------------------------------

const strip = picture(480, 160, [{ cx: 240, cy: 80, w: 300, h: 20, grey: 60 }]);
/** A model for another alphabet that is this sure of this text. */
const other = (text, sure = 0.95) => { const letters = [...new Set(text)].filter((letter) => letter !== ' '); return { letters, read: async () => { const steps = [...text].flatMap((letter) => [0, letter === ' ' ? letters.length + 1 : letters.indexOf(letter) + 1]); const size = letters.length + 2; const data = new Float32Array(steps.length * size); steps.forEach((letter, i) => { data[i * size + letter] = letter ? sure : 0.99; }); return { data, dims: [1, steps.length, size] }; } }; };
const unsure = async () => spell('zq', 0.4);

test('Latin letters are read without fetching any other alphabet', async () => {
  const asked = [];
  const page = await readPage(strip, models({ 60: 'gelatine' }, { asked }), { likely: ['korean'] });
  assert.deepEqual([page.alphabet, page.lines[0].text, asked], ['latin', 'gelatine', ['latin']]);
  assert.ok(page.fits > 0.9);
});

test('a phone set to Korean reads a Korean pack without asking', async () => {
  const page = await readPage(strip, models({}, { read: unsure, more: { korean: other('설탕, 젤라틴') } }), { likely: ['korean'] });
  assert.deepEqual([page.alphabet, page.lines[0].text], ['korean', '설탕, 젤라틴']);
});

test('Japanese and Chinese give themselves away', async () => {
  const page = await readPage(strip, models({}, { read: other('砂糖、豚脂', 0.9).read, more: { cjk: other('砂糖、豚脂') } }));
  const latin = other('砂糖、豚脂', 0.9);
  const seen = await readPage(strip, { find, alphabet: async (name) => (name === 'latin' ? latin : other('砂糖、豚脂')) });
  assert.equal(seen.alphabet, 'cjk');
  assert.equal(seen.lines[0].text, '砂糖、豚脂');
  assert.ok(page);
});

test('a likely alphabet is only used when its own letters show up', async () => {
  // The Korean model can read Latin letters too, but not as well.
  const read = async () => spell('sucre, sel', 0.88);
  const page = await readPage(strip, models({}, { read, more: { korean: other('sucre, sel', 0.97) } }), { likely: ['korean'] });
  assert.equal(page.alphabet, 'latin');
});

test('a phone in China needs only the Chinese model, also for Latin labels', async () => {
  const asked = [];
  const page = await readPage(strip, models({}, { asked, more: { cjk: other('sucre, sel') } }), { likely: ['cjk'] });
  assert.deepEqual([page.alphabet, page.lines[0].text, asked], ['cjk', 'sucre, sel', ['cjk']]);
});

test('letters nobody expected are not read as nonsense, and an alphabet can be chosen', async () => {
  const page = await readPage(strip, models({}, { read: unsure }));
  assert.ok(page.fits < 0.6, `${page.fits}`);
  const asked = [];
  const thai = await readPage(strip, models({}, { asked, more: { thai: other('น้ำตาล') } }), { alphabet: 'thai' });
  assert.deepEqual([thai.alphabet, thai.lines[0].text, asked], ['thai', 'น้ำตาล', ['thai']]);
});
