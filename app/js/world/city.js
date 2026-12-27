// Travelling to a country: its skyline grows out of the tea. The buildings are
// jelly too, so they can be poked and pulled. Shanghai stands for China.
import { button, fit, h, shape } from '../dom.js';
import { placeName, t } from '../i18n.js';
import { oval, round, wobbly } from './jelly.js';
import { isCalm, move, wait } from './loop.js';

const [INK, MILK, HOT, DEEP, TEA, LIGHT, FOAM, AIR] = ['--ink', '--milk', '--hot', '--deep', '--tea', '--light', '--foam', '--air'].map((name) => `var(${name})`);
const DOWN = 30; // every building goes on under the water

// --- Pieces ----------------------------------------------------------------------------------

/** Rows of windows. */
function panes(x, y, w, h2, cols, rows, size = [5, 7]) {
  let d = '';
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) if ((r * 7 + c * 3) % 5) d += round(x + ((c + 0.5) * w) / cols - size[0] / 2, y + ((r + 0.5) * h2) / rows - size[1] / 2, ...size, 2);
  return d;
}
const slab = (w, high, fill, lit, cols = 3) => ({ w, h: high, layers: [[round(0, 0, w, high + DOWN, 9), fill], [panes(6, 12, w - 12, high - 18, cols, Math.round(high / 18)), lit]] });
const spire = (x, top, bottom, width = 4) => `M${x} ${top}V${bottom}|${width}`;
const crescent = (x, y, r = 7) => `M${x + r * 0.5} ${y - r}C${x - r * 1.3} ${y - r * 1.1} ${x - r * 1.3} ${y + r * 1.1} ${x + r * 0.5} ${y + r}C${x - r * 0.4} ${y + r * 0.6} ${x - r * 0.4} ${y - r * 0.6} ${x + r * 0.5} ${y - r}Z`;
const dome = (cx, top, r, base) => `M${cx - r} ${base}V${top + r * 1.15}C${cx - r * 1.12} ${top + r * 0.6} ${cx - r * 0.35} ${top + r * 0.35} ${cx} ${top}C${cx + r * 0.35} ${top + r * 0.35} ${cx + r * 1.12} ${top + r * 0.6} ${cx + r} ${top + r * 1.15}V${base}Z`;
const minaret = (x, top, base, w = 12) => `M${x - w / 2} ${base}V${top + 34}H${x - w * 0.8}V${top + 26}H${x - w * 0.35}V${top + 14}L${x} ${top}L${x + w * 0.35} ${top + 14}V${top + 26}H${x + w * 0.8}V${top + 34}H${x + w / 2}V${base}Z`;
const mosque = (fill = MILK, tip = HOT) => ({ w: 210, h: 170, layers: [[minaret(14, 0, 200), fill], [minaret(196, 0, 200), fill], [dome(105, 26, 46, 200), fill], [dome(52, 74, 24, 200), DEEP], [dome(158, 74, 24, 200), DEEP], [round(28, 108, 154, 92, 8), fill], ['M88 200V150C88 136 122 136 122 150V200Z', TEA], [crescent(105, 12), tip]] });
const steps = (w, high, tiers, fill, lit) => ({ w, h: high, layers: [[Array.from({ length: tiers }, (_, i) => round((w * i) / (tiers * 2.3), (high * (tiers - 1 - i)) / tiers + 26, w - (w * i) / (tiers * 1.15), high * ((i + 1) / tiers) + DOWN, 5)).join(''), fill], [spire(w / 2, 0, 40), fill], [panes(8, high * 0.5, w - 16, high * 0.46, 3, 6), lit]] });
const hill = (w, high, fill, cap) => ({ w, h: high, layers: [[`M0 ${high + DOWN}C${w * 0.22} ${high * 0.8} ${w * 0.36} ${high * 0.1} ${w * 0.5} 0C${w * 0.64} ${high * 0.1} ${w * 0.78} ${high * 0.8} ${w} ${high + DOWN}Z`, fill], ...(cap ? [[`M${w * 0.41} ${high * 0.18}C${w * 0.45} ${high * 0.05} ${w * 0.48} 0 ${w * 0.5} 0C${w * 0.52} 0 ${w * 0.55} ${high * 0.05} ${w * 0.59} ${high * 0.18}L${w * 0.55} ${high * 0.27}L${w * 0.5} ${high * 0.2}L${w * 0.45} ${high * 0.27}Z`, cap]] : [])] });

// --- Landmarks. Each has its own size and stands on y = h. -----------------------------------------

