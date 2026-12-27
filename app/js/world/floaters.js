// A few small snacks in the tea. Each has a place of its own, where it stands
// upright and bobs a little. They can be thrown: then they fly, fall back in,
// turn upright again and drift home.
const UPRIGHT = 30; // how strongly one turns upright, and how soon that comes to rest
const BRAKE = 7;

export function createFloaters() {
  let all = [];
  let held;

  function one(it, passed, time, { surface, w, h }) {
    const wet = it.y > surface(it.x);
    const fell = wet && !it.wet && it.vy > 160 ? { x: it.x, force: Math.min(0.8, it.vy / 1100) } : undefined;
    it.wet = wet;
    let lean = 0;
    if (it === held?.it) {
      it.vx += ((held.x - it.x) * 260 - it.vx * 24) * passed;
      it.vy += ((held.y - it.y) * 260 - it.vy * 24) * passed;
      lean = Math.max(-0.5, Math.min(0.5, it.vx / 1800));
    } else if (wet) {
      it.vx += ((it.home.x - it.x) * 5 - it.vx * 3.6) * passed;
      it.vy += ((it.home.y + Math.sin(time * 1.3 + it.home.x) * 2.4 - it.y) * 14 - it.vy * 5.4) * passed;
      lean = Math.sin(time * 0.9 + it.home.x) * 0.05;
    } else it.vy += 1600 * passed;
    it.spin += (Math.sin(lean - it.turn) * UPRIGHT - it.spin * BRAKE) * passed;
    it.x += it.vx * passed;
    it.y += it.vy * passed;
    it.turn += it.spin * passed;
    if (it.x < it.r || it.x > w - it.r) { it.x = Math.max(it.r, Math.min(w - it.r, it.x)); it.vx *= -0.5; }
    if (it.y < it.r || it.y > h - it.r) { it.y = Math.max(it.r, Math.min(h - it.r, it.y)); it.vy *= -0.4; }
    return fell;
  }

  /** Two that touch make room for each other. The one in the hand does not give way. */
  function apart(a, b) {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const far = Math.hypot(dx, dy) || 1;
    const over = a.r + b.r - far;
    if (over <= 0) return;
    for (const [it, way] of [[a, -1], [b, 1]]) if (it !== held?.it) { it.x += (dx / far) * over * 0.6 * way; it.y += (dy / far) * over * 0.6 * way; it.vx += (dx / far) * over * 4 * way; it.vy += (dy / far) * over * 4 * way; }
  }

  return {
    get all() { return all; },
    /** `spots` is where they live: [{ x, y, r }]. New ones come up from below, or are simply there on a calm screen. */
    place(spots, { calm = false } = {}) {
      all = spots.map(({ x, y, r }, i) => ({ kind: i, vx: 0, vy: 0, turn: 0, spin: 0, wet: true, ...(all[i] ?? { x, y: y + r * 4 }), ...(calm ? { x, y, turn: 0 } : {}), r, home: { x, y } }));
      if (!all.includes(held?.it)) held = undefined;
    },
    /** Moves on by `passed` seconds. `surface(x)` is how high the tea stands there, w and h are the screen. Gives where one fell in: [{ x, force }]. */
    step(passed, time, screen) {
      const fell = [];
      for (let rest = passed; rest > 1e-6; rest -= 1 / 90) {
        for (const it of all) { const splash = one(it, Math.min(rest, 1 / 90), time, screen); if (splash) fell.push(splash); }
        for (let i = 0; i < all.length; i += 1) for (let k = i + 1; k < all.length; k += 1) apart(all[i], all[k]);
      }
      return fell;
    },
    /** Takes hold of the one at this place. False if there is none. */
    grab(x, y) { const it = all.find((one) => Math.hypot(one.x - x, one.y - y) < one.r + 12); held = it && { it, x, y }; return Boolean(it); },
    drag(x, y) { if (held) { held.x = x; held.y = y; } },
    /** Lets go. It flies on as fast as it was pulled, and turns over at most once. */
    drop() { if (held) { const { it } = held; it.vx *= 1.4; it.vy *= 1.4; it.spin += Math.max(-9, Math.min(9, it.vx / 110)); } held = undefined; },
  };
}
