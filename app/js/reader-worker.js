// Reads photos in the background, so the screen never freezes. The two AI models
// and the engine that runs them are downloaded once and then kept on the phone.
import * as ort from '../vendor/onnx/ort.wasm.min.mjs';
import { createKeeper } from './download.js';
import { readPage } from './lines.js';

const KEPT = 'halal-reader-v1';
const MODELS = new URL('../reader/v1/', import.meta.url).href;
const ENGINE = new URL('../vendor/onnx/', import.meta.url).href;
const SIZES = { 'ort-wasm-simd-threaded.wasm': 14.85, 'lines.onnx': 0.94, 'latin.onnx': 6.35, 'cjk.onnx': 8.8, 'korean.onnx': 4.6, 'arabic.onnx': 4, 'cyrillic.onnx': 4.05, 'thai.onnx': 4, 'greek.onnx': 3.95 }; // in MB, to show how far a download is

let report = () => {}; // tells the page about downloads
const files = createKeeper({ shelf: KEPT, sizes: SIZES, tries: 4, wanted: () => navigator.onLine !== false, onPart: (part) => report(part) });

let engine;
/** Starts the engine, with `threads` parts of the phone's processor working together. */
function start(threads) {
  engine ??= files.get(`${ENGINE}ort-wasm-simd-threaded.wasm`).then((binary) => {
    ort.env.wasm.wasmBinary = binary.buffer;
    ort.env.wasm.wasmPaths = { mjs: `${ENGINE}ort-wasm-simd-threaded.mjs` };
    ort.env.wasm.numThreads = threads;
    ort.env.logLevel = 'error';
  });
  engine.catch(() => { engine = undefined; });
  return engine;
}

const sessions = new Map();
/** A model as a function: numbers in, numbers out. */
function model(name, threads) {
  if (!sessions.has(name)) {
    const session = Promise.all([files.get(`${MODELS}${name}.onnx`), start(threads)]).then(([file]) => ort.InferenceSession.create(file, { executionProviders: ['wasm'], logSeverityLevel: 3 }));
    session.catch(() => sessions.delete(name));
    sessions.set(name, session);
  }
  return sessions.get(name).then((session) => async (input, dims) => (await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, dims) }))[session.outputNames[0]]);
}

const letters = async (name) => JSON.parse(new TextDecoder().decode(await files.get(`${MODELS}${name}.json`)));

self.onmessage = async ({ data: { id, picture, options, threads, fetchOnly } }) => {
  const send = (message) => self.postMessage({ id, ...message });
  report = (part) => send({ step: 'download', part });
  try {
    await files.expect([`${ENGINE}ort-wasm-simd-threaded.wasm`, `${MODELS}lines.onnx`, `${MODELS}${options?.alphabet ?? ((fetchOnly ?? options?.likely)?.includes('cjk') ? 'cjk' : 'latin')}.onnx`]);
    if (fetchOnly) {
      const models = [...(fetchOnly.includes('cjk') ? [] : ['latin']), ...fetchOnly].flatMap((name) => [`${MODELS}${name}.onnx`, `${MODELS}${name}.json`]);
      for (const url of [`${ENGINE}ort-wasm-simd-threaded.wasm`, `${MODELS}lines.onnx`, ...models]) await files.get(url);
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