const PEARL = { w: 96, h: 318, layers: [[spire(48, 0, 60, 5), HOT], [oval(48, 56, 9), HOT], ['M34 90H62V330H34Z', DEEP], ['M36 190L10 350H24L46 200ZM60 190L86 350H72L50 200Z', DEEP], [oval(48, 104, 23), HOT], [oval(48, 214, 37), HOT], [panes(16, 206, 64, 16, 7, 1, [6, 8]), MILK], [panes(30, 98, 36, 12, 4, 1, [5, 7]), MILK], [oval(48, 290, 12), HOT]] };
const SHANGHAI_TOWER = { w: 78, h: 352, layers: [['M16 382C2 260 8 130 26 26C32 0 50 -2 56 20C74 130 78 260 66 382Z', LIGHT], ['M24 40C46 90 54 150 48 210C44 270 54 330 66 370', MILK, 5], ['M60 60C40 130 26 200 14 290', FOAM, 4]] };
const OPENER = { w: 66, h: 292, layers: [['M4 322L9 60L17 6C18 0 22 0 26 0H42C46 0 48 0 49 6L57 60L62 322Z', INK], ['M23 14H43L40 46H26Z', AIR], [panes(12, 64, 42, 216, 3, 12), LIGHT]] };
const JINMAO = { w: 62, h: 250, layers: [[spire(31, 0, 40, 4), INK], [[[21, 34, 20], [16, 60, 30], [11, 96, 40], [6, 144, 50], [2, 196, 58]].map(([x, y, w]) => round(x, y, w, 290 - y, 4)).join(''), TEA], [panes(10, 104, 42, 140, 3, 8), FOAM]] };
const BUND = { w: 210, h: 82, layers: [['M0 112V34H58V20H70V34H104V-2L116 -20L128 -2V34H210V112Z', MILK], [oval(116, 14, 8), HOT], [panes(6, 46, 198, 32, 15, 2, [7, 10]), TEA]] };

