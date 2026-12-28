# Is this halal?

A free phone app that checks food. Point it at a barcode, photograph an ingredient list in any language, or type the ingredients in. The whole cup of tea turns green (Halal), yellow (Doubtful) or red (Haram), with a reason for every ingredient. Bao, a steamed bun, answers questions about food.

It is a web page you add to your home screen. There is no app store, no account, no server and nothing to set up. Once it has been opened, it works without internet too.

## What is in it

- **The scanner** reads barcodes. About 8,500 snacks and foods with Chinese barcodes are built in, the rest comes from Open Food Facts. A pack that is in neither is photographed once, and from then on its barcode is known on that phone.
- **The camera and the folder** read photos of ingredient lists on the phone itself.
- **Bao** answers questions about any ingredient or E-number from the app's own list. With a free AI plugged in he can talk about anything to do with food.
- **The suitcase** has halal tips for 219 countries: what to look for, which words to avoid on packs, a card to show in a shop, and the halal marks used there.
- **22 languages.** Picking a country changes the language too, and its skyline grows out of the tea.
- **The snack guide** shows what was found in 2,696 real Chinese packs.

## How an answer is decided

1. **A fixed list decides first.** `app/data/ingredients.json` holds about 7,500 ingredients under 117,000 names in 158 languages. It joins Singapore's official halal additive list (MUIS, 2016) with the Open Food Facts food dictionary, the rules in `tools/rules.mjs` and extra words in `tools/extra-names.txt` and `tools/common-names.txt`. `tools/right-names.txt` says what each word is really called. It changes names only, never an answer.
2. **What the product is counts too.** Beer lists only water, malt, hops and yeast, cheese rarely names its rennet, and American bacon lists only what it was cured with. So the app also looks at the product's category, its alcohol strength and its name.
3. **An AI on the phone reads photos.** It turns the photo into text and nothing more, so the list still decides. A word it is unsure about is never taken for something harmless, and whatever it cannot read makes the answer Doubtful.
4. **What the list does not know is Doubtful.** With an AI plugged in, two models judge such ingredients separately. Both must say halal before one is fine.
5. **The worst ingredient wins.** A list that is cut off, blurry or empty is never Halal. A list that a machine read from a photo only turns green after you have compared it with your pack.

An AI can make an answer more careful, never less. In a chat, what the fixed list says is always shown next to the AI's own words.

| Status | Examples |
|---|---|
| Haram | pork, lard, bacon, wine, beer, blood |
| Doubtful | gelatine, E471, meat without a halal logo, cheese, carmine (E120), alcohol, vanilla extract |
| Small note | citric acid, soy sauce, flavouring, shrimp. Strict mode turns these yellow |
| Fine | plants, minerals, milk, eggs, fish |

A halal logo that you confirm on the pack settles doubts. It also settles ham or pepperoni, which a halal pack makes from beef or turkey. It never settles pork itself or alcohol.

## How well it was checked

**The list.** It was run over 141,723 real products from Open Food Facts, without the AIs. A separate word search found pork in 6,678 of them. Three came out halal, all of them rightly (two pepper spreads whose Polish name looks like "pepperoni", and a halal turkey bacon). None of the 4,649 products filed as alcoholic drinks came out halal. About one product in five is yellow only because the list does not know a word in it.

**Chinese products.** Of 8,458 products with Chinese barcodes, 217 name pork: 212 came out Haram, 5 Doubtful, none Halal.

**The photo reader.** It read 198 real label photos, most of them never used while building it. 117 show something haram: 108 came out Haram, 6 Doubtful, and 3 could not be read. None came out Halal.

2,000 real products are kept in `tests/fixtures/` and checked by `npm test`.

## What it cannot do

- It only knows what the label or the database says. It is not a halal certificate.
- Anyone can edit Open Food Facts, and nearly half of the built-in Chinese lists were read from photos by a computer, so compare the ingredients with your pack.
- The photo reader knows Latin, Chinese, Japanese, Korean, Arabic, Cyrillic, Thai and Greek letters. It cannot read Vietnamese or Indian scripts yet.
- It cannot see a halal logo that is only a picture. It asks you.
- The translations and the tips were not written by native speakers of every language, and shops change. The tips say where to look, not which shop is halal.

## In China

