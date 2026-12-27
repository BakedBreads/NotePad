// Reads barcodes in the background, so the waves never stutter. zxing, compiled
// to WebAssembly, does it on phones without a barcode reader of their own.
import { download } from './download.js';

const PARTS = ['reader/index.js', 'share.js', 'zxing_reader.wasm'].map((file) => new URL(`../vendor/zxing/${file}`, import.meta.url).href);
const FORMATS = ['EAN13', 'EAN8', 'UPCA', 'UPCE'];

// All of it is here before it starts, because browsers may remember a program that did not arrive.
const reader = (async () => {
  const [, , engine] = await Promise.all(PARTS.map((part) => download(part, { onTrouble: () => self.postMessage({ trouble: true }) })));
  const { prepareZXingModule, readBarcodes } = await import(PARTS[0]);
  await prepareZXingModule({ overrides: { wasmBinary: engine.buffer }, fireImmediately: true });
  self.postMessage({ ready: true });
  return readBarcodes;
})();
reader.catch((error) => self.postMessage({ broken: String(error?.message ?? error) }));

self.onmessage = async ({ data: { id, picture } }) => {
  try {
    const found = await (await reader)(picture, { formats: FORMATS, tryHarder: true, maxNumberOfSymbols: 1 });
    self.postMessage({ id, found: found.filter(({ isValid }) => isValid !== false).map(({ text, format }) => ({ text, format: String(format) })) });
  } catch (error) {
    self.postMessage({ id, broken: String(error?.message ?? error) });
  }
};
