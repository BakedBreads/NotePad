// Starts the app and connects the screens to the checker.
import { likelyAlphabets } from './alphabets.js';
import { askGemini, askGlm, readLabel, testGemini, testOpenRouter, whoseCode } from './ai.js';
import { reveal } from './bars.js';
import { checkBarcode, checkPhotos, checkText } from './check.js';
import { h } from './dom.js';
import { download } from './download.js';
import { createEngine } from './engine.js';
import { preparePhoto } from './photo.js';
import { lookup } from './products.js';
import { createReader } from './reader.js';
import { createScanner } from './scanner.js';
import { createStore } from './store.js';
import * as ui from './ui.js';

const main = document.querySelector('main');
const themeColour = document.querySelector('meta[name="theme-color"]');
const COLOURS = { halal: '#37c871', doubtful: '#ffbf2b', haram: '#f2483c' };
const GROUND = '#0b0f0d';

const storage = (() => {
  try {
    localStorage.setItem('halal.test', '1');
    localStorage.removeItem('halal.test');
    return localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  }
})();
const store = createStore(storage);

const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let engine;
const ready = download('data/ingredients.json').then((bytes) => {
  const data = JSON.parse(new TextDecoder().decode(bytes));
  engine = createEngine(data);
  return data.items.length;
});
let known = 0;
ready.then((count) => { known = count; }).catch(() => {});

const likely = () => likelyAlphabets({ languages: navigator.languages, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, last: store.settings().letters });
const reader = createReader({
  start: () => new Worker(new URL('./reader-worker.js', import.meta.url), { type: 'module' }),
  threads: window.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency ?? 2) - 1)) : 1,
});

let turn = 0; // goes up whenever a check is started or cancelled, so late answers are ignored
let photos = []; // photos of the pack being checked
let again = () => {};
let scanner;
let installPrompt;
let justChecked = ''; // the last barcode, so it is not read again while still in view

// --- Moving between screens ----------------------------------------------------------------

function show({ node, focus, verdict }) {
  scanner?.stop();
  scanner = undefined;
  main.replaceChildren(node);
  window.scrollTo(0, 0);
  themeColour.content = COLOURS[verdict] ?? GROUND;
  focus?.focus({ preventScroll: true });
}

/** Opens a screen on top of the camera, so the phone's back button returns to it. */
function open(screen) {
  if (history.state?.over) history.replaceState({ over: true }, '');
  else history.pushState({ over: true }, '');
  show(screen);
}

const close = () => (history.state?.over ? history.back() : scan());

window.addEventListener('popstate', () => {
  turn += 1;
  scan();
});

// --- Scan --------------------------------------------------------------------------------------

function scan() {
  photos = [];
  const screen = ui.scanScreen({
    onPhoto: () => takePhoto(), onGallery: () => takePhoto({ gallery: true }), onType: () => type(), onHistory: past, onSettings: settings, onCamera: scan,
    onInstall: install, showInstall: !installed && storage.getItem('halal.install') !== 'hidden',
    onHideInstall: () => { storage.setItem('halal.install', 'hidden'); scan(); },
  });
  show(screen);
  scanner = createScanner(screen.video, (code) => {
    navigator.vibrate?.(40);
    justChecked = code;
    run((ctx) => checkBarcode(code, ctx), { code });
  }, justChecked, (state) => { if (scanner === mine) screen.scanning(state); });
  const mine = scanner;
  mine.start().catch(() => { if (scanner === mine) screen.cameraOff(); });
}

document.addEventListener('visibilitychange', () => {
  if (!scanner) return;
  if (document.hidden) scanner.stop();
  else if (!scanner.on) scan();
});

// --- Photos -------------------------------------------------------------------------------------------

let adding = false;
const fromCamera = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });
const fromGallery = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });
document.body.append(fromCamera, fromGallery);

function takePhoto({ gallery = false, more = false } = {}) {
  adding = more;
  scanner?.stop(); // the phone's own camera app needs the camera
  (gallery ? fromGallery : fromCamera).click();
}

for (const input of [fromCamera, fromGallery]) {
  input.addEventListener('change', async () => {
    const [file] = input.files;
    input.value = '';
    if (!file) return;
    try {
      const photo = await preparePhoto(file);
      photos = adding ? [...photos, photo] : [photo];
      run((ctx) => checkPhotos(photos, ctx), { photo: photo.preview });
    } catch (error) {
      open(ui.problemScreen(error, { onAgain: () => takePhoto(), onType: () => type(), onClose: close, onAction: act }));
    }
  });
  input.addEventListener('cancel', () => { if (scanner && !scanner.on) scan(); });
}

// --- Checking ---------------------------------------------------------------------------------------------

