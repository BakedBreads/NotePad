// Draws the app icon: a crescent moon cut out of a barcode. Needs Playwright.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const folder = new URL('../app/icons/', import.meta.url);

/** `size` is how much of the square the moon fills; `corner` rounds the square. */
function icon(size, corner) {
  const r = 256 * size;
  const bars = [3, 1.2, 2, 1, 3.4, 1.2, 1, 2.4, 1.2, 2, 1];
  const gap = 0.72;
  const unit = (2 * r) / (bars.reduce((sum, width) => sum + width, 0) + gap * (bars.length - 1));
  const middle = 256 + r * 0.07; // the moon is heavier on the left, so it sits a little right of centre
  let x = middle - r;
  const drawn = bars.slice(0, -1).map((width) => { // the last bar would only leave a speck at the tip
    const bar = `<rect x="${x.toFixed(1)}" y="${(256 - r).toFixed(1)}" width="${(width * unit).toFixed(1)}" height="${(2 * r).toFixed(1)}"/>`;
    x += (width + gap) * unit;
    return bar;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><mask id="m"><circle cx="${middle.toFixed(1)}" cy="256" r="${r.toFixed(1)}" fill="#fff"/><circle cx="${(middle + r * 0.42).toFixed(1)}" cy="${(256 - r * 0.2).toFixed(1)}" r="${(r * 0.76).toFixed(1)}" fill="#000"/></mask></defs><rect width="512" height="512" rx="${corner}" fill="#37c871"/><g fill="#04150b" mask="url(#m)">${drawn}</g></svg>`;
}

writeFileSync(new URL('icon.svg', folder), `${icon(0.74, 112)}\n`);
const browser = await chromium.launch();
for (const [name, size, svg] of [['icon-192', 192, icon(0.74, 112)], ['icon-512', 512, icon(0.74, 112)], ['icon-maskable-512', 512, icon(0.56, 0)], ['apple-180', 180, icon(0.7, 0)]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: new URL(`${name}.png`, folder).pathname, omitBackground: true });
  await page.close();
}
await browser.close();
