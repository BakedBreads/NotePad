// Reads photos in the background, so the screen never freezes. The two AI models
// and the engine that runs them are downloaded once and then kept on the phone.
import * as ort from '../vendor/onnx/ort.wasm.min.mjs';
import { readPage } from './lines.js';

const KEPT = 'halal-reader-v1';
const MODELS = new URL('../reader/v1/', import.meta.url).href;
const ENGINE = new URL('../vendor/onnx/', import.meta.url).href;
const SIZES = { 'ort-wasm-simd-threaded.wasm': 14.85, 'lines.onnx': 0.94, 'latin.onnx': 6.35, 'cjk.onnx': 8.8, 'korean.onnx': 4.6, 'arabic.onnx': 4, 'cyrillic.onnx': 4.05, 'thai.onnx': 4, 'greek.onnx': 3.95 }; // in MB, to show how far a download is

let report = () => {}; // tells the page about downloads
const coming = new Map(); // files on their way, and how much of each has arrived

/** Counts files that still have to be fetched, so that the progress only ever goes up. */
async function expect(urls) {
  const store = await caches.open(KEPT).catch(() => undefined);
  for (const url of urls) {
    const name = url.split('/').at(-1);
    if (SIZES[name] && !coming.has(name) && !await store?.match(url)) coming.set(name, [0, SIZES[name] * 1e6]);
  }
}

/** Gets a file from the phone's store, or downloads and keeps it. */
async function load(url) {
  const name = url.split('/').at(-1);
  const store = await caches.open(KEPT).catch(() => undefined); // private windows have no store
  const kept = await store?.match(url);
  if (kept) return kept;
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${name}: ${reply.status}`);
  const total = (SIZES[name] ?? 0) * 1e6;
  coming.set(name, [0, total]);
  const parts = [];
  for (const stream = reply.body.getReader(); ;) {
    const { done, value } = await stream.read();
    if (done) break;
    parts.push(value);
    coming.get(name)[0] += value.length;
    const sum = (i) => [...coming.values()].reduce((all, file) => all + file[i], 0);
    if (total) report(Math.min(0.99, sum(0) / sum(1)));
  }
  coming.set(name, [total, total]);
  const whole = new Response(new Blob(parts), { headers: { 'Content-Type': reply.headers.get('Content-Type') ?? 'application/octet-stream' } });
  await store?.put(url, whole.clone()).catch(() => {}); // a full phone only means that it is downloaded again
  return whole;
}
const bytes = async (url) => new Uint8Array(await (await load(url)).arrayBuffer());

let engine;
/** Starts the engine, with `threads` parts of the phone's processor working together. */
function start(threads) {
  engine ??= bytes(`${ENGINE}ort-wasm-simd-threaded.wasm`).then((binary) => {
    ort.env.wasm.wasmBinary = binary.buffer;
    ort.env.wasm.wasmPaths = { mjs: `${ENGINE}ort-wasm-simd-threaded.mjs` };
    ort.env.wasm.numThreads = threads;
    ort.env.logLevel = 'error';
  });
  return engine;
}

const sessions = new Map();
/** A model as a function: numbers in, numbers out. */
function model(name, threads) {
  if (!sessions.has(name)) {
    const session = Promise.all([bytes(`${MODELS}${name}.onnx`), start(threads)]).then(([file]) => ort.InferenceSession.create(file, { executionProviders: ['wasm'], logSeverityLevel: 3 }));
    session.catch(() => sessions.delete(name));
    sessions.set(name, session);
  }
  return sessions.get(name).then((session) => async (input, dims) => (await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, dims) }))[session.outputNames[0]]);
}

const letters = (name) => load(`${MODELS}${name}.json`).then((reply) => reply.json());

self.onmessage = async ({ data: { id, picture, options, threads, fetchOnly } }) => {
  const send = (message) => self.postMessage({ id, ...message });
  report = (part) => send({ step: 'download', part });
  coming.clear();
  try {
    await expect([`${ENGINE}ort-wasm-simd-threaded.wasm`, `${MODELS}lines.onnx`, `${MODELS}${options?.alphabet ?? ((fetchOnly ?? options?.likely)?.includes('cjk') ? 'cjk' : 'latin')}.onnx`]);
    if (fetchOnly) {
      const models = [...(fetchOnly.includes('cjk') ? [] : ['latin']), ...fetchOnly].flatMap((name) => [`${MODELS}${name}.onnx`, `${MODELS}${name}.json`]);
      for (const url of [`${ENGINE}ort-wasm-simd-threaded.wasm`, `${MODELS}lines.onnx`, ...models]) await load(url);
      send({ done: true });
      return;
    }
    const find = await model('lines', threads);
    const page = await readPage(picture, {
      find: async (input, dims) => (await find(input, dims)).data,
      alphabet: async (name) => { const [read, list] = await Promise.all([model(name, threads), letters(name)]); return { read, letters: list }; },
    }, { ...options, onProgress: (done, total) => send({ step: 'read', done, total }) });
    send({ done: true, page });
  } catch (error) {
    send({ error: String(error?.message ?? error).slice(0, 200) });
  }
};
