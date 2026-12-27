// The few snacks in the tea: upright, each in its own place, and back there after a throw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFloaters } from '../app/js/world/floaters.js';

const SCREEN = { w: 390, h: 844, surface: (x) => 730 + Math.sin(x) * 3 };
const SPOTS = [{ x: 74, y: 800, r: 20 }, { x: 195, y: 800, r: 20 }, { x: 316, y: 800, r: 20 }];
const upright = (it) => Math.abs(Math.atan2(Math.sin(it.turn), Math.cos(it.turn)));
const fromHome = (it) => Math.hypot(it.x - it.home.x, it.y - it.home.y);
let time = 0;
/** Lets some seconds pass, and looks at every frame. */
function pass(floaters, seconds, look = () => {}, frame = 1 / 60) {
  const fell = [];
  for (let i = 0; i < seconds / frame; i += 1) { time += frame; fell.push(...floaters.step(frame, time, SCREEN)); look(floaters.all); }
  return fell;
}

test('left alone they stay in place and upright, and never turn round', () => {
  const floaters = createFloaters();
  floaters.place(SPOTS);
  pass(floaters, 4);
  let moved = 0;
  pass(floaters, 30, (all) => { for (const it of all) { assert.ok(fromHome(it) < 5, `${fromHome(it)}px away`); assert.ok(upright(it) < 0.1, `turned by ${upright(it)}`); moved = Math.max(moved, fromHome(it)); } });
  assert.ok(moved > 0.5, 'but they are not dead');
});

test('thrown, one flies, falls back into the tea, and is home and upright again', () => {
  const floaters = createFloaters();
  floaters.place(SPOTS);
  pass(floaters, 4);
  assert.equal(floaters.grab(200, 300), false, 'there is nothing');
  assert.equal(floaters.grab(198, 806), true);
  for (let i = 0; i < 20; i += 1) { floaters.drag(195 + i * 6, 800 - i * 22); pass(floaters, 1 / 60); }
  floaters.drop();
  let highest = 844;
  const fell = pass(floaters, 9, (all) => { for (const it of all) { assert.ok(it.x >= it.r - 1 && it.x <= SCREEN.w - it.r + 1 && it.y >= it.r - 1 && it.y <= SCREEN.h, 'it stays on the screen'); highest = Math.min(highest, it.y); } });
  assert.ok(highest < 500, `it flew up to ${highest}`);
  assert.ok(fell.some(({ x, force }) => x > 0 && force > 0), 'it splashes');
  for (const it of floaters.all) { assert.ok(fromHome(it) < 6, `${fromHome(it)}px away`); assert.ok(upright(it) < 0.1, `turned by ${upright(it)}`); }
});

test('they do not lie on each other, and a slow phone does not send them flying', () => {
  const floaters = createFloaters();
  floaters.place(SPOTS);
  floaters.grab(74, 800);
  pass(floaters, 3);
  floaters.grab(74, 800);
  floaters.drag(195, 800);
  pass(floaters, 2, () => {}, 1 / 20);
  const [a, b] = floaters.all;
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 30, 'side by side');
  floaters.drop();
  pass(floaters, 8, (all) => { for (const it of all) assert.ok(Number.isFinite(it.x + it.y + it.turn) && Math.abs(it.vx) < 4000 && Math.abs(it.vy) < 4000); }, 1 / 20);
  for (const it of floaters.all) assert.ok(fromHome(it) < 6 && upright(it) < 0.1);
});

test('fewer spots, fewer snacks, and a new place is moved to', () => {
  const floaters = createFloaters();
  floaters.place(SPOTS);
  floaters.place(SPOTS.slice(0, 2).map((spot) => ({ ...spot, y: 780 })));
  assert.equal(floaters.all.length, 2);
  pass(floaters, 6);
  for (const it of floaters.all) assert.ok(Math.abs(it.y - 780) < 5);
  floaters.place([]);
  assert.equal(floaters.all.length, 0);
  assert.deepEqual(pass(floaters, 1), []);
});

test('on a calm screen they are simply there', () => {
  const floaters = createFloaters();
  floaters.place(SPOTS, { calm: true });
  for (const it of floaters.all) { assert.equal(fromHome(it), 0); assert.equal(it.turn, 0); }
});
