# Is This Halal? Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable phone app that scans a barcode or an ingredient label and says halal, doubtful or haram, with a reason for every ingredient.

**Architecture:** A static web app with no server and no build step for the app code. A fixed ingredient list (generated once, committed as JSON) decides first; two AIs judge only what the list does not know. The AI codes live in the phone's own storage.

**Tech Stack:** Plain JavaScript modules, HTML and CSS; `zxing-wasm` 3.1.9 (vendored) for barcodes; Gemini `generateContent` and OpenRouter chat completions called from the phone; Node 22 test runner and the pre-installed Playwright for tests; Vercel for hosting.

**Spec:** `docs/superpowers/specs/2026-12-26-halal-check-design.md`

## Global Constraints

- Never commit an AI code. The repo is public.
- A missing or failed AI answer can never produce Halal.
- Only the person holding the pack can confirm a halal logo.
- Status names: `haram`, `doubtful`, `note` (a small doubt), `ok`, `unknown`. Verdict names: `halal`, `doubtful`, `haram`.
- Normal: `note` does not change the verdict. Strict: `note` counts as `doubtful`.
- Free only: Gemini free models and OpenRouter `:free` models, no DeepSeek.
- Must run on iPhone Safari 16.4+ and Android Chrome: no regex lookbehind, no JSON import attributes, no OffscreenCanvas.
- All product and AI text is shown with `textContent`, never as HTML.
- Interface words are plain English. Say "AI code", and "API key" only where Google or OpenRouter use it.

## Review Focus

1. "Alcohol-free", "no pork", "vegetable glycerine", "wine vinegar", "hamburger bun": must not be called haram.
2. A dangerous word in a different language from the rest of the list (real case: "gelatine" in an Italian Haribo record, which the database itself misses): must still be caught.
3. Wrong AI code, used-up daily limit, or free models switched off in OpenRouter's privacy settings: a plain message saying what to do, and never Halal.
4. No signal in the shop: a clear message within seconds, and typed ingredients still work.
5. Camera blocked, or a photo showing only part of the list: photo and typing still work, and a partial list is never Halal.

## Files

| Path | Responsibility |
|---|---|
| `tools/muis-2016.json` | Singapore's list: code, name, doubtful star |
| `tools/rules.mjs` | Which families are haram, doubtful, a note or fine, and why |
| `tools/build-data.mjs` | Joins the official list, the food dictionary and the rules into `app/data/ingredients.json` |
| `tools/evaluate.mjs` | Runs the checker over real products and reports mistakes |
| `tools/build-sw.mjs` | Writes `app/sw.js` with a hashed file list |
| `app/js/engine.js` | Splits ingredient text, looks words up, judges each ingredient, gives the verdict |
| `app/js/products.js` | Barcode lookup in Open Food Facts |
| `app/js/ai.js` | Gemini and OpenRouter calls, plain error messages |
| `app/js/check.js` | Joins the three flows: barcode, photo, typed text |
| `app/js/store.js` | Settings and history |
| `app/js/scanner.js`, `app/js/photo.js` | Camera and barcode reading; photo resizing |
| `app/js/main.js`, `app/js/ui.js`, `app/index.html`, `app/css/app.css` | Screens |
| `app/manifest.webmanifest`, `app/icons/`, `app/sw.js` | Installing and offline use |
| `vercel.json` | Hosting and security headers |

---

### Task 1: The fixed ingredient list

**Files:** Create `tools/muis-2016.json`, `tools/rules.mjs`, `tools/build-data.mjs`, `app/data/ingredients.json`. Test `tests/data.test.mjs`.

**Interfaces — Produces:** `app/data/ingredients.json`:
`{ built, groups: { [key]: { status, why, fix: string[], animal: boolean, source } }, items: [ [id, englishName, groupKey] ], e: { "471": itemIndex }, names: { [lang]: { [phrase]: itemIndex } } }`

Classification rule, in order: (1) an override in `rules.mjs`; (2) pork and alcohol families: haram; (3) official list starred and the dictionary says it may be animal: doubtful; (4) starred but always plant, mineral or microbial: note; (5) meat, cheese, whey, rennet and enzyme families: doubtful; (6) dictionary says vegan or vegetarian, or a plant, fish, egg or mineral family: ok; (7) otherwise leave it out, so the AIs judge it.

