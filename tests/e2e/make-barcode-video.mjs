// Draws a real EAN-13 barcode and turns it into the video that the fake camera
// plays. Needs ffmpeg. Run once: node tests/e2e/make-barcode-video.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const flip = (bits) => [...bits].map((bit) => (bit === '1' ? '0' : '1')).join('');
const G = L.map((bits) => [...flip(bits)].reverse().join(''));

export function ean13(code) {
  const [first, ...rest] = [...code].map(Number);
  const left = rest.slice(0, 6).map((digit, i) => (PARITY[first][i] === 'L' ? L : G)[digit]).join('');
  return `101${left}01010${rest.slice(6).map((digit) => flip(L[digit])).join('')}101`;
}

const [width, height, unit] = [640, 480, 4];
const bits = ean13('4001686301265');
const start = Math.round((width - bits.length * unit) / 2);
const pixels = Buffer.alloc(width * height * 3, 205);
for (let y = 130; y < 350; y += 1) {
  for (let x = start - 40; x < start + bits.length * unit + 40; x += 1) {
    const bit = bits[Math.floor((x - start) / unit)] === '1' && x >= start;
    pixels.fill(bit ? 18 : 246, (y * width + x) * 3, (y * width + x) * 3 + 3);
  }
}
const folder = new URL('./fixtures/', import.meta.url).pathname;
writeFileSync(`${folder}barcode.ppm`, Buffer.concat([Buffer.from(`P6 ${width} ${height} 255\n`), pixels]));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', `${folder}barcode.ppm`, '-t', '1', '-r', '10', '-pix_fmt', 'yuvj420p', '-q:v', '4', `${folder}barcode.mjpeg`]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=640x480:r=10', '-t', '1', '-pix_fmt', 'yuvj420p', '-q:v', '8', `${folder}blank.mjpeg`]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${folder}barcode.ppm`, `${folder}label.jpg`]);
rmSync(`${folder}barcode.ppm`);
