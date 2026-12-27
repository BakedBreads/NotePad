import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLabel } from '../app/js/gemini.js';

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
const googleError = (status, message, details = []) => ({ status, body: { error: { code: status, message, status: 'X', details } } });

const label = {
  found: 'ingredients', complete: true, language: 'ko', product: 'Spicy noodles',
  ingredients: [{ original: '돈지', english: 'lard', opinion: 'haram', why: 'Pig fat' }, { original: '설탕', english: 'sugar', opinion: 'halal', why: 'From plants' }],
  warnings: [{ original: '우유 함유', english: 'Contains milk' }], halal_logo: '', vegan_logo: false,
};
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
    ['bad-key', googleError(400, 'API key not valid. Please pass a valid API key.', [{ reason: 'API_KEY_INVALID' }])],
    ['bad-key', googleError(403, 'Generative Language API has not been used in project 1 before or it is disabled.')],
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
