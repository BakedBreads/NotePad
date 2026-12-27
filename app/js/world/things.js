// The drawings on the buttons. Everything you can press looks like what it does.
// Flat layers, from back to front. All six things at home share one frame: the
// picture stands in its upper part, the word in its lower part.
import { oval, round } from './jelly.js';

const [INK, MILK, HOT, DEEP, TEA, LIGHT, FOAM, AIR] = ['--ink', '--milk', '--hot', '--deep', '--tea', '--light', '--foam', '--air'].map((name) => `var(${name})`);

const FRAME = [120, 106];

/** Choose a picture: a folder with a photo that looks out. */
export const folder = {
  view: FRAME,
  draw: () => [
    { d: 'M6 22C6 14 11 9 19 9H42C48 9 51 11 55 16C57 19 60 20 65 20H101C109 20 114 25 114 33V88H6Z', fill: DEEP },
    { d: round(22, 14, 76, 56, 8), fill: MILK, part: 'photo' },
    { d: oval(40, 28, 6), fill: HOT, part: 'photo' },
    { d: 'M22 56L42 38L56 50L74 30L98 54V66H22Z', fill: LIGHT, part: 'photo' },
    { d: 'M3 59C2 51 7 46 15 46H105C113 46 118 51 117 59L113 93C112 100 107 104 100 104H20C13 104 8 100 7 93Z', fill: HOT },
  ],
};

/** Take a photo: a camera whose lens is an eye. */
export const camera = {
  view: FRAME,
  draw: () => [
    { d: round(15, 8, 21, 18, 6), fill: HOT, part: 'shutter' },
    { d: 'M5 36C5 24 12 17 24 17H31C36 17 38 15 41 11C44 6 47 4 53 4H67C73 4 76 6 79 11C82 15 84 17 89 17H96C108 17 115 24 115 36V85C115 97 108 104 96 104H24C12 104 5 97 5 85Z', fill: INK },
    { d: oval(60, 41, 24), fill: MILK },
    { d: oval(60, 41, 18), fill: LIGHT },
    { d: oval(60, 41, 10), fill: INK, part: 'pupil' },
    { d: oval(65, 36, 3.5), fill: MILK, part: 'pupil' },
    { d: oval(100, 33, 5), fill: HOT },
  ],
};

/** Type something: a small keyboard. */
export const key = {
  view: FRAME,
  draw: () => [
    { d: round(4, 10, 112, 94, 20), fill: TEA },
    { d: [0, 1, 2, 3, 4].map((i) => round(17 + i * 18, 20, 14, 13, 4)).join(''), fill: MILK, part: 'keys' },
    { d: [0, 1, 2, 3, 4].map((i) => round(17 + i * 18, 36, 14, 13, 4)).join(''), fill: MILK, part: 'keys late' },
    { d: round(35, 52, 50, 11, 4), fill: LIGHT },
  ],
};

/** What was checked before: a till receipt. */
export const receipt = {
  view: FRAME,
  draw: () => [
    { d: 'M11 14H109V95L99 104L89 95L79 104L70 95L60 104L50 95L41 104L31 95L21 104L11 95Z', fill: MILK },
    { d: 'M27 38H93', line: FOAM, width: 7 },
    { d: 'M27 54H73', line: FOAM, width: 7 },
    { d: round(4, 5, 112, 19, 9), fill: HOT },
  ],
};

/** Tips for every country: a suitcase. The screen puts the flag on it. */
export const suitcase = {
  view: FRAME,
  draw: () => [
    { d: 'M44 26V15C44 9 47 6 53 6H67C73 6 76 9 76 15V26', line: INK, width: 8 },
    { d: round(5, 20, 110, 84, 19), fill: HOT },
    { d: 'M21 22V102M99 22V102', line: DEEP, width: 7 },
  ],
};

/** The sign that Bao holds in front of him. */
export const sign = {
  view: FRAME,
  draw: () => [
    { d: round(4, 63, 112, 41, 14), fill: FOAM },
    { d: `${oval(22, 64, 9, 8)}${oval(98, 64, 9, 8)}`, fill: MILK },
  ],
};

export const pill = (fill) => ({ draw: (w, h) => [{ d: round(0, 0, w, h, Math.min(h / 2, 30)), fill }] });
export const card = (fill, r = 26) => ({ draw: (w, h) => [{ d: round(0, 0, w, h, r), fill }] });

/** The scanner: a device to hold with both hands, as big as there is room. */
export const device = {
  draw: (w, h) => [
    { d: round(0, h * 0.24, 30, h * 0.32, 13), fill: HOT },
    { d: round(w - 30, h * 0.24, 30, h * 0.32, 13), fill: HOT },
    { d: round(8, 0, w - 16, h, 40), fill: INK },
  ],
};

/** The small snacks in the tea at home. Drawn around their middle, 24 in radius. */
export const SNACKS = [
  [['M-12 -7L-29 -16C-32 -6 -32 6 -29 16L-12 7ZM12 -7L29 -16C32 -6 32 6 29 16L12 7Z', 'deep'], [oval(0, 0, 17, 14), 'hot'], ['M-8 -10C-3 -4 -3 4 -8 10M4 -13C9 -5 9 5 4 13', 'milk', 5]], // a wrapped sweet
  [['M0 -23C5 -23 8 -19 11 -14L23 9C27 17 23 22 16 22H-16C-23 22 -27 17 -23 9L-11 -14C-8 -19 -5 -23 0 -23Z', 'milk'], ['M-9 22V8C-9 5 -7 3 -4 3H4C7 3 9 5 9 8V22Z', 'ink']], // a rice ball with seaweed
  [[oval(0, 0, 14.5), 'deep', 16], ['M-15 -8L-12 -12M3 -17L8 -16M15 -3L17 2M7 13L3 16M-12 11L-16 8', 'milk', 4]], // a ring with sprinkles
];
