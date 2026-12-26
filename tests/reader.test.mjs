// How the app talks to the background worker that reads photos, and what it
// does when that goes wrong. The worker here is a stand-in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createReader } from '../app/js/reader.js';

/** A worker that answers each job with `act(job, say)`. */
function pretend(act) {
  const made = [];
  const start = () => {
    const heard = { message: new Set(), error: new Set() };
    const tell = (kind, event) => queueMicrotask(() => { for (const listener of [...heard[kind]]) listener(event); });
    const worker = {
      ended: false, jobs: [],
      addEventListener: (kind, listener) => heard[kind].add(listener),
      removeEventListener: (kind, listener) => heard[kind].delete(listener),
      terminate: () => { worker.ended = true; },
      postMessage: (job) => { worker.jobs.push(job); act(job, (message) => tell('message', { data: { id: job.id, ...message } }), (message) => tell('error', { message }), made.length); },
    };
    made.push(worker);
    return worker;
  };
  return { start, made };
}
const photo = () => { const given = { copies: 0, pixels: () => { given.copies += 1; return { data: new Uint8ClampedArray(16), width: 2, height: 2 }; } }; return given; };
const page = { lines: [], width: 2, height: 2 };

test('a photo goes in, progress and a page come out', async () => {
  const { start, made } = pretend((job, say) => { say({ step: 'read', done: 1, total: 2 }); say({ done: true, page }); });
  const steps = [];
  const reader = createReader({ start, threads: 3 });
  assert.equal(await reader.read(photo(), { likely: ['korean'], onStep: (step) => steps.push(`${step.step} ${step.done}/${step.total}`) }), page);
  assert.deepEqual(steps, ['read 1/2']);
  assert.deepEqual([made[0].jobs[0].threads, made[0].jobs[0].options], [3, { likely: ['korean'], alphabet: undefined }]);
  await reader.read(photo());
  assert.equal(made.length, 1, 'one worker for all photos');
});

test('a phone that cannot use several threads gets one, with a fresh copy of the photo', async () => {
  const { start, made } = pretend((job, say, crash) => { if (job.threads > 1) crash('out of memory'); else say({ done: true, page }); });
  const reader = createReader({ start, threads: 4 });
  const given = photo();
  assert.equal(await reader.read(given), page);
  assert.equal(given.copies, 2);
  assert.deepEqual([made.length, made[0].ended, made[1].jobs[0].threads], [2, true, 1]);
  await reader.read(photo());
  assert.equal(made.length, 2, 'and it stays with one');
});

test('a worker that says nothing is not waited for forever', async () => {
  const { start, made } = pretend((job, say) => { if (job.threads === 1) say({ done: true, page }); });
  assert.equal(await createReader({ start, threads: 2, patience: 30 }).read(photo()), page);
  assert.equal(made[0].ended, true);
});

test('when even one thread fails, it says so in plain words', async () => {
  const { start } = pretend((job, say) => say({ error: 'no available backend found' }));
  await assert.rejects(createReader({ start, threads: 1 }).read(photo()), (error) => error.kind === 'reader' && /type the ingredients in/.test(error.message));
});

test('without internet on the first photo it asks for a connection, and does not try in vain', async () => {
  for (const problem of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.', 'latin.onnx: 503']) {
    const { start, made } = pretend((job, say) => say({ error: problem }));
    await assert.rejects(createReader({ start, threads: 4 }).read(photo()), (error) => error.kind === 'offline' && /internet once/.test(error.message), problem);
    assert.equal(made[0].jobs.length, 1, problem);
  }
});

test('fetching ahead never disturbs anyone', async () => {
  const { start, made } = pretend((job, say) => say({ error: 'Failed to fetch' }));
  await createReader({ start }).fetch(['korean']);
  assert.deepEqual(made[0].jobs[0].fetchOnly, ['korean']);
});

test('fetching ahead for a long time does not end a photo that came later', async () => {
  // The worker only talks about the newest job, so the older one hears nothing of its own.
  const { start, made } = pretend((job, say) => {
    if (job.fetchOnly) return;
    for (let i = 1; i <= 8; i += 1) setTimeout(() => say({ step: 'download', part: i / 10 }), i * 15);
    setTimeout(() => say({ done: true, page }), 135);
  });
  const reader = createReader({ start, threads: 2, patience: 50 });
  reader.fetch(['cjk']);
  assert.equal(await reader.read(photo()), page);
  assert.deepEqual([made.length, made[0].ended], [1, false]);
});
