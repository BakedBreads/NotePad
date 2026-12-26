// Every screen, as a function that builds it. No screen keeps state of its
// own: main.js passes in what to show and what each button does.
import { h, button, icon, iconButton, mark, outside } from './dom.js';
import { ALPHABETS } from './alphabets.js';
import { bars } from './bars.js';
import { verdict } from './engine.js';

const WORDS = { halal: 'Halal', doubtful: 'Doubtful', haram: 'Haram' };
const day = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** The English name, and the words on the pack when they say something else. */
function names({ english, original }) {
  if (!english || !original) return [capital(english || original), ''];
  // "Potatoes" next to "potato", or "sugar (12%)" next to "sugar", would only repeat itself.
  return original.toLowerCase().includes(english.toLowerCase().replace(/(oes|es|s|o|y)$/, '')) ? [capital(original), ''] : [capital(english), original];
}
const checkedBy = ({ opinions = [] }) => (opinions.length > 1 ? `Checked by ${opinions.map((opinion) => opinion.model).join(' and ')}.` : '');
const topBar = (title, ...controls) => h('header', { class: 'bar' }, h('p', { class: 'bar-title', dir: 'auto' }, title), h('div', { class: 'bar-controls' }, controls));

/** The product's own barcode: one bar for each ingredient, in label order. The ones that matter stand tall. */
const pattern = (findings) => h('div', { class: 'pattern', 'aria-hidden': 'true' }, findings.map((found, i) => h('i', { class: found.status, style: { '--i': i } })));

/** The verdict as it stands now, with the logos the person confirmed. */
export const judge = (entry, settings) => verdict(entry.findings, { strict: settings.strict, complete: entry.complete, halalLogo: Boolean(entry.halalLogo), veganLogo: Boolean(entry.veganLogo) });

// --- Scan ------------------------------------------------------------------------------

export function scanScreen({ onPhoto, onGallery, onType, onHistory, onSettings, onCamera, onInstall, onHideInstall, showInstall }) {
  const video = h('video', { playsinline: true, muted: true, autoplay: true, 'aria-label': 'Live camera picture' });
  video.muted = true;
  const hint = h('p', { class: 'hint', role: 'status' }, 'Point the camera at a barcode');
  const aim = h('div', { class: 'aim' }, h('div', { class: 'window' }, bars('top'), bars('bottom')), hint);
  const node = h('section', { class: 'screen scan' },
    h('div', { class: 'view' }, video),
    topBar('Is this halal?', iconButton('History', 'history', onHistory), iconButton('Settings', 'settings', onSettings)),
    aim,
    h('div', { class: 'panel' },
      showInstall && h('div', { class: 'install' }, button('Put this app on your phone', onInstall, { icon: 'download', kind: 'quiet' }), iconButton('Hide', 'close', onHideInstall)),
      button('Photo of the ingredients', onPhoto, { icon: 'camera', kind: 'main' }),
      h('div', { class: 'pair' }, button('From gallery', onGallery, { icon: 'image' }), button('Type it in', onType, { icon: 'keyboard' }))));
  const HINTS = {
    loading: 'Getting the scanner ready',
    looking: 'Point the camera at a barcode',
    stuck: 'Hold the phone a hand\u2019s length away, or tap \u201cType it in\u201d and enter the number',
    waiting: 'The scanner is not here yet. Trying again.',
    broken: 'The scanner could not be loaded. A photo of the ingredients works too.',
  };
  return {
    node,
    video,
    scanning(state) { if (hint.textContent !== HINTS[state]) hint.textContent = HINTS[state]; },
    cameraOff() {
      node.classList.add('no-camera');
      aim.replaceChildren(
        h('h1', { class: 'title' }, 'The camera is off'),
        h('p', {}, 'Allow the camera for this app in your phone settings to scan barcodes. You can still take a photo of the ingredients or type them in.'),
        button('Turn the camera on', onCamera));
    },
  };
}

// --- Working -----------------------------------------------------------------------------

const STEPS = {
  first: () => 'Getting the ingredient list',
  lookup: () => 'Finding the product',
  download: () => 'Getting the photo reader ready',
  read: () => 'Reading the label',
  list: (count) => (count ? `Checking ${count} ingredients` : 'Checking the ingredients'),
  second: (count) => (count === 1 ? 'Asking the AIs about 1 unusual ingredient' : `Asking the AIs about ${count} unusual ingredients`),
};