const LANDMARKS = {
  cn: [[52, slab(46, 150, TEA, LIGHT)], [100, PEARL, 1], [172, JINMAO], [226, OPENER], [284, SHANGHAI_TOWER], [342, slab(58, 176, INK, HOT)], [110, BUND, 2], [318, { ...BUND, w: 210 }, 2]],
  hk: [[60, slab(54, 200, TEA, LIGHT)], [122, { w: 66, h: 296, layers: [[spire(22, 0, 40), MILK], [spire(44, 0, 40), MILK], ['M2 326V110L33 34L64 80V326Z', LIGHT], ['M2 110L64 190L2 270M64 80L2 190L64 290', MILK, 4]] }], [196, { w: 60, h: 320, layers: [['M4 350V40C4 6 20 0 30 0C40 0 56 6 56 40V350Z', INK], [panes(10, 40, 40, 270, 3, 14), LIGHT]] }], [262, slab(48, 220, HOT, MILK)], [322, slab(60, 170, INK, HOT)], [150, { w: 110, h: 86, layers: [['M4 70H106L92 98H18Z', INK], ['M52 66C20 60 14 24 30 2C46 12 54 34 52 66ZM58 66C98 62 100 26 78 4C62 18 58 40 58 66Z', HOT]] }, 3]],
  tw: [[70, slab(50, 140, LIGHT, MILK)], [140, slab(46, 180, DEEP, MILK)], [205, { w: 78, h: 326, layers: [[spire(39, 0, 50, 5), TEA], [Array.from({ length: 8 }, (_, i) => `M${14 - 5} ${46 + i * 27}H${64 + 5}L${61} ${46 + (i + 1) * 27}H17Z`).join(''), TEA], [round(6, 262, 66, 100, 6), TEA], [panes(20, 54, 38, 206, 3, 8), FOAM]] }], [280, slab(56, 160, INK, LIGHT)], [334, slab(44, 200, HOT, MILK)]],
  id: [[70, slab(48, 160, LIGHT, MILK)], [128, slab(44, 200, INK, HOT)], [198, { w: 116, h: 270, layers: [['M46 300L52 40H64L70 300Z', MILK], ['M4 196C18 226 98 226 112 196L98 238H18Z', MILK], [round(14, 238, 88, 60, 6), FOAM], ['M58 4C74 18 70 40 58 42C46 40 42 18 58 4Z', HOT]] }, 1], [270, slab(50, 220, TEA, LIGHT)], [330, slab(52, 150, DEEP, MILK)], [120, mosque(), 2]],
  my: [[62, slab(50, 150, DEEP, MILK)], [190, { w: 150, h: 330, layers: [...[36, 114].flatMap((x) => [[spire(x, 0, 70, 5), MILK], [[[10, 56], [15, 84], [20, 116], [25, 160]].map(([r, y]) => round(x - r, y, r * 2, 370 - y, 7)).join(''), LIGHT], [panes(x - 18, 124, 36, 190, 3, 10), MILK]]), ['M36 190H114M58 236L75 196L92 236', MILK, 8]] }, 1], [308, slab(50, 210, TEA, LIGHT)], [350, slab(40, 140, INK, HOT)], [100, mosque(MILK), 2]],
  sg: [[60, slab(44, 180, LIGHT, MILK)], [104, slab(40, 230, INK, HOT)], [240, { w: 210, h: 190, layers: [['M18 220L30 40H62L52 220ZM88 220L92 40H124L122 220ZM158 220L152 40H184L194 220Z', MILK], ['M0 22C30 8 180 2 210 24C190 48 24 46 0 22Z', TEA], [panes(32, 54, 26, 130, 2, 7), LIGHT], [panes(95, 54, 26, 130, 2, 7), LIGHT], [panes(156, 54, 26, 130, 2, 7), LIGHT]] }, 1], [120, { w: 90, h: 70, layers: [['M45 100C10 96 -6 40 8 10C28 22 38 44 45 70C52 44 62 22 82 10C96 40 80 96 45 100Z', DEEP]] }, 3]],
  jp: [[250, hill(330, 150, LIGHT, MILK)], [90, slab(46, 170, INK, HOT)], [150, { w: 120, h: 290, layers: [[spire(60, 0, 60, 5), HOT], ['M60 50C64 150 84 250 112 320H92C78 280 70 262 60 262C50 262 42 280 28 320H8C36 250 56 150 60 50Z', HOT], [round(40, 124, 40, 16, 5), MILK], [round(30, 204, 60, 18, 5), MILK]] }, 1], [232, slab(50, 120, TEA, LIGHT)], [320, slab(56, 190, INK, LIGHT)]],
  kr: [[110, hill(260, 90, LIGHT)], [110, { w: 60, h: 230, layers: [[spire(30, 0, 60, 4), INK], [round(24, 60, 12, 200, 4), INK], [round(6, 84, 48, 30, 12), HOT], [round(12, 114, 36, 12, 5), MILK]] }], [218, slab(50, 160, DEEP, MILK)], [278, { w: 66, h: 330, layers: [['M4 360C6 220 16 90 26 10L33 0L40 10C50 90 60 220 62 360Z', TEA], [panes(18, 90, 30, 230, 2, 12), LIGHT]] }], [340, slab(46, 180, INK, HOT)], [180, { w: 170, h: 74, layers: [[round(20, 42, 130, 60, 4), MILK], ['M0 40C24 38 40 20 50 4H120C130 20 146 38 170 40C150 52 20 52 0 40Z', INK], [panes(28, 54, 114, 22, 6, 1, [10, 14]), DEEP]] }, 3]],
  sa: [[70, slab(50, 160, LIGHT, MILK)], [140, { w: 84, h: 262, layers: [['M12 292C6 180 10 70 20 0C30 60 54 60 64 0C74 70 78 180 72 292Z', TEA], ['M30 24C34 74 50 74 54 24C52 60 32 60 30 24Z', AIR], [panes(18, 90, 48, 180, 3, 9), LIGHT]] }], [224, { w: 80, h: 236, layers: [['M40 0L76 266H4Z', INK], [oval(40, 72, 15), HOT]] }], [300, slab(56, 190, DEEP, MILK)], [190, mosque(), 2]],
  ae: [[64, { w: 86, h: 200, layers: [[spire(20, 0, 60, 4), MILK], ['M18 230V20C70 50 90 140 78 230Z', MILK], ['M20 60C48 76 64 120 66 200', LIGHT, 5]] }, 1], [160, slab(44, 180, DEEP, MILK)], [226, { w: 86, h: 366, layers: [[spire(43, 0, 90, 4), LIGHT], ['M37 70H49V130H57V190H66V250H76V400H10V280H20V220H29V160H37Z', TEA], [panes(24, 200, 38, 150, 3, 8), FOAM]] }], [300, slab(50, 230, INK, HOT)], [350, slab(44, 170, LIGHT, MILK)]],
  tr: [[70, { w: 74, h: 190, layers: [['M37 0L66 60H8Z', TEA], [round(10, 58, 54, 170, 5), MILK], [panes(14, 70, 46, 30, 4, 1, [6, 12]), TEA]] }], [216, { ...mosque(MILK), w: 210 }, 1], [330, slab(48, 130, DEEP, MILK)], [200, { w: 330, h: 90, layers: [['M10 120V8M320 120V8', INK, 9], ['M-40 30C0 20 4 14 10 10C90 80 240 80 320 10C326 14 340 22 370 30M-40 82H370', INK, 5]] }, -1]],
  eg: [[120, { w: 190, h: 140, layers: [['M95 0L190 170H0Z', HOT], ['M95 0L190 170H120Z', DEEP]] }, 1], [250, { w: 160, h: 110, layers: [['M80 0L160 140H0Z', MILK], ['M80 0L160 140H100Z', FOAM]] }], [330, { w: 110, h: 76, layers: [['M55 0L110 106H0Z', LIGHT]] }], [60, { w: 40, h: 210, layers: [['M10 240L14 24L20 0L26 24L30 240Z', INK]] }]],
  ma: [[110, { w: 66, h: 256, layers: [[round(20, 40, 26, 60, 4), DEEP], [round(6, 84, 54, 210, 4), HOT], [panes(10, 100, 46, 130, 2, 4, [9, 18]), AIR], [spire(33, 6, 42, 4), INK], [oval(33, 22, 6), INK]] }, 1], [240, { w: 230, h: 100, layers: [[round(0, 14, 230, 120, 6), DEEP], ['M20 134V76C20 44 60 44 60 76V134ZM90 134V76C90 44 140 44 140 76V134ZM170 134V76C170 44 210 44 210 76V134Z', INK], [Array.from({ length: 9 }, (_, i) => round(4 + i * 25, 0, 15, 26, 3)).join(''), DEEP]] }]],
  pk: [[80, slab(46, 130, LIGHT, MILK)], [170, { w: 110, h: 250, layers: [[spire(55, 0, 40, 4), MILK], [dome(55, 22, 13, 60), MILK], ['M44 56H66L70 230H40Z', MILK], ['M10 280C24 200 40 206 55 200C70 206 86 200 100 280Z', TEA]] }, 1], [270, mosque(LIGHT), 1], [340, slab(44, 170, INK, HOT)]],
  bd: [[190, { w: 200, h: 210, layers: [['M100 0L190 240H164L100 60L36 240H10Z', MILK], ['M100 70L152 240H130L100 130L70 240H48Z', FOAM], ['M100 140L122 240H78Z', HOT]] }, 1], [70, slab(50, 130, TEA, LIGHT)], [320, slab(50, 160, INK, HOT)]],
  in: [[195, { w: 250, h: 176, layers: [[minaret(12, 14, 210, 10), MILK], [minaret(238, 14, 210, 10), MILK], [dome(125, 0, 42, 130), MILK], [dome(72, 60, 17, 130), MILK], [dome(178, 60, 17, 130), MILK], [round(48, 96, 154, 120, 5), MILK], ['M104 210V140C104 116 146 116 146 140V210Z', LIGHT], [panes(56, 110, 36, 60, 2, 2, [10, 18]), LIGHT], [panes(158, 110, 36, 60, 2, 2, [10, 18]), LIGHT]] }, 1], [50, slab(40, 120, DEEP, MILK)], [345, slab(40, 140, TEA, LIGHT)]],
  ir: [[190, { w: 200, h: 190, layers: [['M50 0H150C146 90 160 170 196 220H140C132 150 122 110 100 110C78 110 68 150 60 220H4C40 170 54 90 50 0Z', MILK], [panes(62, 14, 76, 60, 5, 3), LIGHT]] }, 1], [60, slab(48, 150, TEA, LIGHT)], [330, { w: 60, h: 260, layers: [[spire(30, 0, 60, 4), INK], [round(24, 50, 12, 240, 4), INK], ['M4 66C12 50 48 50 56 66L46 90H14Z', HOT]] }]],
  fr: [[190, { w: 150, h: 312, layers: [[spire(75, 0, 40, 5), TEA], ['M75 24C80 140 100 250 146 342H112C102 300 92 282 75 282C58 282 48 300 38 342H4C50 250 70 140 75 24Z', TEA], [round(50, 150, 50, 11, 4), MILK], [round(34, 226, 82, 14, 4), MILK]] }, 1], [70, slab(90, 78, MILK, DEEP, 5)], [310, slab(100, 92, MILK, DEEP, 5)], [310, { w: 100, h: 116, layers: [['M4 50C10 20 90 20 96 50Z', INK]] }, 1]],
  gb: [[80, { w: 60, h: 250, layers: [['M30 0L48 50H12Z', TEA], [round(10, 46, 40, 240, 4), DEEP], [oval(30, 74, 14), MILK], ['M30 74V65M30 74L36 77', INK, 3], [panes(14, 100, 32, 140, 2, 6, [6, 14]), MILK]] }, 1], [170, { w: 150, h: 150, layers: [[`${oval(75, 75, 68)}`, 'none', 0], ['M75 7C115 7 143 37 143 75C143 113 113 143 75 143C37 143 7 113 7 75C7 37 37 7 75 7ZM75 75L75 7M75 75L143 75M75 75L75 143M75 75L7 75M75 75L123 27M75 75L27 123M75 75L27 27M75 75L123 123', LIGHT, 5], ['M75 75L44 180M75 75L106 180', INK, 7]] }], [262, { w: 66, h: 214, layers: [['M8 244C-4 130 14 30 33 0C52 30 70 130 58 244Z', TEA], ['M8 120C24 170 40 190 58 206M58 100C44 150 26 180 8 200M14 70C28 110 44 130 60 146', LIGHT, 4]] }], [330, { w: 70, h: 300, layers: [['M35 0L66 330H4Z', LIGHT], ['M35 0L44 330M35 0L24 330', MILK, 3]] }]],
  de: [[90, { w: 60, h: 300, layers: [[spire(30, 0, 110, 5), HOT], ['M26 100H34L40 330H20Z', INK], [oval(30, 118, 22), MILK], [panes(12, 113, 36, 10, 5, 1, [4, 6]), INK]] }, 1], [240, { w: 210, h: 126, layers: [[round(6, 26, 198, 24, 4), MILK], [round(0, 48, 210, 14, 4), FOAM], [[10, 48, 82, 116, 150, 186].map((x) => round(x, 60, 16, 100, 4)).join(''), MILK], [round(74, 6, 62, 20, 4), TEA], ['M88 6V-8M105 6V-14M122 6V-8', TEA, 7]] }, 1], [340, slab(44, 160, TEA, LIGHT)]],
  es: [[200, { w: 230, h: 130, layers: [[round(0, 40, 230, 120, 5), HOT], [round(150, 0, 60, 160, 5), DEEP], [round(10, 14, 48, 140, 5), DEEP], ['M74 160V100C74 74 104 74 104 100V160ZM112 160V100C112 74 142 74 142 100V160Z', INK], [panes(156, 16, 48, 40, 2, 1, [12, 22]), INK], [panes(16, 30, 36, 40, 2, 1, [9, 18]), INK]] }, 1], [70, { w: 60, h: 220, layers: [['M4 250C2 120 12 10 30 0C48 10 58 120 56 250Z', LIGHT], [panes(12, 40, 36, 180, 3, 10), MILK]] }], [336, slab(46, 150, TEA, LIGHT)]],
  it: [[110, { w: 96, h: 210, layers: [[Array.from({ length: 7 }, (_, i) => round(28 - i * 3, i * 29 + 18, 60, 24, 6)).reverse().join(''), MILK], [round(40, 0, 42, 20, 6), MILK], [Array.from({ length: 6 }, (_, i) => panes(30 - (i + 1) * 3, (i + 1) * 29 + 20, 56, 18, 5, 1, [6, 12])).join(''), LIGHT]] }, 1], [260, { w: 230, h: 116, layers: [['M4 146V40C40 0 190 0 226 40V146Z', DEEP], ['M160 -4L230 40V60L160 26Z', AIR], [panes(14, 46, 202, 80, 9, 2, [13, 26]), INK]] }, 1]],
  ru: [[110, { w: 76, h: 262, layers: [['M38 0L44 14L38 24L32 14Z', HOT], ['M38 22L56 84H20Z', TEA], [round(18, 82, 40, 60, 4), DEEP], [round(6, 130, 64, 160, 4), HOT], [oval(38, 158, 17), INK], ['M38 158V147M38 158L46 162', MILK, 3]] }, 1], [220, { w: 80, h: 300, layers: [['M14 330C-6 220 30 130 16 20C36 0 56 4 62 16C80 130 44 220 68 330Z', LIGHT], ['M16 40C50 100 30 180 60 300', MILK, 5]] }], [310, { ...mosque(LIGHT), w: 210 }, 1]],
  us: [[70, slab(50, 200, LIGHT, MILK)], [140, { w: 80, h: 326, layers: [[spire(40, 0, 60, 5), INK], [[[28, 48, 24], [20, 80, 40], [10, 130, 60], [2, 210, 76]].map(([x, y, w]) => round(x, y, w, 360 - y, 4)).join(''), INK], [panes(16, 140, 48, 180, 4, 9), HOT]] }], [214, slab(48, 240, TEA, LIGHT)], [304, { w: 96, h: 230, layers: [[round(18, 170, 60, 90, 4), DEEP], ['M30 172C28 130 34 90 48 84C62 90 68 130 66 172Z', LIGHT], ['M60 96L78 44', LIGHT, 11], ['M78 18C88 28 84 42 78 44C72 42 68 28 78 18Z', HOT], [oval(48, 72, 11), LIGHT], ['M38 64L32 52M44 60L42 46M52 60L54 46M58 64L64 52', LIGHT, 4]] }, 1], [350, slab(42, 150, INK, LIGHT)]],
  au: [[210, { w: 260, h: 110, layers: [['M20 100C20 50 60 14 100 4C96 40 92 70 104 100ZM84 100C90 60 120 30 160 24C152 54 150 76 160 100ZM150 100C156 74 180 52 210 48C204 68 204 84 212 100Z', MILK], [round(6, 96, 240, 40, 8), DEEP]] }, 2], [170, { w: 330, h: 130, layers: [['M10 160V100C60 -20 270 -20 320 100V160M-30 110H360M60 110V58M100 110V26M140 110V12M190 110V12M230 110V26M270 110V58', INK, 7]] }, -1], [60, slab(44, 190, TEA, LIGHT)], [345, slab(44, 220, LIGHT, MILK)]],
  nl: [[130, { w: 130, h: 200, layers: [['M42 230L50 84H82L90 230Z', DEEP], ['M46 86C50 60 82 60 86 86Z', INK], ['M66 76L18 12M66 76L118 20M66 76L112 140M66 76L20 132', MILK, 8]] }, 1], [260, { w: 180, h: 110, layers: [['M4 140V30L24 4L44 30V140ZM92 140V30L112 4L132 30V140Z', TEA], ['M48 140V40H56V26H64V14H74V26H82V40H88V140Z', HOT], ['M136 140V40H144V26H152V14H162V26H170V40H176V140Z', MILK], [panes(8, 44, 164, 60, 12, 2, [6, 14]), AIR]] }, 1]],
  br: [[110, hill(220, 170, TEA)], [250, hill(270, 100, LIGHT)], [320, slab(44, 130, DEEP, MILK)], [200, { w: 150, h: 60, layers: [['M0 4L150 40', INK, 4], [round(60, 24, 34, 22, 7), HOT]] }, 1]],
  mx: [[190, { w: 250, h: 150, layers: [[Array.from({ length: 6 }, (_, i) => round(20 * i, 128 - i * 22, 250 - 40 * i, 60 + i * 22, 4)).join(''), HOT], [round(98, 0, 54, 24, 4), DEEP], ['M108 180L116 22H134L142 180Z', DEEP]] }, 1], [50, slab(40, 180, TEA, LIGHT)], [345, slab(42, 210, INK, LIGHT)]],
  th: [[70, slab(50, 160, LIGHT, MILK)], [150, { w: 70, h: 320, layers: [[round(2, 0, 66, 350, 5), TEA], ['M46 60H68V84H56V108H68V130H40V108H46Z', AIR], ['M2 190H20V214H12V236H2Z', AIR], [panes(8, 20, 34, 300, 2, 14), LIGHT]] }], [250, { w: 130, h: 220, layers: [[spire(65, 0, 60, 5), HOT], ['M65 30C70 100 84 130 92 150H38C46 130 60 100 65 30Z', DEEP], ['M30 150H100L118 250H12Z', HOT]] }, 1], [340, slab(46, 200, INK, HOT)]],
  vn: [[70, { w: 66, h: 250, layers: [['M8 280C0 170 16 50 33 0C50 50 66 170 58 280Z', LIGHT], ['M44 86C60 82 74 86 78 92C70 100 56 100 46 98Z', INK]] }], [150, slab(48, 160, DEEP, MILK)], [220, { w: 84, h: 336, layers: [[spire(42, 0, 50, 4), TEA], [[[34, 40, 16], [26, 74, 32], [18, 116, 48], [10, 170, 64], [2, 236, 80]].map(([x, y, w]) => round(x, y, w, 370 - y, 4)).join(''), TEA], [panes(16, 180, 52, 140, 4, 7), LIGHT]] }], [310, slab(56, 190, INK, HOT)]],
  kz: [[110, { w: 96, h: 240, layers: [['M42 270L30 90L48 120L66 90L54 270ZM22 60C26 90 40 100 48 112C56 100 70 90 74 60', MILK], [oval(48, 48, 24), HOT]] }, 1], [260, { w: 200, h: 180, layers: [['M6 210C40 170 96 90 120 0C130 80 160 170 196 210Z', LIGHT], ['M120 0C110 90 90 160 70 210M120 0C124 90 130 160 140 210', MILK, 4]] }, 1]],
  uz: [[190, { w: 270, h: 160, layers: [[minaret(12, 0, 190, 14), TEA], [minaret(258, 0, 190, 14), TEA], [dome(60, 40, 24, 190), LIGHT], [dome(210, 40, 24, 190), LIGHT], [round(84, 14, 102, 180, 5), HOT], ['M104 190V96C104 50 166 50 166 96V190Z', INK], [round(28, 100, 214, 90, 5), DEEP], ['M104 190V110H166V190Z', INK]] }, 1]],
  ca: [[80, slab(50, 200, LIGHT, MILK)], [170, { w: 60, h: 356, layers: [[spire(30, 0, 120, 5), HOT], ['M26 110H34L42 390H18Z', INK], [round(4, 126, 52, 20, 9), HOT], [round(12, 146, 36, 10, 5), MILK]] }, 1], [250, slab(54, 230, TEA, LIGHT)], [320, slab(50, 170, INK, HOT)]],
};
const SAME = { mo: 'hk', bn: 'my', qa: 'ae', kw: 'ae', bh: 'ae', om: 'sa', jo: 'sa', ye: 'sa', sy: 'sa', ps: 'sa', iq: 'sa', lb: 'sa', dz: 'ma', tn: 'ma', ly: 'ma', af: 'pk', mv: 'my', at: 'de', ch: 'de', be: 'nl', lu: 'nl', pt: 'es', va: 'it', sm: 'it', mt: 'it', mc: 'fr', by: 'ru', kg: 'kz', tj: 'uz', tm: 'uz', az: 'kz', nz: 'au', la: 'th', kh: 'th', mm: 'th', ie: 'gb', im: 'gb', sd: 'eg', gt: 'mx', pe: 'mx', ba: 'tr', al: 'tr', xk: 'tr' };