`vercel.app` is blocked there, and so is Google. The app needs neither once it is on the phone, but it has to be opened from an address that can be reached. It runs from any plain web host and any folder, such as GitHub Pages (Settings, Pages, "Deploy from a branch", this branch, folder `/ (root)`). The app is then under `/NotePad/app/`.

Phones set to Chinese or in a Chinese time zone fetch one reading model that knows both Chinese and Latin letters. Downloads that break off or go silent are tried again.

## Plugging in an AI

Everything works without one. In Settings, "Bao's AI", one tap signs in to [OpenRouter](https://openrouter.ai) and comes back with a key. Its free models allow 50 questions a day. Keys from [DeepSeek](https://platform.deepseek.com) (costs a little) and [Google](https://aistudio.google.com) (free) can be pasted too. OpenRouter and DeepSeek can be reached from China, Google cannot. Z.ai and BigModel are not offered, because their servers let a web page in only now and then.

A key is saved only on that phone and only sent to the AI it belongs to. **Never put a key in this repository. It is public.** The models are named in `app/js/providers.js`. If one is retired, change its name there.

## Working on it

The app itself has nothing to install and nothing to build on the server. To change it you need Node 22, `npm install` once (for esbuild, which packs the scripts), and Playwright for the app tests.

| Command | What it does |
|---|---|
| `npm test` | Tests the checker, the list, the lookups, every language and country, and the AI calls (with fake replies) |
| `npm run test:app` | Runs the real app, with its photo reader, in a phone-sized browser with a fake camera |
| `npm run evaluate` | Checks real products and reports anything that looks wrong |
| `npm run data` | Rebuilds the ingredient list after a change in `tools/rules.mjs`, `tools/extra-names.txt`, `tools/right-names.txt` or `tools/common-names.txt`. Run `node tools/build-names.mjs` after it |
| `npm run sw` | Packs all scripts into `app/js/app.js` and rebuilds `app/sw.js`. Run it after any change in `app/`, or phones keep the old version. The tests notice when it was forgotten |
| `node tools/check-lang.mjs` | Lists what is missing in the texts in `app/lang/` |
| `node tools/build-names.mjs` | Rebuilds the names of ingredients in every language of the app |
| `node tools/build-hant.mjs` | Makes the traditional Chinese texts from the simplified ones |
| `node tools/build-places.mjs` | Rebuilds the countries, tips and flags from `tools/places.txt` and `tools/places-words.txt` |
| `node tools/build-snacks.mjs` | Rebuilds the Chinese products after `tools/fetch-chinese.py` |
| `node tools/build-icons.mjs` | Draws the icons from the logo |
| `tools/pack-reader.py` | Makes the files in `app/reader/` from the original models. Needs Python with `onnx`. Only for a new model |

`app/` is the whole website. `vercel.json` tells Vercel to publish that folder and adds the security headers.

A new language needs `app/lang/<code>.txt` with every line of `en.txt`, one line in `LANGUAGES` in `app/js/i18n.js`, and the names of common ingredients in `tools/common-names.txt`.

## Sources and licences

- **Open Food Facts**: products, ingredient names and categories, under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/). Everything in `app/data/` about products and ingredients, and `tests/fixtures/`, is adapted from it and available under the same licence.
- **MUIS**: [Singapore's halal food additive list](https://www.muis.gov.sg/halal/Religious-Guidelines/Food-Additives-Listing), 2016.
- **PaddleOCR**: the photo reading models PP-OCRv6 and PP-OCRv5, made smaller, Apache License 2.0. See `app/reader/v1/NOTICE`.
- **ONNX Runtime Web**: runs those models on the phone, MIT licence.
- **zxing-wasm**: the barcode reader, MIT licence.
- **Climate Crisis** and **Rubik**: the typefaces, SIL Open Font Licence. See `app/fonts/OFL.txt`.
- **circle-flags**: the flags, MIT licence.
- **OpenCC**: the tables between simplified and traditional Chinese, Apache License 2.0.
- **JAKIM**: its list of recognised halal certifiers of 30 January 2026, for the halal marks per country.
- **Wikipedia**: the share of Muslims per country, from [Islam by country](https://en.wikipedia.org/wiki/Islam_by_country), CC BY-SA 4.0.
- **Lucide**: the icons, ISC licence.
- **esbuild**: packs the scripts, MIT licence. It is not part of the app.