/** `extra` is what a retry adds, such as the letters somebody chose. */
async function run(check, about, extra = {}) {
  turn += 1;
  const mine = turn;
  again = () => run(check, about, extra);
  const screen = ui.workingScreen({ ...about, onCancel: close });
  open(screen);
  try {
    if (!engine) screen.step('first');
    await ready;
    const result = await check({
      engine, settings: store.settings(), ai: { readLabel, askGemini, askGlm }, products: { lookup },
      reader: { read: (photo, options) => reader.read(photo, { likely: likely(), ...options }) },
      onStep: (step, done, total) => { if (mine === turn) screen.step(step, done, total); }, ...extra,
    });
    if (mine !== turn) return;
    if (result.status !== 'done') open(ui.missingScreen(result, { onPhoto: () => takePhoto(), onType: () => type(), onClose: close, onLetters: (alphabet) => { store.saveSettings({ letters: alphabet }); run(check, about, { alphabet }); } }));
    else await answer(store.remember(result));
  } catch (error) {
    if (mine === turn) open(ui.problemScreen(error.kind ? error : { message: 'The app ran into a problem. Try again.' }, { onAgain: () => again(), onType: () => type(), onClose: close, onAction: act }));
  }
}

/** Shows an answer. The bars carry its colour in unless it is only being reopened. */
async function answer(entry, { quietly = false, focusOn } = {}) {
  const mine = turn;
  const screen = ui.resultScreen(entry, {
    settings: store.settings(), onClose: close, onAgain: close, onPhoto: () => takePhoto(), onMore: () => takePhoto({ more: true }), onAction: act,
    onFix: (text) => type(text), onWhole: () => answer(store.remember({ ...entry, complete: true })),
    onLogo: (key) => answer(store.remember({ ...entry, [key]: !entry[key] }), { focusOn: key }),
  });
  const uncover = quietly ? () => {} : await reveal(screen.verdict);
  if (mine === turn) {
    open(screen);
    if (focusOn) main.querySelectorAll('.toggle')[focusOn === 'halalLogo' ? 0 : 1]?.focus({ preventScroll: true });
    if (!quietly) navigator.vibrate?.({ halal: [30], doubtful: [30, 70, 30], haram: [160] }[screen.verdict]);
  }
  uncover();
}

// --- Other screens --------------------------------------------------------------------------------------------

const act = (action) => { if (action.screen === 'settings') settings(); };

/** "6 901668 929716" is a barcode, not an ingredient. */
const barcodeIn = (text) => (/^[\d\s-]+$/.test(text) && /^(?:\d{8}|\d{12,14})$/.test(text.replace(/\D/g, '')) ? text.replace(/\D/g, '') : '');

function type(text = '') {
  open(ui.typeScreen({ text, onClose: close, onCheck: (typed) => { const code = barcodeIn(typed); run((ctx) => (code ? checkBarcode(code, ctx) : checkText(typed, ctx)), code ? { code } : {}); } }));
}

function past() {
  open(ui.historyScreen(store.history(), {
    settings: store.settings(), onClose: close, onOpen: (entry) => answer(entry, { quietly: true }),
    onClear: () => { if (window.confirm('Clear all your past checks?')) { store.clearHistory(); past(); } },
  }));
}

/** Tries a pasted code for real before saying it works. */
async function tryCode(kind, code) {
  const owner = whoseCode(code);
  if (owner && owner !== kind) return { ok: false, message: `This looks like ${owner === 'google' ? 'a Google' : 'an OpenRouter'} code. Paste it in the other box.` };
  store.saveSettings(kind === 'google' ? { googleCode: code } : { routerCode: code });
  try {
    const { left, limit } = await (kind === 'google' ? testGemini(code) : testOpenRouter(code));
    return { ok: true, message: `It works.${left === undefined ? '' : ` ${left} of ${limit} free checks left today.`}` };
  } catch (error) {
    return { ok: false, message: error.message, action: error.action };
  }
}

function settings() {
  open(ui.settingsScreen(store.settings(), {
    count: known, installed, appleBrowser: apple && !installed, onClose: close, onInstall: install,
    onTestGoogle: (code) => tryCode('google', code), onTestRouter: (code) => tryCode('openrouter', code), onStrict: (strict) => store.saveSettings({ strict }),
  }));
}

function install() {
  open(ui.installScreen({ apple, canPrompt: Boolean(installPrompt), onClose: close, onInstall: async () => { await installPrompt.prompt(); installPrompt = undefined; close(); } }));
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});

// --- Start --------------------------------------------------------------------------------------------------------

history.replaceState({}, '');
scan();
navigator.storage?.persist?.().catch(() => {});
// The first photo needs the reader, so it is fetched while nobody is waiting for it.
ready.then(async () => {
  if ('serviceWorker' in navigator) await Promise.race([navigator.serviceWorker.ready, new Promise((resolve) => { setTimeout(resolve, 20000); })]);
  if (!navigator.connection?.saveData) reader.fetch(likely());
}).catch(() => {});
// Keeping the app on the phone can wait until it runs, so both do not fight over a slow line.
if ('serviceWorker' in navigator) ready.catch(() => {}).then(() => navigator.serviceWorker.register('sw.js')).catch(() => {});
