# Is this halal?

A free phone app that checks food. Scan a barcode, photograph an ingredient list in any language, or type the ingredients in. The whole screen turns green (Halal), yellow (Doubtful) or red (Haram), with a reason for every ingredient.

It is a web page you add to your home screen. There is no app store, no account and no server.

## How an answer is decided

1. **A fixed list decides first.** `app/data/ingredients.json` holds about 6,700 ingredients under 114,000 names in 158 languages. It joins Singapore's official halal additive list (MUIS, 2016) with the Open Food Facts food dictionary, the rules in `tools/rules.mjs` and extra label words in `tools/extra-names.txt`.
2. **What the product is counts too.** Beer lists only water, malt, hops and yeast, cheese rarely names its rennet, and American bacon lists only what it was cured with. So the app also looks at the product's category, its alcohol strength and its name.
3. **Two AIs judge only what is not on the list.** Gemini and GLM-5.3 answer separately. Both must say halal before an ingredient is fine. If they disagree, or one is missing, it is Doubtful.
4. **The worst ingredient wins.** A list that is cut off, blurry or empty is never Halal.

An AI can make an answer more careful, never less.

| Status | Examples |
|---|---|
| Haram | pork, lard, bacon, wine, beer, blood |
| Doubtful | gelatine, E471, meat without a halal logo, cheese, carmine (E120), alcohol, vanilla extract |
| Small note | citric acid, soy sauce, flavouring, shrimp. Strict mode turns these yellow |
| Fine | plants, minerals, milk, eggs, fish |

A halal logo that you confirm on the pack settles doubts. It also settles ham or pepperoni, which a halal pack makes from beef or turkey. It never settles pork itself or alcohol.

## How well it was checked

The list and the rules were run over 422,862 real products from Open Food Facts, without the AIs. A separate word search found pork in 20,504 of them. Seven came out halal, all of them rightly (such as vegan ham, halal turkey bacon, and a label that says it has no pork). None of the 13,971 products filed as alcoholic drinks came out halal. About one product in five is yellow only because the list does not know a word in it. That is what the two AIs are for.

2,000 real products are kept in `tests/fixtures/` and checked by `npm test`.

## What it cannot do

It only knows what the label or the database says. It is not a halal certificate. Anyone can edit Open Food Facts, so compare its ingredients with your pack.

## The two AI codes

Barcodes and typing work without any setup. Photos need a free Google code, and unusual ingredients need that and a free OpenRouter code. You paste them in Settings. They are saved only on your phone, and each one is only sent to the AI it belongs to. **Never put a code in this repository. It is public.**

The AI models are named at the top of `app/js/ai.js`. If one is retired, change its name there.

## Working on it

There is nothing to install for the app itself. You need Node 22, and Playwright for the app tests.

| Command | What it does |
|---|---|
| `npm test` | Tests the checker, the list, the lookups and the AI calls (with fake replies) |
| `npm run test:app` | Runs the real app in a phone-sized browser with a fake camera |
| `npm run evaluate` | Checks real products and reports anything that looks wrong |
| `npm run data` | Rebuilds the ingredient list after a change in `tools/rules.mjs` or `tools/extra-names.txt` |
| `npm run sw` | Rebuilds `app/sw.js`. Run it after any change in `app/`, or phones keep the old version |

`app/` is the whole website. `vercel.json` tells Vercel to publish that folder and adds the security headers.

## Sources and licences

- **Open Food Facts**: products, ingredient names and categories, under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/). `app/data/ingredients.json` and `tests/fixtures/` are adapted from it and are available under the same licence.
- **MUIS**: [Singapore's halal food additive list](https://www.muis.gov.sg/halal/Religious-Guidelines/Food-Additives-Listing), 2016.
- **zxing-wasm**: the barcode reader, MIT licence.
- **Archivo**: the typeface, SIL Open Font Licence.
- **Lucide**: the icons, ISC licence.
