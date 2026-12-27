// Writes app/lang/zh-Hant.txt from app/lang/zh.txt. Run it after changing zh.txt.
import { readFileSync, writeFileSync } from 'node:fs';
import { traditional } from './hant.mjs';

const lang = new URL('../app/lang/', import.meta.url);
const lines = readFileSync(new URL('zh.txt', lang), 'utf8').split('\n').map((line) => {
  const at = line.indexOf('=');
  // What stands on packs and signs in mainland China stays as it is written there.
  return at < 0 ? line : line.slice(0, at + 1) + line.slice(at + 1).split(/(配料|兰州拉面|新疆菜|清真)/).map((part, i) => (i % 2 ? part : traditional(part))).join('');
});
writeFileSync(new URL('zh-Hant.txt', lang), lines.join('\n'));
