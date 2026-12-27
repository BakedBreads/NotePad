// The jelly behind every button: it gives way, comes back to exactly where it was, and never flies apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bend, createJelly, flatten, oval, round } from '../app/js/world/jelly.js';
import { spring } from '../app/js/world/loop.js';

const points = (d) => flatten(d).flatMap((part) => part.points);
const far = (jelly, x, y) => { const [ax, ay] = jelly.at(x, y, [0, 0]); return Math.hypot(ax - x, ay - y); };

test('an outline keeps its corners and closes', () => {
  const [part] = flatten('M0 0H100V50H0Z', 7);
  const has = (x, y) => part.points.some((value, i) => i % 2 === 0 && Math.abs(value - x) < 1e-6 && Math.abs(part.points[i + 1] - y) < 1e-6);
  assert.ok(has(0, 0) && has(100, 0) && has(100, 50) && has(0, 50));
  assert.equal(part.closed, true);
  assert.equal(flatten('M0 0L10 0M20 0L30 0').length, 2);
});

test('pills and ovals stay inside their box, whatever their size', () => {
  for (const [w, h] of [[300, 56], [56, 56], [20, 90], [8, 8]]) for (const d of [round(0, 0, w, h), round(0, 0, w, h, 18), oval(w / 2, h / 2, w / 2, h / 2)]) {
    points(d).forEach((value, i) => assert.ok(value >= -0.01 && value <= (i % 2 ? h : w) + 0.01, `${w}x${h} ${value}`));
  }
});

test('it gives way under a finger and comes back to where it was', () => {
  const jelly = createJelly(200, 60);
  jelly.press(100, 30);
  for (let i = 0; i < 60; i += 1) jelly.step(1 / 60);
  assert.ok(far(jelly, 160, 30) > 1.5, 'pushed away');
  jelly.release(100, 30);
  let most = 0;
  let frames = 0;
  while (jelly.step(1 / 60) && frames < 600) { frames += 1; most = Math.max(most, far(jelly, 100, 0)); }
  assert.ok(frames > 20 && frames < 240, `wobbles for ${frames} frames`);
  assert.ok(most < 60, `never flies apart: ${most}`);
  assert.ok(far(jelly, 160, 30) < 1.5 && far(jelly, 0, 0) < 1.5, 'back in place');
});

test('wild poking on slow phones does not break it', () => {
  for (const [w, h] of [[320, 60], [44, 44], [130, 104]]) {
    const jelly = createJelly(w, h, { soft: 1.6 });
    for (let i = 0; i < 400; i += 1) {
      if (i % 3 === 0) jelly.press((i * 37) % w, (i * 17) % h);
      if (i % 5 === 0) jelly.release((i * 13) % w, (i * 7) % h);
      if (i % 11 === 0) jelly.land(1.5);
      jelly.step(0.05);
      assert.ok(far(jelly, w / 2, 0) < Math.max(w, h) * 1.5, `frame ${i}`);
    }
    assert.match(jelly.matrix(), /^matrix\((?:-?\d+\.\d+,?){6}\)$/);
    assert.doesNotMatch(bend(flatten(round(0, 0, w, h)), jelly), /NaN|Infinity/);
  }
});

test('a spring swings past its goal and then rests on it', () => {
  const it = spring(0);
  it.to = 1;
  let most = 0;
  let steps = 0;
  while (it.step(1 / 60) && steps < 1000) { most = Math.max(most, it.at); steps += 1; }
  assert.ok(most > 1.02 && most < 1.6, `${most}`);
  assert.equal(it.at, 1);
});
