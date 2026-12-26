import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askGemini, askGlm, readLabel, testGemini, testOpenRouter, whoseCode } from '../app/js/ai.js';

// --- fakes -------------------------------------------------------------------------

/** Answers each request in turn and remembers what was asked. */
function server(...replies) {
  const asked = [];
  const fetch = async (url, options = {}) => {
    asked.push({ url: String(url), headers: options.headers ?? {}, body: options.body ? JSON.parse(options.body) : null });
    const next = replies[Math.min(asked.length, replies.length) - 1];
    if (next instanceof Error) throw next;
    return new Response(typeof next.body === 'string' ? next.body : JSON.stringify(next.body), { status: next.status ?? 200 });
  };
  return { fetch, asked };
}
const gemini = (answer) => ({ body: { candidates: [{ content: { role: 'model', parts: [{ text: 'thinking...', thought: true }, { text: JSON.stringify(answer) }] }, finishReason: 'STOP' }], modelVersion: 'gemini-helium' } });
const glm = (answer, model = 'z-ai/glm-5.3:free') => ({ body: { model, choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: typeof answer === 'string' ? answer : JSON.stringify(answer) } }] } });
const googleError = (status, message, details = []) => ({ status, body: { error: { code: status, message, status: 'X', details } } });
const routerError = (status, message) => ({ status, body: { error: { code: status, message } } });

const label = {
  found: 'ingredients', complete: true, language: 'ko', product: 'Spicy noodles',
  ingredients: [{ original: '돈지', english: 'lard', opinion: 'haram', why: 'Pig fat' }, { original: '설탕', english: 'sugar', opinion: 'halal', why: 'From plants' }],
  warnings: [{ original: '우유 함유', english: 'Contains milk' }], halal_logo: '', vegan_logo: false,
};
const opinions = { results: [{ number: 1, english: 'gum base', opinion: 'doubtful', why: 'May have animal fat' }, { number: 2, english: 'inulin', opinion: 'halal', why: 'Plant fibre' }] };
const items = [{ original: 'gum base' }, { original: 'inuline', english: 'inulin' }];
const photo = { mime: 'image/jpeg', base64: 'QUJD' };

// --- Gemini ------------------------------------------------------------------------

