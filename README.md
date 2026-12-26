# Is this halal?

A free phone app that checks food. Scan a barcode, photograph an ingredient list in any language, or type the ingredients in. The whole screen turns green (Halal), yellow (Doubtful) or red (Haram), with a reason for every ingredient.

It is a web page you add to your home screen. There is no app store, no account, no server and nothing to set up. After the first photo, photos and typing work without internet too.

## How an answer is decided

1. **A fixed list decides first.** `app/data/ingredients.json` holds about 6,700 ingredients under 116,000 names in 158 languages. It joins Singapore's official halal additive list (MUIS, 2016) with the Open Food Facts food dictionary, the rules in `tools/rules.mjs` and extra label words in `tools/extra-names.txt`.
2. **What the product is counts too.** Beer lists only water, malt, hops and yeast, cheese rarely names its rennet, and American bacon lists only what it was cured with. So the app also looks at the product's category, its alcohol strength and its name.
3. **An AI on the phone reads photos.** It turns the photo into text and nothing more, so the list still decides. A word it is unsure about is never taken for something harmless, and whatever it cannot read makes the answer Doubtful.
4. **What the list does not know is Doubtful.** With the two optional codes below, Gemini and GLM-5.3 judge such ingredients separately. Both must say halal before one is fine.
5. **The worst ingredient wins.** A list that is cut off, blurry or empty is never Halal.

An AI can make an answer more careful, never less.

| Status | Examples |
|---|---|
| Haram | pork, lard, bacon, wine, beer, blood |
| Doubtful | gelatine, E471, meat without a halal logo, cheese, carmine (E120), alcohol, vanilla extract |
| Small note | citric acid, soy sauce, flavouring, shrimp. Strict mode turns these yellow |
| Fine | plants, minerals, milk, eggs, fish |

A halal logo that you confirm on the pack settles doubts. It also settles ham or pepperoni, which a halal pack makes from beef or turkey. It never settles pork itself or alcohol.

## How well it was checked

**The list.** It was run over 141,723 real products from Open Food Facts, without the AIs. A separate word search found pork in 6,678 of them. Three came out halal, all of them rightly (two pepper spreads whose Polish name looks like "pepperoni", and a halal turkey bacon). None of the 4,649 products filed as alcoholic drinks came out halal. About one product in five is yellow only because the list does not know a word in it.

**The photo reader.** It read 198 real label photos, most of them never used while building it. 117 show something haram: 108 came out Haram, 6 Doubtful, and 3 could not be read. None came out Halal.

2,000 real products are kept in `tests/fixtures/` and checked by `npm test`.

## What it cannot do

- It only knows what the label or the database says. It is not a halal certificate.
- Anyone can edit Open Food Facts, so compare its ingredients with your pack. It has few Chinese products, so the app asks for a photo of the list there.
- The photo reader knows Latin, Chinese, Japanese, Korean, Arabic, Cyrillic, Thai and Greek letters. It cannot read Vietnamese or Indian scripts yet.
- It cannot see a halal logo that is only a picture. It asks you.

## In China

`vercel.app` is blocked there, and so is Google. The app needs neither once it is on the phone, but it has to be opened from an address that can be reached. It runs from any plain web host and any folder, such as GitHub Pages (Settings, Pages, "Deploy from a branch", this branch, folder `/ (root)`). The app is then under `/NotePad/app/`.

Phones set to Chinese or in a Chinese time zone fetch one reading model that knows both Chinese and Latin letters. Downloads that break off or go silent are tried again.

## Two optional AI codes

Everything works without them. A free Google code and a free OpenRouter code let two more AIs judge ingredients the list does not know. You paste them in Settings. They are saved only on your phone, and each one is only sent to the AI it belongs to. **Never put a code in this repository. It is public.**

The AI models are named at the top of `app/js/ai.js`. If one is retired, change its name there.

## Working on it

There is nothing to install for the app itself. You need Node 22, and Playwright for the app tests.

| Command | What it does |
|---|---|
| `npm test` | Tests the checker, the list, the lookups and the AI calls (with fake replies) |
| `npm run test:app` | Runs the real app, with its photo reader, in a phone-sized browser with a fake camera |
| `npm run evaluate` | Checks real products and reports anything that looks wrong |
| `npm run data` | Rebuilds the ingredient list after a change in `tools/rules.mjs` or `tools/extra-names.txt` |
| `npm run sw` | Rebuilds `app/sw.js` and the script list in `app/index.html`. Run it after any change in `app/`, or phones keep the old version |
| `tools/pack-reader.py` | Makes the files in `app/reader/` from the original models. Needs Python with `onnx`. Only for a new model |

`app/` is the whole website. `vercel.json` tells Vercel to publish that folder and adds the security headers.

## Sources and licences

- **Open Food Facts**: products, ingredient names and categories, under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/). `app/data/ingredients.json` and `tests/fixtures/` are adapted from it and are available under the same licence.
- **MUIS**: [Singapore's halal food additive list](https://www.muis.gov.sg/halal/Religious-Guidelines/Food-Additives-Listing), 2016.
- **PaddleOCR**: the photo reading models PP-OCRv6 and PP-OCRv5, made smaller, Apache License 2.0. See `app/reader/v1/NOTICE`.
- **ONNX Runtime Web**: runs those models on the phone, MIT licence.
- **zxing-wasm**: the barcode reader, MIT licence.
- **Archivo**: the typeface, SIL Open Font Licence.
- **Lucide**: the icons, ISC licence.
