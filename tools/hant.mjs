// Turns simplified Chinese into the traditional Chinese of Taiwan, with the
// tables of OpenCC (Apache 2.0) in .cache/opencc/dict/. The longest match wins.
const root = new URL('../.cache/opencc/dict/', import.meta.url);
const table = async (...names) => {
  const pairs = new Map();
  for (const name of names) for (const line of (await import(new URL(`${name}.js`, root))).default.split('|')) { const [from, to] = line.split(' '); if (!pairs.has(from)) pairs.set(from, to); }
  return { pairs, longest: Math.max(...[...pairs.keys()].map((key) => key.length)) };
};
const steps = [await table('STPhrases', 'STCharacters'), await table('TWPhrases'), await table('TWVariantsPhrases', 'TWVariants')];
// Words that a machine gets wrong here.
const BY_HAND = [['後臺', '控制台'], ['臺', '台'], ['箇中國', '個中國'], ['貼上到', '貼到'], ['條形碼', '條碼'], ['沒有載入出來', '沒有載入成功'], ['新增到主螢幕', '加入主畫面'], ['再點“新增”', '再點“加入”'], ['全屏', '全螢幕'], ['手機號', '手機號碼'], ['幫助和反饋', '幫助和意見'], ['郵箱', '電子郵件'], ['應用', 'App'], ['“', '「'], ['”', '」']];

export function traditional(text) {
  let result = text;
  for (const { pairs, longest } of steps) {
    let out = '';
    for (let i = 0; i < result.length;) {
      let size = Math.min(longest, result.length - i);
      while (size > 1 && !pairs.has(result.slice(i, i + size))) size -= 1;
      out += pairs.get(result.slice(i, i + size)) ?? result.slice(i, i + size);
      i += size;
    }
    result = out;
  }
  for (const [from, to] of BY_HAND) result = result.replaceAll(from, to);
  return result.replace(/(\p{Script=Han})App/gu, '$1 App').replace(/App(\p{Script=Han})/gu, 'App $1');
}
