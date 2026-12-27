// One heartbeat for everything that moves. It rests when nothing moves, and
// when the app is not on the screen.
const moving = new Set();
let last = 0;
let frame = 0;
let quiet = false;

const asked = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** True when the phone or the person asked for a calm screen. Nothing may move by itself then. */
export const isCalm = () => quiet || Boolean(asked?.matches);
export function beCalm(on) {
  quiet = on;
  globalThis.document?.documentElement.classList.toggle('calm', isCalm());
}

function beat(now) {
  const passed = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const step of [...moving]) if (step(passed, now / 1000) === false) moving.delete(step);
  frame = moving.size ? requestAnimationFrame(beat) : 0;
}

/** Calls `step(seconds since the last time, seconds in all)` for every frame until it returns false. Gives a function that stops it. */
export function move(step) {
  moving.add(step);
  if (!frame && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(beat); }
  return () => moving.delete(step);
}

globalThis.document?.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!document.hidden && moving.size) { last = performance.now(); frame = requestAnimationFrame(beat); }
});

/** A number on a spring. It swings to `to` and past it, like everything here. */
export function spring(at, { stiff = 170, damp = 13 } = {}) {
  return {
    at, to: at, speed: 0,
    /** Moves on by `passed` seconds. False once it has come to rest. */
    step(passed) {
      for (let rest = passed; rest > 0; rest -= 1 / 120) {
        const part = Math.min(rest, 1 / 120);
        this.speed += ((this.to - this.at) * stiff - this.speed * damp) * part;
        this.at += this.speed * part;
      }
      if (Math.abs(this.speed) > 0.01 || Math.abs(this.to - this.at) > 0.001) return true;
      this.at = this.to;
      this.speed = 0;
      return false;
    },
  };
}

export const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
