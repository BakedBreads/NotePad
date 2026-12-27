// Lists what is missing or broken in the files in app/lang/. The same rules are in tests/i18n.test.mjs.
import { readFileSync, readdirSync } from 'node:fs';
const read = (file) => new Map(readFileSync(new URL(`../app/lang/${file}`, import.meta.url), 'utf8').split('\n').filter((line) => line && !line.startsWith('#')).map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
const braces = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join();
const english = read('en.txt');
for (const file of readdirSync(new URL('../app/lang/', import.meta.url)).filter((name) => name !== 'en.txt')) {
  const other = read(file);
  const missing = [...english.keys()].filter((key) => !other.get(key));
  const extra = [...other.keys()].filter((key) => !english.has(key));
  const broken = [...english].filter(([key, text]) => other.has(key) && braces(text) !== braces(other.get(key))).map(([key]) => key);
  const same = [...english].filter(([key, text]) => text.length > 14 && other.get(key) === text).map(([key]) => key);
  console.log(`${file.padEnd(8)} ${other.size}/${english.size}`, missing.length ? `missing: ${missing.join(' ')}` : '', extra.length ? `extra: ${extra.join(' ')}` : '', broken.length ? `braces: ${broken.join(' ')}` : '', same.length ? `still English: ${same.join(' ')}` : '');
}
