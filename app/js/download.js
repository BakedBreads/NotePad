// Gets the app's own files over a line that may be slow, break off or go
// silent. A slow line is left alone. A silent or broken one is tried again.

const rest = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * The bytes of a file. Nothing may arrive for at most `silence` ms. After a
 * failure it rests for `pause` ms, then longer and longer. `tries` is how often
 * it may fail, and `wanted` says whether anyone still waits for the file.
 * `onPart` hears how many bytes are here, `onTrouble` that a try failed.
 */
export async function download(url, { fetch = globalThis.fetch, silence = 12000, pause = 1500, tries = Infinity, wanted = () => true, onPart = () => {}, onTrouble = () => {} } = {}) {
  for (let failed = 1; ; failed += 1) {
    const stop = new AbortController();
    let timer;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), silence); };
    try {
      alive();
      const reply = await fetch(url, { signal: stop.signal });
      if (!reply.ok) throw new Error(`${url.split('/').at(-1)}: ${reply.status}`);
      const parts = [];
      let size = 0;
      for (const stream = reply.body.getReader(); ;) {
        alive();
        const { done, value } = await stream.read();
        if (done) break;
        parts.push(value);
        size += value.length;
        onPart(size);
      }
      return new Uint8Array(await new Blob(parts).arrayBuffer());
    } catch (error) {
      const problem = stop.signal.aborted ? new Error('Failed to fetch') : error;
      if (failed >= tries || !wanted()) throw problem;
      onTrouble(problem);
    } finally {
      clearTimeout(timer);
    }
    await rest(Math.min(pause * 2 ** (failed - 1), 12000));
  }
}

/**
 * Files that are downloaded once and then kept in the phone's store under the
 * name `shelf`. `sizes` says how many MB a file has, so that `onPart` can hear
 * which part of everything announced with `expect` has arrived. All other
 * options go to `download`.
 */
export function createKeeper({ shelf, store = globalThis.caches, sizes = {}, onPart = () => {}, ...line }) {
  const files = new Map(); // by name: how much is here, how much it will be, and the download itself
  const nameOf = (url) => url.split('/').at(-1);
  const sum = (key) => [...files.values()].reduce((all, file) => all + file[key], 0);
  const open = async () => { try { return await store.open(shelf); } catch { return undefined; } }; // private windows have none

  async function fetchAndKeep(url, file) {
    const tell = (got) => { file.got = Math.min(got, file.size); if (file.size) onPart(Math.min(0.99, sum('got') / sum('size'))); };
    const bytes = await download(url, { ...line, onPart: tell, onTrouble: () => tell(0) });
    await (await open())?.put(url, new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {}); // a full phone only means that it is downloaded again
    return bytes;
  }

  return {
    /** Announces files, so that the progress counts all of them from the start. */
    async expect(urls) {
      for (const [name, file] of files) if (!file.coming) files.delete(name);
      const kept = await open();
      for (const url of urls) {
        const name = nameOf(url);
        if (sizes[name] && !files.has(name) && !await kept?.match(url)) files.set(name, { got: 0, size: sizes[name] * 1e6 });
      }
    },
    /** The bytes of a file, from the phone or downloaded. Two who ask at once share one download. */
    async get(url) {
      const kept = await (await open())?.match(url);
      if (kept) return new Uint8Array(await kept.arrayBuffer());
      const name = nameOf(url);
      if (!files.has(name)) files.set(name, { got: 0, size: (sizes[name] ?? 0) * 1e6 });
      const file = files.get(name);
      file.coming ??= fetchAndKeep(url, file).finally(() => { file.coming = undefined; });
      return file.coming;
    },
  };
}
