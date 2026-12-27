// Draws the app's icons from the logo in app/js/world/bao.js. Needs Playwright.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const folder = new URL('../app/icons/', import.meta.url);
const source = readFileSync(new URL('../app/js/world/bao.js', import.meta.url), 'utf8');
const grab = (pattern) => pattern.exec(source)[1];
const oval = (cx, cy, rx, ry = rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"`;
const [body, shade, sign, smile] = [grab(/const BODY = '([^']+)'/), grab(/const SHADE = '([^']+)'/), grab(/ask: \['([^']+)'/), grab(/happy: '([^']+)'/)];
const folds = [...grab(/const FOLDS = \[([^\]]+)\]/).matchAll(/'([^']+)'/g)].map(([, d]) => d);

/** `room` is how much of the square the logo fills. */
const icon = (room) => {
  const scale = (512 * room) / 236;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#2c3bc9" d="M0 0h512v512H0z"/><g transform="translate(${(512 - 160 * scale) / 2} ${(512 - 236 * scale) / 2}) scale(${scale})">
<path d="${sign}" fill="none" stroke="#fff" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/><path fill="#fff" d="${body}"/><path fill="#dde2ff" d="${shade}"/>${folds.map((d) => `<path d="${d}" fill="none" stroke="#dde2ff" stroke-width="7" stroke-linecap="round"/>`).join('')}
${oval(57, 176, 11, 14)} fill="#17123a"/>${oval(103, 176, 11, 14)} fill="#17123a"/>${oval(61, 170, 4)} fill="#fff"/>${oval(107, 170, 4)} fill="#fff"/>${oval(33, 194, 12, 9)} fill="#ff9dbb"/>${oval(127, 194, 12, 9)} fill="#ff9dbb"/><path fill="#17123a" d="${smile}"/></g></svg>\n`;
};
writeFileSync(new URL('icon.svg', folder), icon(0.86));
const browser = await chromium.launch();
for (const [name, size, room] of [['icon-192', 192, 0.86], ['icon-512', 512, 0.86], ['apple-180', 180, 0.84], ['icon-maskable-512', 512, 0.66]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${icon(room)}`);
  await page.screenshot({ path: new URL(`${name}.png`, folder).pathname });
  await page.close();
}
await browser.close();