export function workingScreen({ photo, code, onCancel }) {
  const step = h('h1', { class: 'title', role: 'status', tabindex: '-1' }, photo ? STEPS.read() : code ? STEPS.lookup() : STEPS.list());
  const line = h('progress', { max: 1, 'aria-label': 'How far it is', hidden: true });
  const more = h('p', { class: 'more' });
  const node = h('section', { class: 'screen working' },
    h('div', { class: 'subject' }, photo ? h('img', { src: photo, alt: 'Your photo' }) : null, bars('busy')),
    code && h('p', { class: 'digits' }, code),
    step, line, more,
    button('Cancel', onCancel));
  return {
    node,
    focus: step,
    /** `done` is a number of things, or for a download the part that has arrived. */
    step(name, done, total) {
      const words = STEPS[name](done);
      if (step.textContent !== words) step.textContent = words; // read out only when it changes
      const part = name === 'download' ? done : name === 'read' && total ? done / total : undefined;
      line.hidden = part === undefined;
      if (part !== undefined) line.value = part;
      more.textContent = { first: 'This happens only once. After that, the list is on your phone.', download: 'This happens only once. After that, photos work without internet too.' }[name] ?? '';
    },
  };
}

// --- Result --------------------------------------------------------------------------------

function row(found) {
  const [name, printed] = names(found);
  const isFine = found.status === 'ok';
  // Fine ingredients only give a reason when it is not obvious.
  const why = isFine ? (found.settled || found.opinions ? found.why : '') : found.why || 'This is not on the list and could not be checked.';
  return h('li', { class: `row${isFine ? ' fine' : ''}` }, mark(found.status), h('div', {},
    h('p', { class: 'row-name', dir: 'auto' }, name),
    printed && h('p', { class: 'row-original', dir: 'auto' }, printed),
    why && h('p', { class: 'row-why' }, `${why} ${checkedBy(found)}`)));
}

const group = (title, list, make) => list.length > 0 && h('section', { class: 'group' }, h('h2', {}, `${title} (${list.length})`), h('ul', {}, list.map(make)));

function logoQuestion(entry, result, onLogo) {
  const answered = entry.halalLogo || entry.veganLogo;
  // Nothing talks away pork or wine. "Pepperoni" can be beef when the pack is halal.
  const final = result.findings.some((found) => found.status === 'haram' && found.group !== 'porkish');
  if (final || (result.verdict === 'halal' && !answered) || !entry.complete) return null;
  const { halal, vegan } = entry.seen ?? {};
  const question = halal === 'database' ? 'The food database says this has a halal label. Can you see it on your pack?'
    : halal ? `The photo seems to show a halal logo${same(halal, 'halal') ? '' : ` (${halal})`}. Can you see it on the pack?`
      : vegan ? 'This seems to have a vegan logo. Can you see it on the pack?'
        : 'Does the pack have one of these?';
  const toggle = (label, key) => h('button', { type: 'button', class: 'toggle', 'aria-pressed': String(Boolean(entry[key])), onclick: () => onLogo(key) }, icon(entry[key] ? 'check' : 'plus'), h('span', {}, label));
  return h('div', { class: 'logos' }, h('p', {}, question), h('div', { class: 'pair' }, toggle('Halal logo', 'halalLogo'), toggle('Vegan logo', 'veganLogo')));
}

function sourceNote(entry) {
  if (entry.kind === 'barcode') return `These ingredients come from Open Food Facts, a free database that anyone can edit${entry.edited ? `. This product was last changed on ${day(entry.edited)}` : ''}. Compare them with your pack.`;
  if (entry.kind === 'photo') return `${entry.reader === 'phone' ? 'This phone' : 'Gemini'} read these ingredients from your photo. Compare them with your pack.`;
  return 'This is what you typed in.';
}

export const notices = (list, onAction) => list.map((item) => h('div', { class: 'notice' }, h('p', {}, item.message),
  item.action && (item.action.href ? outside(item.action.label, item.action.href) : button(item.action.label, () => onAction(item.action), { kind: 'quiet' }))));

