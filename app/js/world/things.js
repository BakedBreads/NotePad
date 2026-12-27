// The drawings on the buttons. Everything you can press looks like what it does.
// Each has its own size (`view`) and flat layers, from back to front.
import { oval, round } from './jelly.js';

const [INK, MILK, HOT, DEEP, TEA, LIGHT, FOAM, AIR] = ['--ink', '--milk', '--hot', '--deep', '--tea', '--light', '--foam', '--air'].map((name) => `var(${name})`);

/** Choose a picture: a folder with photos that jump out. */
export const folder = {
  view: [132, 112],
  draw: () => [
    { d: 'M8 26C8 18 13 13 21 13H50C57 13 60 16 64 21C67 25 70 26 75 26H112C120 26 125 31 125 39V88C125 97 120 102 111 102H21C12 102 8 97 8 88Z', fill: DEEP },
    { d: round(24, 18, 44, 52, 7), fill: LIGHT, part: 'photo a' },
    { d: round(66, 14, 42, 54, 7), fill: MILK, part: 'photo b' },
    { d: oval(87, 34, 11), fill: TEA, part: 'photo b' },
    { d: 'M4 46C3 38 8 33 16 33H117C125 33 130 38 129 46L124 94C123 102 118 107 110 107H23C15 107 10 102 9 94Z', fill: HOT, part: 'flap' },
  ],
};

/** Take a photo: a camera whose lens is an eye. */
export const camera = {
  view: [176, 140],
  draw: () => [
    { d: round(26, 6, 36, 24, 9), fill: HOT, part: 'shutter' },
    { d: 'M8 46C8 32 16 24 30 24H54C60 24 62 20 65 16C69 10 73 8 80 8H102C109 8 113 10 117 16C120 20 122 24 128 24H146C160 24 168 32 168 46V108C168 124 160 134 144 134H32C16 134 8 124 8 108Z', fill: INK },
    { d: oval(90, 58, 34), fill: MILK },
    { d: oval(90, 58, 26), fill: LIGHT },
    { d: oval(90, 58, 14), fill: INK, part: 'pupil' },
    { d: oval(97, 51, 5), fill: MILK, part: 'pupil' },
    { d: oval(147, 44, 8), fill: HOT },
  ],
};

/** Type something: one big key of a keyboard. */
export const key = {
  view: [132, 112],
  draw: () => [
    { d: round(5, 14, 122, 94, 26), fill: LIGHT },
    { d: round(13, 6, 106, 80, 21), fill: MILK, part: 'cap' },
  ],
};

/** What was checked before: a till receipt. */
export const receipt = {
  view: [108, 136],
  draw: () => [
    { d: 'M12 14H96V122L88 114L80 124L72 114L64 124L56 114L48 124L40 114L32 124L24 114L16 124L12 120Z', fill: MILK, part: 'paper' },
    { d: 'M26 66H82', line: FOAM, width: 7, part: 'paper' },
    { d: 'M26 82H66', line: FOAM, width: 7, part: 'paper' },
    { d: 'M26 98H74', line: FOAM, width: 7, part: 'paper' },
    { d: round(3, 4, 102, 22, 11), fill: HOT },
  ],
};

/** Tips for every country: a suitcase. The flag on it is put there by the screen. */
export const suitcase = {
  view: [132, 124],
  draw: () => [
    { d: 'M44 34V20C44 12 49 8 57 8H75C83 8 88 12 88 20V34', line: INK, width: 9 },
    { d: round(5, 28, 122, 90, 24), fill: DEEP },
    { d: 'M30 30V116M102 30V116', line: AIR, width: 9 },
  ],
};

export const pill = (fill) => ({ draw: (w, h) => [{ d: round(0, 0, w, h, Math.min(h / 2, 30)), fill }] });
export const card = (fill, r = 26) => ({ draw: (w, h) => [{ d: round(0, 0, w, h, r), fill }] });

