// Talking to the AIs: which key belongs to whom, streaming, clear problems, and signing in with one tap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PROVIDERS, finishSignIn, judges, judgeWith, startSignIn, talk, tryKey, whoseKey } from '../app/js/providers.js';

/** Answers each request in turn. A body can be a list: then it streams piece by piece. */
function server(...replies) {
  const asked = [];
  const fetch = async (url, options = {}) => {
    asked.push({ url: String(url), headers: options.headers ?? {}, body: options.body ? JSON.parse(options.body) : null });
    const next = replies[Math.min(asked.length, replies.length) - 1];
    if (next instanceof Error) throw next;
    if (Array.isArray(next.body)) return new Response(new ReadableStream({ async start(stream) { for (const piece of next.body) { if (piece === 'silent') return; stream.enqueue(new TextEncoder().encode(piece)); await new Promise((ok) => { setTimeout(ok, 1); }); } stream.close(); } }), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    return new Response(typeof next.body === 'string' ? next.body : JSON.stringify(next.body), { status: next.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  };
  return { fetch, asked };
}
const piece = (content, model = 'z-ai/glm-5.3:free') => `data: ${JSON.stringify({ model, choices: [{ delta: { content } }] })}\n\n`;
const ask = { provider: 'openrouter', key: 'sk-or-v1-x', system: 'You are Bao.', messages: [{ role: 'user', content: 'Is lard halal?' }] };
const errors = Object.fromEntries(readFileSync(new URL('../app/lang/en.txt', import.meta.url), 'utf8').split('\n').filter((line) => line.startsWith('err.')).map((line) => [line.slice(4, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));

test('a key tells whose it is', () => {
  assert.equal(whoseKey(` sk-or-v1-${'a1'.repeat(32)}\n`), 'openrouter');
  assert.equal(whoseKey(`AIza${'x'.repeat(35)}`), 'google');
  assert.equal(whoseKey(`sk-${'0a'.repeat(16)}`), 'deepseek');
  assert.equal(whoseKey(`${'0a'.repeat(16)}.AbCdEfGhIjKlMnOp`), undefined, 'a Z.ai key: their server lets a page in only now and then');
  for (const wrong of ['', 'hello', 'sk-', 'https://openrouter.ai/keys', 'AIza']) assert.equal(whoseKey(wrong), undefined, wrong);
});

test('the page may call every AI on the list, and no others', () => {
  const rule = (text) => /connect-src ([^;]+)/.exec(text)[1].split(' ');
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const allowed = rule(read('app/index.html'));
  assert.deepEqual(rule(read('vercel.json')), allowed, 'the page and the server say the same');
  assert.deepEqual(allowed.filter((host) => !/^'self'$|openfoodfacts/.test(host)).sort(), Object.values(PROVIDERS).map(({ url }) => new URL(url).origin).sort());
});

test('an answer arrives word by word, also when it is cut in odd places', async () => {
  const whole = piece('No. ') + piece('Lard is ') + ': OPENROUTER PROCESSING\n\n' + piece('from pigs.') + 'data: [DONE]\n\n';
  const { fetch, asked } = server({ body: [whole.slice(0, 37), whole.slice(37, 38), whole.slice(38, 140), whole.slice(140)] });
  const heard = [];
  const answer = await talk({ ...ask, fetch, onText: (text) => heard.push(text) });
  assert.deepEqual([answer.text, answer.model], ['No. Lard is from pigs.', 'GLM-5.3']);
  assert.equal(heard.at(-1), 'No. Lard is from pigs.');
  assert.ok(heard.length >= 2);
  assert.equal(asked[0].url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(asked[0].headers.Authorization, 'Bearer sk-or-v1-x');
  assert.deepEqual(asked[0].body.messages[0], { role: 'system', content: 'You are Bao.' });
  assert.equal(asked[0].body.stream, true);
  assert.ok(asked[0].body.models.every((model) => /:free$|^openrouter\/free$/.test(model)), 'never a model that costs money');
});

test('an answer that comes in one piece works too', async () => {
  const { fetch } = server({ body: { model: 'deepseek-flash', choices: [{ message: { content: 'Haram.' } }] } });
  assert.deepEqual(await talk({ ...ask, provider: 'deepseek', fetch }), { text: 'Haram.', model: 'DeepSeek' });
});

test('every problem becomes a sentence the app can translate', async () => {
  const cases = [
    [{ status: 401, body: { error: { message: 'User not found.' } } }, 'bad-key', errors.aiKey],
    [{ status: 402, body: { error: { message: 'Insufficient Balance' } } }, 'money', errors.aiMoney],
    [{ status: 429, body: { error: { message: 'Rate limit exceeded: free-models-per-day.' } } }, 'limit', errors.aiLimit],
    [{ status: 429, body: { error: { message: 'Provider returned error' } } }, 'busy', errors.aiBusy],
    [{ status: 404, body: { error: { message: 'No endpoints found matching your data policy' } } }, 'privacy', errors.aiPrivacy],
    [{ status: 400, body: { error: { message: 'User location is not supported for the API use.' } } }, 'region', errors.aiRegion],
    [{ status: 500, body: 'oops' }, 'busy', errors.aiBusy],
    [new TypeError('Failed to fetch'), 'offline', errors.aiOffline],
    [{ body: [`data: ${JSON.stringify({ error: { code: 502, message: 'Upstream' } })}\n\n`] }, 'busy', errors.aiBusy],
    [{ body: ['data: [DONE]\n\n'] }, 'busy', errors.aiBusy],
  ];
  for (const [reply, kind, message] of cases) await assert.rejects(talk({ ...ask, fetch: server(reply).fetch }), (error) => { assert.deepEqual([error.kind, error.message], [kind, message]); return true; });
  await assert.rejects(talk({ ...ask, fetch: server({ status: 403, body: { error: { message: 'privacy settings' } } }).fetch }), (error) => error.action.href === 'https://openrouter.ai/settings/privacy');
});

test('an AI that goes silent is not waited for forever, but what it said is kept', async () => {
  await assert.rejects(talk({ ...ask, silence: 40, fetch: server({ body: ['silent'] }).fetch }), (error) => error.kind === 'busy');
  assert.equal((await talk({ ...ask, silence: 40, fetch: server({ body: [piece('Lard is haram.'), 'silent'] }).fetch })).text, 'Lard is haram.');
});

test('a new key is tried where it belongs', async () => {
  const good = { body: { model: 'x', choices: [{ message: { content: 'OK' } }] } };
  const bad = { status: 401, body: { error: { message: 'token expired or incorrect' } } };
  const deep = server(good);
  assert.deepEqual(await tryKey(` sk-${'0a'.repeat(16)}\n`, { fetch: deep.fetch }), { provider: 'deepseek', key: `sk-${'0a'.repeat(16)}` });
  assert.deepEqual(deep.asked.map(({ url }) => new URL(url).host), ['api.deepseek.com']);
  const router = server({ body: { data: { label: 'x' } } });
  assert.equal((await tryKey(`sk-or-v1-${'a1'.repeat(32)}`, { fetch: router.fetch })).provider, 'openrouter');
  assert.deepEqual(router.asked.map(({ url }) => url), ['https://openrouter.ai/api/v1/key'], 'this costs none of the free questions');
  await assert.rejects(tryKey('hello', {}), (error) => error.kind === 'unknown-key');
  await assert.rejects(tryKey(`sk-or-v1-${'a1'.repeat(32)}`, { fetch: server(bad).fetch }), (error) => error.kind === 'bad-key');
  // A busy AI does not make the key wrong.
  assert.equal((await tryKey(`sk-${'0a'.repeat(16)}`, { fetch: server({ status: 429, body: {} }).fetch })).provider, 'deepseek');
});

test('two different AIs judge a rare ingredient, with one key if need be', async () => {
  assert.deepEqual(judges({}).length, 0);
  const pair = judges({ openrouter: 'sk-or-v1-x' });
  assert.equal(pair.length, 2);
  assert.notEqual(pair[0].name, pair[1].name);
  assert.equal(judges({ google: 'g', openrouter: 'o' }).map(({ provider }) => provider).join(), 'google,openrouter');
  assert.equal(judges({ deepseek: 'z' }).length, 1);
  const opinions = { results: [{ number: 1, english: 'inulin', opinion: 'halal', why: 'Plant fibre' }] };
  const { fetch, asked } = server({ body: { model: pair[0].models[0], choices: [{ message: { content: `Here: ${JSON.stringify(opinions)}` } }] } });
  const answer = await judgeWith(pair[0], [{ original: 'inuline' }], { fetch, language: 'Indonesian' });
  assert.deepEqual(answer.opinions, [{ english: 'inulin', opinion: 'halal', why: 'Plant fibre' }]);
  assert.match(JSON.stringify(asked[0].body), /Indonesian/);
  await assert.rejects(judgeWith(pair[0], [{ original: 'a' }, { original: 'b' }], { fetch }), (error) => error.kind === 'unclear', 'one opinion is missing');
});

test('nobody is sent to a sign-in page that does not open', async () => {
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
  const here = 'https://example.com/app/';
  await assert.rejects(startSignIn({ storage, here, fetch: async () => { throw new TypeError('Failed to fetch'); } }), { kind: 'offline' });
  await assert.rejects(startSignIn({ storage, here, patience: 30, fetch: () => new Promise(() => {}) }), { kind: 'offline' });
  assert.equal(kept.size, 0);
  assert.match(await startSignIn({ storage, here, fetch: server({ status: 401, body: {} }).fetch }), /^https:\/\/openrouter\.ai\/auth/, 'any answer will do');
});

test('signing in with one tap keeps its secret on the phone', async () => {
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
  const url = new URL(await startSignIn({ storage, here: 'https://example.com/NotePad/app/?x=1#top', fetch: server({ status: 401, body: {} }).fetch }));
  assert.equal(url.origin + url.pathname, 'https://openrouter.ai/auth');
  assert.equal(url.searchParams.get('callback_url'), 'https://example.com/NotePad/app/');
  const [secret] = [...kept.values()];
  assert.equal(url.searchParams.get('code_challenge'), createHash('sha256').update(secret).digest('base64url'));
  assert.ok(!url.href.includes(secret));
  const { fetch, asked } = server({ body: { key: `sk-or-v1-${'a1'.repeat(32)}` } });
  assert.equal(await finishSignIn('?code=abc', { storage, fetch }), `sk-or-v1-${'a1'.repeat(32)}`);
  assert.deepEqual([asked[0].url, asked[0].body], ['https://openrouter.ai/api/v1/auth/keys', { code: 'abc', code_verifier: secret, code_challenge_method: 'S256' }]);
  assert.equal(kept.size, 0, 'the secret is used once');
  assert.equal(await finishSignIn('?code=abc', { storage, fetch }), '', 'no secret, no key');
  assert.equal(await finishSignIn('', { storage, fetch }), '');
});

test('each AI has a dashboard, and the ones for China are marked', () => {
  for (const { keys, url, name } of Object.values(PROVIDERS)) { assert.match(keys, /^https:\/\//); assert.match(url, /^https:\/\//); assert.ok(name); }
  assert.equal(PROVIDERS.google.china, false);
  assert.equal(PROVIDERS.openrouter.china, true);
});