export function resultScreen(entry, { settings, onLogo, onPhoto, onMore, onWhole, onFix, onClose, onAgain, onAction }) {
  const result = judge(entry, settings);
  const by = (...statuses) => result.findings.filter((found) => statuses.includes(found.status));
  const word = h('h1', { class: 'word', tabindex: '-1' }, WORDS[result.verdict]);
  const node = h('section', { class: `screen result ${result.verdict}` },
    h('div', { class: 'field' },
      topBar(h('span', {}, entry.image && h('img', { class: 'thumb', src: entry.image, alt: '', crossorigin: 'anonymous' }), entry.name || 'Your ingredients'), iconButton('Close', 'close', onClose)),
      pattern(result.inOrder),
      h('div', { class: 'answer' }, word, h('p', { class: 'reason' }, result.headline)),
      logoQuestion(entry, result, onLogo),
      !entry.complete && button('Add a photo of the rest', onMore, { icon: 'camera', kind: 'on-colour' }),
      !entry.complete && button('That is the whole list', onWhole, { icon: 'check', kind: 'on-colour outline' })),
    h('div', { class: 'sheet' },
      group('Haram', by('haram'), row),
      group('Doubtful', by('doubtful', 'unknown'), row),
      group('Small notes', by('note'), row),
      group('Fine', by('ok'), row),
      entry.printed && h('section', { class: 'group' }, h('h2', {}, entry.kind === 'photo' ? 'What the app read' : 'As printed on the pack'), h('p', { class: 'printed', dir: 'auto' }, entry.printed),
        entry.kind === 'photo' && button('Fix a mistake', () => onFix(entry.printed), { icon: 'keyboard', kind: 'quiet' })),
      notices(entry.notices ?? [], onAction),
      h('div', { class: 'small-print' }, h('p', {}, sourceNote(entry)), h('p', {}, `This app only knows what the label says. It is not a halal certificate.${settings.strict ? ' Strict is on, so small doubts count as doubtful.' : ''}`))),
    h('footer', { class: 'actions' },
      entry.kind === 'barcode' && button('Use a photo', onPhoto, { icon: 'camera' }),
      button('Scan another', onAgain, { icon: 'barcode', kind: 'main' })));
  return { node, focus: word, verdict: result.verdict };
}

// --- When there is no answer -----------------------------------------------------------------

const MISSING = {
  not_found: { title: 'Not in the database', text: 'Nobody has added this barcode yet. Take a photo of the ingredients instead.', photo: 'Photo of the ingredients' },
  chinese: { title: 'Take a photo instead', text: 'Most Chinese products are not in the food database. Photograph the list that starts with \u201c配料\u201d, and this phone reads it for you.', photo: 'Photo of 配料' },
  no_ingredients: { title: 'No ingredient list in that photo', text: 'Turn the pack around and photograph the small print that starts with “Ingredients”.', photo: 'Take another photo' },
  unreadable: { title: 'The photo is hard to read', text: 'Go closer, hold still and keep light off the shiny parts. Then take another one.', photo: 'Take another photo' },
};

/** Asks which letters are on the pack, when the phone cannot tell. */
const letterChoice = (onLetters) => h('div', { class: 'letters', role: 'group', 'aria-label': 'Which letters are on the pack?' }, Object.entries(ALPHABETS).filter(([name]) => name !== 'latin').map(([name, { label }]) => button(label, () => onLetters(name))));

export function missingScreen(entry, { onPhoto, onType, onLetters, onClose }) {
  const about = entry.kind === 'barcode' && entry.status === 'no_ingredients'
    ? { title: entry.name || 'No ingredients yet', text: 'The database knows this product but not its ingredients. Take a photo of the list on the pack.', photo: 'Photo of the ingredients' }
    : entry.askLetters ? { title: 'No list found yet', text: 'If the letters on the pack are not A B C, tap the kind you see. If they are, go closer and photograph the small print that starts with “Ingredients”.', photo: 'Take another photo' }
    : entry.kind === 'text' ? { title: 'No ingredients in that', text: 'Type at least one ingredient, such as “gelatine” or “E471”.', photo: 'Photo of the ingredients' }
      : MISSING[entry.status === 'not_found' && /^69\d{11}$/.test(entry.code) ? 'chinese' : entry.status];
  const title = h('h1', { class: 'title', tabindex: '-1' }, about.title);
  return {
    focus: title,
    node: h('section', { class: 'screen message' }, topBar('', iconButton('Close', 'close', onClose)),
      h('div', { class: 'middle' }, entry.code && h('p', { class: 'digits' }, entry.code), title, h('p', {}, about.text),
        entry.askLetters && letterChoice(onLetters)),
      h('div', { class: 'panel' }, button(about.photo, onPhoto, { icon: 'camera', kind: 'main' }), button('Type it in', onType, { icon: 'keyboard' }))),
  };
}