/** The scanner: a device with a window. Its handle hangs in the tea. */
export const device = {
  view: [340, 470],
  draw: () => [
    { d: 'M128 250H212C216 330 224 400 232 470H108C116 400 124 330 128 250Z', fill: 'var(--ink-2)' },
    { d: round(206, 296, 26, 58, 13), fill: HOT, part: 'trigger' },
    { d: round(-2, 92, 30, 92, 14), fill: HOT },
    { d: round(312, 92, 30, 92, 14), fill: HOT },
    { d: round(8, 12, 324, 276, 58), fill: INK },
    { d: oval(54, 14, 15), fill: 'var(--ink-2)' },
    { d: oval(286, 14, 15), fill: 'var(--ink-2)' },
    { d: oval(54, 11, 9), fill: LIGHT, part: 'lamp' },
    { d: oval(286, 11, 9), fill: HOT, part: 'lamp late' },
  ],
};

export const envelope = {
  view: [120, 84],
  draw: () => [
    { d: round(3, 6, 114, 74, 16), fill: MILK },
    { d: 'M12 18L60 52L108 18', line: HOT, width: 8 },
  ],
};

export const plug = {
  view: [120, 84],
  draw: () => [
    { d: 'M4 60C24 60 26 42 44 42', line: INK, width: 9 },
    { d: round(42, 22, 42, 42, 14), fill: INK },
    { d: 'M84 33H106M84 53H106', line: HOT, width: 9 },
  ],
};

/** The small things that float around. Drawn around their middle, about 26 in radius. */
export const SNACKS = [
  { r: 25, layers: [['M-15 -7L-31 -17C-34 -6 -34 6 -31 17L-15 7ZM15 -7L31 -17C34 -6 34 6 31 17L15 7Z', 'deep'], [oval(0, 0, 18, 15), 'hot'], ['M-9 -11C-3 -4 -3 4 -9 11M4 -14C10 -5 10 5 4 14', 'milk', 5]] }, // a wrapped sweet
  { r: 24, layers: [['M-25 -8C-18 -24 18 -26 25 -10C30 2 22 20 4 21C-16 23 -31 8 -25 -8Z', 'milk'], ['M-13 -4C-4 -10 8 -10 15 -3', 'foam', 5]] }, // a crisp
  { r: 25, layers: [[oval(0, 0, 24), 'light'], [oval(0, 0, 9), 'tea']] }, // a ring
  { r: 24, layers: [['M0 -25C6 -25 9 -20 12 -14L24 11C28 19 24 24 16 24H-16C-24 24 -28 19 -24 11L-12 -14C-9 -20 -6 -25 0 -25Z', 'milk'], ['M-9 24V8C-9 5 -7 3 -4 3H4C7 3 9 5 9 8V24Z', 'ink']] }, // a rice ball with seaweed
  { r: 25, layers: [['M0 -8C-2 -26 -14 -28 -16 -20C-18 -12 -8 -8 0 0C-18 -6 -28 0 -24 8C-20 15 -8 8 0 0C-4 18 2 28 9 25C16 22 10 8 0 0C14 12 27 10 27 2C27 -7 12 -6 0 0C14 -12 15 -24 8 -26C1 -27 0 -16 0 -8Z', 'deep'], [oval(0, 0, 5), 'milk']] }, // star anise
  { r: 26, layers: [['M-27 6C-20 -14 -12 -14 -7 0C-3 12 4 12 8 0C12 -13 20 -12 27 6', 'milk', 11]] }, // a noodle
  { r: 23, layers: [[round(-23, -9, 46, 18, 7), 'hot'], ['M-13 -2H-4M3 3H14', 'deep', 4]] }, // a spicy gluten strip
  { r: 24, layers: [['M-22 -2C-24 -14 -10 -18 0 -9C9 -18 24 -14 22 -1C22 12 9 16 0 8C-9 16 -21 11 -22 -2Z', 'air'], ['M-13 -4H-11M-14 4H-12M11 -4H13M12 4H14', 'deep', 4]] }, // a peanut
  { r: 22, layers: [[oval(0, 0, 21, 14), 'ink'], ['M-11 -4C-6 -8 3 -9 9 -6', 'light', 4]] }, // a date
];
