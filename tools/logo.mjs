// Bao as a still picture, from the shapes in app/js/world/bao.js.
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/js/world/bao.js', import.meta.url), 'utf8');
const grab = (pattern) => pattern.exec(source)[1];
export const shapes = {
  body: grab(/const BODY = '([^']+)'/), shade: grab(/const SHADE = '([^']+)'/), sign: grab(/ask: \['([^']+)'/), smile: grab(/happy: '([^']+)'/), calm: grab(/calm: '([^']+)'/),
  folds: [...grab(/const FOLDS = \[([^\]]+)\]/).matchAll(/'([^']+)'/g)].map(([, d]) => d),
};
export const oval = (cx, cy, rx, ry = rx, more = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${more}/>`;

/** For index.html: the same Bao as createBao() draws, so nobody sees the change when the scripts have arrived. */
export const firstBao = () => `<svg class="bao" viewBox="0 0 160 236" aria-hidden="true"><path class="steam" d="${shapes.sign}"/>`
  + `<g class="milk">${oval(14, 186, 13, 17)}${oval(146, 186, 13, 17)}</g><path class="milk" d="${shapes.body}"/><path class="foam" d="${shapes.shade}"/>${shapes.folds.map((d) => `<path class="fold" d="${d}"/>`).join('')}`
  + `<g class="cheek">${oval(38, 184, 11, 8)}${oval(122, 184, 11, 8)}</g>${[58, 102].map((x) => `<g class="eye">${oval(x, 173, 8.5, 11, ' class="ink"')}${oval(x + 3, 169, 3, 3, ' class="milk"')}</g>`).join('')}<path class="ink" d="${shapes.calm}"/></svg>`;