const PROBLEMS = {
  offline: 'No connection', slow: 'No connection', busy: 'Busy right now', unclear: 'That did not work', limit: 'Used up for today', 'bad-code': 'Check your AI code',
  verify: 'Google wants to check you', region: 'Not available there', privacy: 'One setting to change', photo: 'That photo did not open', reader: 'The photo could not be read',
};

export function problemScreen(error, { onAgain, onType, onClose, onAction }) {
  const title = h('h1', { class: 'title', tabindex: '-1' }, PROBLEMS[error.kind] ?? 'Something went wrong');
  const { action } = error;
  return {
    focus: title,
    node: h('section', { class: 'screen message' }, topBar('', iconButton('Close', 'close', onClose)),
      h('div', { class: 'middle' }, title, h('p', {}, error.message)),
      h('div', { class: 'panel' },
        action && (action.href ? outside(action.label, action.href, 'main') : button(action.label, () => onAction(action), { kind: 'main' })),
        error.kind === 'bad-code' && button('Open Settings', () => onAction({ screen: 'settings' })),
        button('Try again', onAgain, { kind: action ? 'plain' : 'main' }),
        !['bad-code', 'verify', 'privacy'].includes(error.kind) && button('Type it in', onType, { icon: 'keyboard' }))),
  };
}

// --- Type ---------------------------------------------------------------------------------------

export function typeScreen({ onCheck, onClose, text = '' }) {
  const box = h('textarea', { id: 'typed', rows: '5', placeholder: 'Sugar, palm oil, E471, gelatine', autocapitalize: 'sentences', spellcheck: 'false' }, text);
  const send = () => (box.value.trim() ? onCheck(box.value) : box.focus());
  return {
    focus: box,
    node: h('section', { class: 'screen page' }, topBar(text ? 'Fix the text' : 'Type ingredients', iconButton('Close', 'close', onClose)),
      h('div', { class: 'content' },
        h('label', { for: 'typed' }, text ? 'Compare this with your pack and change what is wrong' : 'Type or paste ingredients in any language, or the number under a barcode'),
        box,
        button('Check', send, { kind: 'main' }))),
  };
}

// --- History -----------------------------------------------------------------------------------------

export function historyScreen(list, { settings, onOpen, onClear, onClose }) {
  const title = h('h1', { class: 'title', tabindex: '-1' }, 'History');
  return {
    focus: title,
    node: h('section', { class: 'screen page' }, topBar('', iconButton('Close', 'close', onClose)),
      h('div', { class: 'content' }, title,
        list.length ? h('ul', { class: 'past' }, list.map((entry) => {
          const { verdict: answer } = judge(entry, settings);
          return h('li', {}, h('button', { type: 'button', class: 'past-item', onclick: () => onOpen(entry) }, mark({ halal: 'ok' }[answer] ?? answer),
            h('span', { class: 'past-name' }, entry.name || 'Your ingredients'), h('span', { class: 'past-about' }, `${WORDS[answer]}, ${day(entry.at)}`), icon('next')));
        })) : h('p', {}, 'Nothing checked yet. Your last 100 checks will show up here.'),
        list.length > 0 && button('Clear history', onClear, { icon: 'trash' }))),
  };
}

// --- Settings ------------------------------------------------------------------------------------------