- [ ] **Step 1: Failing tests** in `tests/data.test.mjs`: every group has a `why` under 140 characters; `e["120"]`, `e["441"]`, `e["428"]`, `e["471"]`, `e["904"]`, `e["920"]`, `e["1510"]` are doubtful; `e["330"]`, `e["621"]`, `e["322"]` are note; every other starred code is doubtful when the dictionary flags it as possibly animal and a note when it does not, unless `rules.mjs` overrides it with a reason; pork, lard, bacon, ham, wine, beer, rum, mirin, sake, blood are haram in `en`, and pork is haram in at least 25 languages; sugar, salt, water, wheat flour, palm oil, egg, milk, salmon are ok; beef, chicken, cheese, whey powder, rennet are doubtful; no `ok` item has a pork or alcohol word in its English name except vinegars and alcohol-free items.
- [ ] **Step 2:** `node --test tests/data.test.mjs` fails: file missing.
- [ ] **Step 3:** Write the rules and builder; generate the JSON.
- [ ] **Step 4:** Tests pass. Read through every haram item, every override and a random 150 `ok` items by eye.
- [ ] **Step 5:** Commit.

### Task 2: The checker

**Files:** Create `app/js/engine.js`. Test `tests/engine.test.mjs`.

**Interfaces — Produces:**
- `createEngine(data) → { parse(text): Node[], judge(item): Finding, judgeText(text, lang?): Finding[] }`
- `item = { original?, english?, lang?, id? }`; `Finding = { original, english, status, why, by: 'list'|'ai'|null, group? }`
- `verdict(findings, { strict, halalLogo, veganLogo, complete }) → { verdict, headline, findings }`, worst first

Algorithm: match the longest known phrase first and remove it, so "wine vinegar" absorbs "wine". Any words left over that are not plain fillers make a harmless-looking ingredient `unknown`; a haram or doubtful match always stands. Try the label's language and English, then every language.

- [ ] **Step 1: Failing tests** — a table of at least 120 `[text, lang, expected status]` rows taken from real labels, including every Review Focus 1 and 2 case, E-number spellings (`E471`, `E-471`, `INS 471`, `emulsifier (471)`), source words (`gelatine (fish)` ok, `gelatine (pork)` haram, `E471 (vegetable)` ok, `chicken (halal)` ok), CJK text (`돼지고기`, `豚脂`, `猪油` haram; `酒石酸` not haram), and verdict rules: haram beats a halal logo; a confirmed halal logo turns doubtful into halal; `complete: false` is never halal; an empty list is never halal; Strict turns `note` into doubtful.
- [ ] **Step 2:** Fails. **Step 3:** Implement. **Step 4:** Passes. **Step 5:** Commit.

### Task 3: Prove it on real products

**Files:** Create `tools/evaluate.mjs`, `tests/fixtures/products.json` (a saved sample).

- [ ] **Step 1:** Save 400+ real products from Open Food Facts: labelled halal, containing pork, containing alcohol, containing gelatine, and popular ones from several countries.
- [ ] **Step 2:** Report: pork or alcohol products judged halal (**must be 0**), halal-labelled products judged haram (inspect each), share of ingredients unknown, share of verdicts per colour.
- [ ] **Step 3:** Fix rules or matching for each real mistake, adding a row to Task 2's table first.
- [ ] **Step 4:** Add `tests/products.test.mjs`, which runs the saved sample and asserts the zero. Commit.

### Task 4: Barcode lookup

**Files:** Create `app/js/products.js`. Test `tests/products-api.test.mjs`.

**Interfaces — Produces:** `lookup(code, { fetch, timeoutMs = 8000 }) → { found, code, name, brand, image, lang, text, items: item[], labels: { halal, vegan }, edited: Date|null }`; throws `AppError('offline' | 'busy')`. `AppError` lives in `app/js/errors.js`: `{ kind, message, action? }`.

- [ ] Tests with saved replies: Nutella found; unknown code gives `found: false`; a product without ingredients gives `items: []`; the Haribo record keeps `gelatine`; nested ingredients are flattened with parents kept; time-out gives `offline`. Implement. Commit.

### Task 5: The two AIs