/** A skyline for places without a drawing of their own. Always the same one for the same place. */
function skyline(place) {
  let seed = place.charCodeAt(0) * 31 + place.charCodeAt(1) * 7;
  const next = (from, to) => { seed = (seed * 9301 + 49297) % 233280; return from + (seed / 233280) * (to - from); };
  const tones = [[TEA, LIGHT], [INK, HOT], [LIGHT, MILK], [DEEP, MILK], [HOT, MILK], [MILK, DEEP]];
  const list = [[next(80, 300), hill(next(240, 330), next(70, 130), next(0, 1) > 0.5 ? LIGHT : FOAM)]];
  for (let i = 0; i < 6; i += 1) { const [fill, lit] = tones[Math.floor(next(0, 5.99))]; const w = Math.round(next(42, 62)); const high = Math.round(next(100, 260)); list.push([38 + i * 62, i % 3 === 1 ? steps(w + 10, high + 40, 4, fill, lit) : slab(w, high, fill, lit)]); }
  return list;
}

// --- On the screen -------------------------------------------------------------------------------------

const draw = (layers) => () => layers.map(([d, fill, width]) => { const [path, line] = d.split('|'); return line ? { d: path, line: fill, width: Number(line) } : width ? { d: path, line: fill, width } : { d: path, fill }; });
const CLOUD = [['M20 44C4 44 0 26 16 22C16 6 42 2 50 14C62 4 86 10 84 26C98 28 98 44 82 44Z', MILK]];
const BOAT = [['M6 26H94L80 46H20Z', INK], [round(30, 10, 40, 18, 5), MILK], ['M58 10V-4', HOT, 7]];
const BIRD = [['M2 14C8 2 16 4 20 12C24 4 32 2 38 14', INK, 5]];