function codeForm({ id, title, about, steps, link, label, value, onTest }) {
  const input = h('input', { id, type: 'password', value, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
  const said = h('p', { class: 'said', role: 'status' });
  const test = button(`Save and test ${label}`, async () => {
    said.className = 'said';
    said.replaceChildren(input.value.trim() ? 'Trying it out. This can take a few seconds.' : 'Paste the code first.');
    if (!input.value.trim()) return;
    test.disabled = true;
    const { ok, message, action } = await onTest(input.value.trim());
    test.disabled = false;
    said.className = `said ${ok ? 'good' : 'bad'}`;
    said.replaceChildren(message, ...(action?.href ? [' ', outside(action.label, action.href)] : []));
  });
  return h('section', { class: 'card' }, h('h3', {}, title), h('p', {}, about), h('ol', {}, steps.map((step) => h('li', {}, step))), outside(link.label, link.href, 'plain'),
    h('label', { for: id }, `${label} (API key)`), input, test, said);
}

export function settingsScreen(settings, { count, onTestGoogle, onTestRouter, onStrict, onInstall, onClose, installed, appleBrowser }) {
  const title = h('h1', { class: 'title', tabindex: '-1' }, 'Settings');
  const choice = (label, value, text) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'strict', checked: settings.strict === value, onchange: () => onStrict(value) }), h('span', {}, h('strong', {}, label), h('span', {}, text)));
  return {
    focus: title,
    node: h('section', { class: 'screen page' }, topBar('', iconButton('Close', 'close', onClose)),
      h('div', { class: 'content' }, title,
        !installed && h('section', { class: 'card' }, h('h2', {}, 'Put it on your phone'), h('p', {}, `It opens full screen, like any other app.${appleBrowser ? ' On an iPhone, your history and settings here do not move with it.' : ''}`), button('How to install', onInstall, { icon: 'download' })),
        h('h2', {}, 'How careful'),
        h('fieldset', { class: 'card' }, h('legend', { class: 'hidden' }, 'How careful'),
          choice('Normal', false, 'Small doubts, such as how citric acid is made, are shown as a note.'), choice('Strict', true, 'Every small doubt turns the answer yellow.')),
        h('h2', {}, 'Extra AIs, if you want them'),
        h('p', {}, 'You do not need these. Barcodes, photos and typing all work without any setup. Two extra AIs can judge rare ingredients that are not on the app\u2019s list. They are free, but each needs a code from your own account. The codes are saved only on this phone.'),
        codeForm({ id: 'google', title: 'Gemini, by Google', about: 'Judges rare ingredients, and reads your photos instead of this phone.', label: 'Google code', value: settings.googleCode, onTest: onTestGoogle,
          steps: ['Open Google AI Studio and sign in. You must be 18 or older.', 'Tap “Create API key” and copy it.', 'Paste it here.'], link: { label: 'Open Google AI Studio', href: 'https://aistudio.google.com/api-keys' } }),
        codeForm({ id: 'router', title: 'GLM-5.3, through OpenRouter', about: 'Gives the second opinion on rare ingredients, up to 50 times a day.', label: 'OpenRouter code', value: settings.routerCode, onTest: onTestRouter,
          steps: ['Open OpenRouter and make a free account.', 'Tap “Create key”, give it any name and copy it.', 'Paste it here.'], link: { label: 'Open OpenRouter', href: 'https://openrouter.ai/settings/keys' } }),
        h('h2', {}, 'Where the answers come from'),
        h('p', {}, `The app checks every ingredient against its own list of ${count.toLocaleString('en-GB')}. What is not on it stays yellow. If you add both codes, the two AIs judge those, and both must agree before it can be halal.`),
        h('ul', { class: 'links' },
          h('li', {}, outside('Singapore’s official halal additive list (MUIS, 2016)', 'https://www.muis.gov.sg/halal/Religious-Guidelines/Food-Additives-Listing')),
          h('li', {}, outside('Open Food Facts, for products and ingredient names (Open Database Licence)', 'https://world.openfoodfacts.org')),
          h('li', {}, outside('PaddleOCR, the free AI that reads photos on this phone (Apache Licence)', 'https://github.com/PaddlePaddle/PaddleOCR'))),
        h('h2', {}, 'What leaves this phone'),
        h('p', {}, 'Photos are read on this phone and are not sent anywhere. Barcodes are sent to Open Food Facts to find the product. Your history stays here.'),
        h('p', {}, 'If you add a Google code, your photos go to Google instead. On its free plan Google may keep them and people there may look at them, so only photograph food labels. Rare ingredients then go to Google and OpenRouter. Each code is only sent to the AI it belongs to.'))),
  };
}

// --- Install --------------------------------------------------------------------------------------------------

export function installScreen({ apple, canPrompt, onInstall, onClose }) {
  const title = h('h1', { class: 'title', tabindex: '-1' }, 'Put this app on your phone');
  const steps = apple
    ? [['Open this page in Safari.'], ['Tap ', icon('share'), ' Share. On newer iPhones it is behind the three dots.'], ['Tap ', icon('addSquare'), ' Add to Home Screen, then Add.']]
    : [['Open this page in Chrome.'], ['Tap the three dots at the top right.'], ['Tap Add to Home screen, then Install.']];
  return {
    focus: title,
    node: h('section', { class: 'screen page' }, topBar('', iconButton('Close', 'close', onClose)),
      h('div', { class: 'content' }, title, h('p', {}, 'It gets its own icon and opens full screen, like any other app.'),
        canPrompt ? button('Install the app', onInstall, { icon: 'download', kind: 'main' }) : h('ol', { class: 'steps' }, steps.map((step) => h('li', {}, step))))),
  };
}