**Files:** Create `app/js/ai.js`. Test `tests/ai.test.mjs`.

**Interfaces — Produces:**
- `readLabel(photos: {mime, base64}[], { key, fetch }) → { found: 'ingredients'|'no_ingredients'|'unreadable', complete, language, product, items: { original, english, opinion, why }[], warnings: {original, english}[], halalLogo: string, veganLogo: boolean, model }`
- `askGemini(items, { key, fetch })` and `askGlm(items, { key, fetch }) → { opinions: { opinion: 'halal'|'doubtful'|'haram'|'not_an_ingredient', why }[], model }`
- `testGemini(key)`, `testOpenRouter(key) → { ok: true, left?: number, limit?: number }`

Gemini models in order: `gemini-helium`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`; move on for 404, 429, 500, 503. `POST /v1beta/models/{model}:generateContent`, header `x-goog-api-key`, `generationConfig: { responseMimeType: 'application/json', responseJsonSchema, thinkingConfig: { thinkingLevel: 'LOW' } }`. OpenRouter: `models: ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free']`, `response_format` JSON schema, `reasoning: { effort: 'low' }`. Both AIs get the same rules text.

- [ ] Tests with fake `fetch`: exact URL, headers and body; model fallback on 429; each error kind maps to a plain message (`bad-code`, `limit`, `verify`, `privacy`, `region`, `offline`); a broken JSON reply is an error, not Halal; wrong number of opinions is an error. Implement. Commit.

### Task 6: Joining it up

**Files:** Create `app/js/check.js`, `app/js/store.js`. Test `tests/check.test.mjs`.

**Interfaces — Produces:** `checkBarcode(code, ctx)`, `checkPhotos(photos, ctx)`, `checkText(text, ctx) → Result`; `ctx = { engine, settings, ai, products, onStep }`; `Result = { kind, code?, name, image?, findings, complete, seen: { halal, vegan }, notices: string[], at }`. `store`: `settings()`, `saveSettings(patch)`, `history()`, `remember(result)`, `forget(id)`, `clearHistory()`.

Combining opinions for an unknown ingredient: both halal (or not an ingredient) gives ok; both haram gives haram; anything else, including only one answer, gives doubtful.

- [ ] Tests: agreement table above; the fixed list overrules an AI that calls pork halal; no AI codes means unknown stays doubtful with a notice; GLM is not called when nothing is unknown; a photo with no ingredients gives no verdict. Implement. Commit.

### Task 7: Screens

**Files:** Create `app/index.html`, `app/css/app.css`, `app/js/main.js`, `app/js/ui.js`, `app/js/scanner.js`, `app/js/photo.js`, `app/vendor/zxing/`. Test `tests/e2e/app.spec.mjs` (Playwright script with a fake camera showing a real barcode).

Screens: scan (camera opens straight away), checking (animated, with the current step), result (full-screen colour, word and symbol, reasons worst first, original words beside the English, logo buttons, photo check offered after a barcode), type, history, settings (AI codes with links and a test button, Normal or Strict, sources), install help.

A barcode must be read the same way twice before it is used.

- [ ] Tests at phone size: barcode video leads to a result; not in the database leads to the photo offer; photo flow with fake AI replies shows translation and both-AI reasons; halal logo button turns yellow to green and never changes red; camera blocked still offers photo and typing; offline message; no horizontal scrolling at 320 px; no console errors. Look at screenshots of every screen. Commit.

### Task 8: Installing and offline

**Files:** Create `app/manifest.webmanifest`, `app/icons/*`, `tools/build-sw.mjs`, `app/sw.js`. Test `tests/sw.test.mjs`, plus an offline case in the e2e script.

- [ ] Tests: `sw.js` lists exactly the files in `app/`; the hash changes when a file changes; the app opens and judges typed text with the network off. Implement. Commit.

### Task 9: Put it online

**Files:** Create `vercel.json`, `README.md`.

- [ ] Push the branch. Create the Vercel project `is-this-halal` and publish the branch to its public address.
- [ ] On the live address: opens without a login; security headers present; barcode lookup of a real product works in a phone-sized browser; manifest, icons and service worker load; no console errors.
- [ ] README: what it does, how a result is decided, sources and licences, how to update.
