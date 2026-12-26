// Getting the app's own files over a line that is slow, breaks off or goes silent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKeeper, download } from '../app/js/download.js';

const text = (bytes) => new TextDecoder().decode(bytes);
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * A line that does something else on every try. A try is a status, "offline",
 * or a list: words arrive, a number is a pause in ms, "cut" and "silent" end it.
 */
function line(...tries) {
  const asked = [];
  const fetch = async (url, { signal } = {}) => {
    asked.push(url);
    const act = tries[Math.min(asked.length, tries.length) - 1];
    if (act === 'offline') throw new TypeError('Failed to fetch');
    if (typeof act === 'number') return new Response('', { status: act });
    return new Response(new ReadableStream({
      async start(stream) {
        for (const step of act) {
          if (step === 'cut') { stream.error(new TypeError('network error')); return; }
          if (step === 'silent') { signal.addEventListener('abort', () => stream.error(signal.reason)); return; }
          if (typeof step === 'number') await wait(step);
          else stream.enqueue(new TextEncoder().encode(step));
        }
        stream.close();
      },
    }));
  };
  return { fetch, asked };
}
const quick = { pause: 1, silence: 60 };

test('a file that breaks off is fetched again and arrives whole', async () => {
  const { fetch, asked } = line(['ab', 'cut'], 'offline', 503, ['ab', 'cd']);
  let trouble = 0;
  assert.equal(text(await download('list.json', { ...quick, fetch, onTrouble: () => { trouble += 1; } })), 'abcd');
  assert.deepEqual([asked.length, trouble], [4, 3]);
});

test('a silent line is tried again, a slow one is left alone', async () => {
  const { fetch, asked } = line(['ab', 'silent'], ['ab', 40, 'cd', 40, 'ef', 40, 'gh']);
  assert.equal(text(await download('list.json', { ...quick, fetch })), 'abcdefgh');
  assert.equal(asked.length, 2, 'the second try took longer than the limit, but something kept arriving');
});

test('it gives up after enough tries, or when nobody waits any more', async () => {
  const [dead, silent, left] = [line('offline'), line(['silent']), line('offline')];
  await assert.rejects(download('a', { ...quick, fetch: dead.fetch, tries: 3 }), /Failed to fetch/);
  await assert.rejects(download('a', { ...quick, fetch: silent.fetch, tries: 2 }), /Failed to fetch/, 'a silent line sounds like no line');
  await assert.rejects(download('a', { ...quick, fetch: left.fetch, wanted: () => false }));
  assert.deepEqual([dead.asked.length, silent.asked.length, left.asked.length], [3, 2, 1]);
});

/** The phone's store, or a private window that has none. */
function phone({ store = true } = {}) {
  const files = new Map();
  return { files, open: async () => { if (!store) throw new DOMException('no', 'SecurityError'); return { match: async (url) => files.get(url)?.clone(), put: async (url, reply) => { files.set(url, reply); } }; } };
}

test('two that need the same file at once share one download, and later it comes from the phone', async () => {
  const { fetch, asked } = line(['ab', 10, 'cd']);
  const store = phone();
  const keeper = createKeeper({ shelf: 's', store, fetch, ...quick });
  const both = await Promise.all([keeper.get('x/lines.onnx'), wait(4).then(() => keeper.get('x/lines.onnx'))]);
  assert.deepEqual(both.map(text), ['abcd', 'abcd']);
  assert.equal(text(await keeper.get('x/lines.onnx')), 'abcd');
  assert.equal(asked.length, 1);
  assert.deepEqual([...store.files.keys()], ['x/lines.onnx']);
});

test('without a store it is downloaded each time', async () => {
  const { fetch, asked } = line(['ab']);
  const keeper = createKeeper({ shelf: 's', store: phone({ store: false }), fetch, ...quick });
  assert.deepEqual([text(await keeper.get('a')), text(await keeper.get('a')), asked.length], ['ab', 'ab', 2]);
});

test('a file that failed can be asked for again', async () => {
  const { fetch } = line('offline', ['ab']);
  const keeper = createKeeper({ shelf: 's', store: phone(), fetch, ...quick, tries: 1 });
  await assert.rejects(keeper.get('a'));
  assert.equal(text(await keeper.get('a')), 'ab');
});

test('the progress counts every file that was announced', async () => {
  const parts = [];
  const { fetch } = line(['aaaaa', 5, 'aaaaa'], ['bbbbb', 5, 'cut'], ['bbbbbbbbbb']);
  const keeper = createKeeper({ shelf: 's', store: phone(), fetch, ...quick, sizes: { a: 1e-5, b: 1e-5 }, onPart: (part) => parts.push(Number(part.toFixed(2))) });
  await keeper.expect(['x/a', 'x/b']);
  await keeper.get('x/a');
  await keeper.expect(['x/b']); // somebody else asks in between
  await keeper.get('x/b');
  assert.deepEqual(parts, [0.25, 0.5, 0.5, 0, 0.99], 'half of two files, then one that starts over');
});

test('a second job does not disturb a download that is still running', async () => {
  const parts = [];
  const { fetch, asked } = line(['aaaaa', 15, 'aaaaa']);
  const keeper = createKeeper({ shelf: 's', store: phone(), fetch, ...quick, sizes: { a: 1e-5 }, onPart: (part) => parts.push(part) });
  await keeper.expect(['x/a']);
  const first = keeper.get('x/a');
  await wait(5);
  await keeper.expect(['x/a']);
  assert.equal(text(await keeper.get('x/a')), 'aaaaaaaaaa');
  assert.equal(text(await first), 'aaaaaaaaaa');
  assert.deepEqual([asked.length, parts], [1, [0.5, 0.99]]);
});