/** Shows the city of a place and resolves when the person has gone on. `under` runs while the city covers the screen. */
export async function showCity({ place, x = 0, y = 0, unknown, changed, under }) {
  if (isCalm()) { await changed; under(); return; }
  const stage = h('div', { id: 'stage', style: { background: 'var(--air)' } });
  const scale = Math.min(1.7, window.innerWidth / 390, (window.innerHeight * 0.64) / 350);
  const ground = window.innerHeight * 0.17;
  const town = h('div', { style: { position: 'absolute', left: '50%', bottom: `${ground}px`, width: '390px', height: '0', transform: `translateX(-50%) scale(${scale})`, 'transform-origin': '50% 100%' } });
  const put = (cx, { w, h: high, layers }, depth, bottom = 0) => {
    const node = h('div', { style: { position: 'absolute', left: `${cx - w / 2}px`, bottom: `${bottom}px`, width: `${w}px`, height: `${high}px`, 'z-index': depth, 'touch-action': 'none', cursor: 'grab' } });
    return { node, jelly: wobbly(node, draw(layers), { view: [w, high], soft: 2.1 }) };
  };
  const list = LANDMARKS[place] ?? LANDMARKS[SAME[place]] ?? skyline(place);
  const buildings = list.map(([cx, one, depth = 0]) => ({ ...put(cx, one, depth), high: one.h }));
  town.append(...buildings.map(({ node }) => node));
  const sun = put(320, { w: 84, h: 84, layers: [[oval(42, 42, 40), HOT]] }, -3, 250);
  const clouds = [[40, 300], [190, 350], [340, 325]].map(([cx, high], i) => ({ ...put(cx, { w: 100, h: 48, layers: CLOUD }, i ? -2 : 4, high), way: i % 2 ? -1 : 1, i }));
  const boats = [[60, 5], [300, 5]].map(([cx, depth], i) => ({ ...put(cx, { w: 100, h: 50, layers: BOAT }, depth, -30 - i * 24), way: i ? -1 : 1, at: cx }));
  const birds = [0, 1, 2].map((i) => ({ ...put(0, { w: 40, h: 18, layers: BIRD }, 3, 250 + i * 26), i }));
  town.prepend(sun.node, ...clouds.map(({ node }) => node));
  town.append(...birds.map(({ node }) => node));
  const harbour = town.cloneNode(false); // in front of the water
  harbour.append(...boats.map(({ node }) => node));
  const waves = [0, 1].map((i) => shape('path', { fill: i ? 'var(--tea)' : 'var(--light)' }));
  const water = shape('svg', {}, waves);
  water.style.cssText = `position:absolute;left:0;bottom:0;width:100%;height:${ground + 24}px;pointer-events:none;overflow:visible`;
  const greeting = h('div', { class: 'greeting' });
  stage.append(town, water, harbour, greeting);
  document.body.append(stage);

  stage.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.hypot(window.innerWidth, window.innerHeight) * 1.1}px at ${x}px ${y}px)` }], { duration: 620, easing: 'cubic-bezier(.5, 0, .3, 1)' });
  buildings.forEach(({ node, high, jelly }, i) => {
    node.animate([{ transform: `translateY(${high + 60}px) scaleX(.7)` }, { transform: 'none' }], { duration: 760, delay: 320 + i * 95, easing: 'cubic-bezier(.25, 1.55, .45, 1)', fill: 'backwards' });
    setTimeout(() => jelly.land(1.1), 760 + i * 95);
  });
  let touched = performance.now() + 900;
  stage.addEventListener('pointerdown', () => { touched = performance.now() + 700; });
  stage.addEventListener('pointermove', (event) => { if (event.buttons || event.pointerType !== 'mouse') touched = performance.now() + 700; });
  const stop = move((passed, time) => {
    if (!stage.isConnected) return false;
    const [w, high] = [window.innerWidth, ground + 24];
    waves.forEach((path, i) => { let d = `M-5 ${high + 5}`; for (let at = -5; at <= w + 10; at += 12) d += `L${at} ${(12 + i * 11 + Math.sin(at * 0.016 + time * (1.5 - i * 0.4) + i) * 6 + Math.sin(at * 0.03 - time) * 3).toFixed(1)}`; path.setAttribute('d', `${d}L${w + 10} ${high + 5}Z`); });
    for (const { node, way, i } of clouds) node.style.translate = `${Math.sin(time * 0.16 * way + i * 2) * 60}px 0`;
    for (const boat of boats) { boat.at += boat.way * 14 * passed; if (boat.at > 440) boat.at = -40; if (boat.at < -40) boat.at = 440; boat.node.style.translate = `${(boat.at - 60).toFixed(1)}px ${(Math.sin(time * 1.4 + boat.way) * 4).toFixed(1)}px`; boat.node.style.rotate = `${(Math.sin(time * 1.2 + boat.way) * 4).toFixed(1)}deg`; }
    for (const { node, i } of birds) node.style.translate = `${((time * 34 + i * 46) % 500) - 60}px ${Math.sin(time * 3 + i) * 8}px`;
    if (Math.random() < passed * 1.3) buildings[Math.floor(Math.random() * buildings.length)].jelly.nudge(0.5);
    return true;
  });

  await Promise.all([wait(640), changed]);
  under();
  let go;
  const gone = new Promise((resolve) => { go = resolve; });
  greeting.append(h('p', { class: 'huge' }, t('city.hi', { place: placeName(place) })), h('p', { class: 'rise', style: { '--i': 5 } }, unknown ? t('place.other', { place: placeName(place) }) : t('city.poke')));
  fit(greeting.querySelector('.huge'));
  stage.append(h('div', { class: 'go rise', style: { '--i': 9 } }, button(t('go'), () => go(), { kind: 'main', icon: 'next' })));
  const watch = setInterval(() => { if (performance.now() - touched > 3600) go(); }, 200);
  await gone;
  clearInterval(watch);
  for (const layer of [town, harbour]) layer.animate([{ transform: `translateX(-50%) scale(${scale})` }, { transform: `translate(-50%, ${window.innerHeight * 0.75}px) scale(${scale * 0.9})` }], { duration: 520, easing: 'cubic-bezier(.6, -.3, .8, .6)', fill: 'forwards' });
  greeting.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
  await wait(430);
  await stage.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 330, easing: 'ease-in' }).finished;
  stop();
  stage.remove();
}