test('a label photo goes to Gemini in the documented format', async () => {
  const { fetch, asked } = server(gemini(label));
  const read = await readLabel([photo], { key: 'g-code', fetch });
  assert.equal(asked.length, 1);
  assert.equal(asked[0].url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent');
  assert.equal(asked[0].headers['x-goog-api-key'], 'g-code');
  const { body } = asked[0];
  assert.deepEqual(body.contents[0].parts.at(-1), { inlineData: { mimeType: 'image/jpeg', data: 'QUJD' } });
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(body.generationConfig.responseJsonSchema.type, 'object');
  assert.deepEqual(body.generationConfig.thinkingConfig, { thinkingLevel: 'LOW' });
  assert.equal(read.found, 'ingredients');
  assert.equal(read.language, 'ko');
  assert.deepEqual(read.items[0], { original: '돈지', english: 'lard', opinion: 'haram', why: 'Pig fat' });
  assert.equal(read.warnings[0].english, 'Contains milk');
  assert.equal(read.model, 'Gemini');
});

test('Gemini is asked what the product is, not only what is in it', async () => {
  const { fetch, asked } = server(gemini({ ...label, alcoholic_drink: true, alcohol_percent: 4.5 }));
  const read = await readLabel([photo], { key: 'k', fetch });
  assert.deepEqual([read.drink, read.strength], [true, 4.5]);
  const { required } = asked[0].body.generationConfig.responseJsonSchema;
  assert.ok(required.includes('alcoholic_drink') && required.includes('alcohol_percent'));
  const plain = await readLabel([photo], { key: 'k', fetch: server(gemini({ ...label, alcoholic_drink: false, alcohol_percent: 0 })).fetch });
  assert.deepEqual([plain.drink, plain.strength], [false, null]);
});

test('the code is never put in the web address', async () => {
  const { fetch, asked } = server(gemini(label));
  await readLabel([photo], { key: 'secret-code', fetch });
  assert.ok(!asked[0].url.includes('secret-code'));
});

test('several photos of one pack are sent together', async () => {
  const { fetch, asked } = server(gemini(label));
  await readLabel([photo, { mime: 'image/png', base64: 'WFla' }], { key: 'k', fetch });
  assert.equal(asked[0].body.contents[0].parts.filter((part) => part.inlineData).length, 2);
});

test('when one Gemini model is used up or gone, the next one is tried', async () => {
  const { fetch, asked } = server(googleError(429, 'Quota exceeded'), googleError(404, 'model not found'), gemini(label));
  await readLabel([photo], { key: 'k', fetch });
  assert.deepEqual(asked.map((a) => a.url.match(/models\/(.+):/)[1]), ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash']);
});

test('every Gemini problem has its own plain message', async () => {
  const cases = [
    ['bad-code', googleError(400, 'API key not valid. Please pass a valid API key.', [{ reason: 'API_KEY_INVALID' }])],
    ['bad-code', googleError(403, 'Generative Language API has not been used in project 1 before or it is disabled.')],
    ['verify', googleError(403, 'Project 123 must be verified before it can use the Gemini API Free tier. Verify the project at https://aistudio.google.com/verify?project=123, or set up billing', [{ reason: 'FREE_TIER_VERIFICATION_REQUIRED' }])],
    ['region', googleError(400, 'User location is not supported for the API use.')],
    ['limit', googleError(429, 'You exceeded your current quota')],
    ['busy', googleError(503, 'The model is overloaded.')],
    ['offline', new TypeError('Failed to fetch')],
  ];
  for (const [kind, reply] of cases) {
    const { fetch } = server(reply);
    await assert.rejects(readLabel([photo], { key: 'k', fetch }), (error) => {
      assert.equal(error.kind, kind, `${kind}: got ${error.kind} "${error.message}"`);
      assert.ok(error.message.length > 20 && !/undefined|\{|RESOURCE/.test(error.message), error.message);
      return true;
    });
  }
});

test('the verify message links to the page Google gave', async () => {
  const { fetch } = server(googleError(403, 'Verify the project at https://aistudio.google.com/verify?project=123, or set up billing', [{ reason: 'FREE_TIER_VERIFICATION_REQUIRED' }]));
  await assert.rejects(readLabel([photo], { key: 'k', fetch }), (error) => error.action.href === 'https://aistudio.google.com/verify?project=123');
});

test('an answer that is cut off or not JSON is an error, not a result', async () => {
  const cut = { body: { candidates: [{ content: { parts: [{ text: '{"found":"ingre' }] }, finishReason: 'MAX_TOKENS' }] } };
  await assert.rejects(readLabel([photo], { key: 'k', fetch: server(cut).fetch }), { kind: 'unclear' });
  await assert.rejects(readLabel([photo], { key: 'k', fetch: server({ body: { promptFeedback: { blockReason: 'OTHER' } } }).fetch }), { kind: 'unclear' });
  await assert.rejects(readLabel([photo], { key: 'k', fetch: server(gemini({ found: 'ingredients' })).fetch }), { kind: 'unclear' });
});

test('a strange opinion from an AI becomes doubtful', async () => {
  const odd = { ...label, ingredients: [{ original: 'x', english: 'x', opinion: 'totally fine!', why: 'trust me' }] };
  const read = await readLabel([photo], { key: 'k', fetch: server(gemini(odd)).fetch });
  assert.equal(read.items[0].opinion, 'doubtful');
});

test('Gemini judges and translates unknown ingredients', async () => {
  const { fetch, asked } = server(gemini(opinions));
  const { opinions: given, model } = await askGemini(items, { key: 'k', fetch });
  assert.equal(model, 'Gemini');
  assert.deepEqual(given[1], { english: 'inulin', opinion: 'halal', why: 'Plant fibre' });
  assert.match(JSON.stringify(asked[0].body.contents), /gum base/);
});

// --- GLM through OpenRouter ----------------------------------------------------------

test('unknown ingredients go to GLM in the documented format', async () => {
  const { fetch, asked } = server(glm(opinions));
  const { opinions: given, model } = await askGlm(items, { key: 'o-code', fetch });
  assert.equal(asked[0].url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(asked[0].headers.Authorization, 'Bearer o-code');
  assert.equal(asked[0].body.models[0], 'z-ai/glm-5.3:free');
  assert.ok(asked[0].body.models.every((name) => name.endsWith(':free')), 'only free models');
  assert.equal(asked[0].body.response_format.type, 'json_schema');
  assert.equal(given.length, 2);
  assert.equal(given[0].opinion, 'doubtful');
  assert.equal(model, 'GLM-5.3');
});

test('GLM never hears what Gemini thought', async () => {
  const { fetch, asked } = server(glm(opinions));
  await askGlm([{ original: 'gum base', opinion: 'haram', why: 'Gemini says so' }, { original: 'inuline' }], { key: 'k', fetch });
  assert.ok(!JSON.stringify(asked[0].body).includes('Gemini says so'));
});

test('the backup model is named when it answers', async () => {
  const { model } = await askGlm(items, { key: 'k', fetch: server(glm(opinions, 'prime-intellect/intellect-4:free')).fetch });
  assert.equal(model, 'Intellect-4');
});

test('an answer wrapped in a code block is still read', async () => {
  const { opinions: given } = await askGlm(items, { key: 'k', fetch: server(glm('```json\n' + JSON.stringify(opinions) + '\n```')).fetch });
  assert.equal(given[1].opinion, 'halal');
});

test('the answers are matched by number, and a missing one is an error', async () => {
  const swapped = { results: [opinions.results[1], opinions.results[0]] };
  const { opinions: given } = await askGlm(items, { key: 'k', fetch: server(glm(swapped)).fetch });
  assert.deepEqual(given.map((o) => o.opinion), ['doubtful', 'halal']);
  await assert.rejects(askGlm(items, { key: 'k', fetch: server(glm({ results: [opinions.results[0]] })).fetch }), { kind: 'unclear' });
});

test('every OpenRouter problem has its own plain message', async () => {
  const cases = [
    ['bad-code', routerError(401, 'Missing Authentication header')], ['bad-code', routerError(401, 'User not found.')],
    ['privacy', routerError(404, 'No endpoints found matching your data policy (Free model publication). Configure: https://openrouter.ai/settings/privacy')],
    ['privacy', routerError(404, 'No endpoints available matching your guardrail restrictions and data policy.')],
    ['limit', routerError(429, 'Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day')],
    ['busy', routerError(429, 'z-ai/glm-5.3:free is temporarily rate-limited upstream.')], ['busy', routerError(502, 'Provider returned error')],
    ['busy', { body: { error: { code: 502, message: 'Provider returned error' } } }], ['offline', new TypeError('Failed to fetch')],
  ];
  for (const [kind, reply] of cases) {
    await assert.rejects(askGlm(items, { key: 'k', fetch: server(reply).fetch }), (error) => {
      assert.equal(error.kind, kind, `${kind}: got ${error.kind} "${error.message}"`);
      assert.ok(error.message.length > 20 && !/undefined|\{/.test(error.message), error.message);
      return true;
    });
  }
});

test('the privacy message links to the right setting', async () => {
  await assert.rejects(askGlm(items, { key: 'k', fetch: server(routerError(404, 'data policy')).fetch }), (error) => error.action.href === 'https://openrouter.ai/settings/privacy');
});

// --- trying out the codes ----------------------------------------------------------------

test('testing a code makes one real request and reports what is left', async () => {
  const one = { results: [{ number: 1, english: 'sugar', opinion: 'halal', why: 'From plants' }] };
  assert.deepEqual(await testGemini('k', { fetch: server(gemini(one)).fetch }), { ok: true });
  const { fetch, asked } = server(glm(one), { body: { data: { free_model_daily_requests: { used: 3, limit: 50, remaining: 47 } } } });
  assert.deepEqual(await testOpenRouter('k', { fetch }), { ok: true, left: 47, limit: 50 });
  assert.equal(asked[1].url, 'https://openrouter.ai/api/v1/key');
});

test('a code pasted in the wrong box is recognised', () => {
  assert.equal(whoseCode('sk-or-v1-0123456789abcdef'), 'openrouter');
  assert.equal(whoseCode(`AIza${'x'.repeat(35)}`), 'google');
  assert.equal(whoseCode('something else'), '');
});
