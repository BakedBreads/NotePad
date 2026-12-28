// Starts the app and connects the screens to the checker, the tea and Bao.
import { likelyAlphabets } from './alphabets.js';
import { createChat } from './chat.js';
import { checkBarcode, checkPhotos, checkText } from './check.js';
import { button, fit, h, setFlags } from './dom.js';
import { download } from './download.js';
import { createEngine } from './engine.js';
import { readLabel } from './gemini.js';
import { LANGUAGES, language, namesReady, pick, t, useLanguage } from './i18n.js';
import { fetchPhoto, preparePhoto } from './photo.js';
import { lookup } from './products.js';
import { finishSignIn, judges, judgeWith, startSignIn, tryKey } from './providers.js';
import { createReader } from './reader.js';
import { createScanner, warmUp } from './scanner.js';
import { answerScreen, workingScreen } from './screens/answer.js';
import { chatScreen } from './screens/chat.js';
import { homeScreen } from './screens/home.js';
import { headline, judge } from './screens/parts.js';
import { bigCard, languageOf, placesScreen, snacksScreen, tipsScreen } from './screens/places.js';
import { aboutScreen, aiScreen, installScreen, settingsScreen } from './screens/settings.js';
import { historyScreen, missingScreen, problemScreen, typeScreen } from './screens/small.js';
import { createSnacks } from './snacks.js';
import { createStore } from './store.js';
import { mailLink, VERSION } from './support.js';
import { showCity } from './world/city.js';
import { enter } from './world/entrance.js';
import { beCalm, isCalm } from './world/loop.js';
import { createTea } from './world/tea.js';

const main = document.querySelector('main');
const themeColour = document.querySelector('meta[name="theme-color"]');
const COLOURS = { halal: '#1fcb7d', doubtful: '#ffc629', haram: '#ff4b3a' };
const AIR = '#ffc9da';

const storage = (() => {
  try {
    localStorage.setItem('halal.test', '1');
    localStorage.removeItem('halal.test');
    return localStorage;
  } catch {
    const kept = new Map();
    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
  }
})();
const store = createStore(storage);
beCalm(store.settings().calm);

const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// --- The app's own files -------------------------------------------------------------------

const asText = async (path, options) => new TextDecoder().decode(await download(path, options));
const asData = async (path, options) => JSON.parse(await asText(path, options));
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
/** The same for something a person is waiting for. A blocked address never answers, so this gives up after a while. */
const soon = (path, ms = 7000) => {
  let late = false;
  return Promise.race([asData(path, { wanted: () => !late }), pause(ms).then(() => { late = true; throw new Error('Failed to fetch'); })]);
};
const once = (work) => { let coming; return () => { coming ??= work(); coming.catch(() => { coming = undefined; }); return coming; }; };

let engine;
let known = 0;
// The scanner is needed first, so on a slow line it gets the line to itself for a moment.
const ready = Promise.race([warmUp(), pause(3500)]).then(() => asData('data/ingredients.json')).then((data) => {
  engine = createEngine(data);
  known = data.items.length;
});
ready.catch(() => {});

let world = { places: {}, words: {}, zones: {} };
const worldReady = Promise.all([asData('data/places.json'), asData('data/flags.json')]).then(([places, flags]) => { world = places; setFlags(flags); });
worldReady.catch(() => {});
const guide = once(() => soon('data/snack-guide.json'));

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
/** The person's country: the one they picked, or where the phone's clock is set to. */
const here = () => store.settings().place || world.zones[zone] || 'cn';
const inChina = () => (world.zones[zone] ?? '') === 'cn' || here() === 'cn';

const snacks = createSnacks({ load: soon, store });
const likely = () => likelyAlphabets({ languages: navigator.languages, zone, last: store.settings().letters });
const reader = createReader({
  start: () => new Worker(new URL('./reader-worker.js', import.meta.url), { type: 'module' }),
  threads: window.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency ?? 2) - 1)) : 1,
});

// --- Moving between screens ----------------------------------------------------------------

const tea = createTea(document.querySelector('#tea'));
let turn = 0; // goes up whenever a check is started or cancelled, so late answers are ignored
let photos = []; // photos of the pack being checked
let pack = {}; // the barcode and name these photos belong to
let again = () => {};
let scanner;
let current;
let installPrompt;
let justChecked = ''; // the last barcode, so it is not read again while still in view
let lastChecked = ''; // for the chat
const stack = []; // builds each screen on top of the first one, so "back" can show it again
let leaving = 0; // when a step back was asked for that has not come yet
let entered; // the entrance. A barcode that is seen meanwhile waits for it
let moment; // a note that belongs to the page it stands on

function show(screen, first) {
  scanner?.stop();
  scanner = undefined;
  current?.leave?.();
  current = screen;
  moment?.remove();
  main.replaceChildren(screen.node);
  window.scrollTo(0, 0);
  tea.set({ level: first && !isCalm() ? 'page' : screen.level, tone: screen.tone });
  tea.float([]);
  themeColour.content = COLOURS[screen.tone] ?? AIR;
  for (const words of main.querySelectorAll('.huge, .word')) fit(words);
  screen.shown?.(first);
  screen.focus?.focus({ preventScroll: true });
}

/** Opens a screen on top of the others. The phone's back button leads back. */
function open(build) {
  stack.push(build);
  history.pushState({ depth: stack.length }, '');
  show(build());
}
/** Shows another screen in the place of this one, such as an answer after the check. */
function replace(build) {
  if (!stack.length) { open(build); return; }
  stack[stack.length - 1] = build;
  show(build());
}
/** Goes back once, however often it is tapped. A second step would lead out of the app. */
function goBack(steps) {
  if (Date.now() - leaving < 1000) return;
  leaving = Date.now();
  history.go(-steps);
}
const close = () => (stack.length ? goBack(1) : scan());
const home = () => (stack.length ? goBack(stack.length) : scan());

window.addEventListener('popstate', ({ state }) => {
  leaving = 0;
  turn += 1;
  stack.length = Math.min(stack.length, state?.depth ?? 0);
  if (stack.length) show(stack.at(-1)());
  else scan();
});

// Big words are measured again when their font has arrived, or the phone is turned.
const refit = () => { for (const words of document.querySelectorAll('.huge, .word')) fit(words); };
document.fonts?.ready.then(refit);
document.fonts?.addEventListener?.('loadingdone', refit);
window.addEventListener('resize', refit);

/** A note at the bottom. It goes after `ms`, or stays (0) when tapping it does something. */
function toast(text, act, { ms = act ? 0 : 3500, icon } = {}) {
  document.querySelector('.toast')?.remove();
  const node = h('div', { class: 'toast rise', role: 'status' }, button(text, () => { node.remove(); act?.(); }, { kind: 'main', icon }));
  document.body.append(node);
  if (ms) setTimeout(() => node.remove(), ms);
  return node;
}

/** Opens a page once what it needs is here. Meanwhile it says so. Whoever has gone elsewhere is left alone. */
async function openWith(need, build) {
  const from = current;
  const late = setTimeout(() => { if (current === from) moment = toast(t('wait'), undefined, { ms: 0 }); }, 250);
  const came = await need.then((value) => ({ value }), () => undefined);
  clearTimeout(late);
  if (current !== from) return;
  moment?.remove();
  if (came) open(() => build(came.value));
  else toast(t('err.offline'));
}

// --- Home --------------------------------------------------------------------------------------

function scan(first) {
  photos = [];
  pack = {};
  const screen = homeScreen({
    tea, place: here(), showInstall: !installed && storage.getItem('halal.install') !== 'hidden',
    onPhoto: () => takePhoto(), onGallery: () => takePhoto({ gallery: true }), onType: () => type(), onHistory: past, onTips: () => tips(here()), onAsk: () => talk(), onSettings: settings, onPlace: choosePlace, onCamera: () => scan(),
    onInstall: install, onHideInstall: () => storage.setItem('halal.install', 'hidden'),
  });
  show(screen, first);
  scanner = createScanner(screen.video, async (code) => {
    await entered;
    if (current !== screen) return;
    navigator.vibrate?.(40);
    justChecked = code;
    screen.found(code);
    setTimeout(() => { if (current === screen) run((ctx) => checkBarcode(code, ctx), { code }); }, isCalm() ? 0 : 420);
  }, justChecked, (state) => { if (scanner === mine) screen.scanning(state); }, (onSwitch) => { if (scanner === mine) screen.light(onSwitch); });
  const mine = scanner;
  look();
  return screen;
}

/** Looks through the camera, also after the app was away or the phone's own camera app had it. */
function look() {
  if (!scanner || scanner.on || document.hidden) return;
  if (main.querySelector('.no-camera')) { scan(); return; } // it may be allowed by now
  const [mine, screen] = [scanner, current];
  mine.start().catch(() => { if (scanner === mine) screen.cameraOff(); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) scanner?.stop(); else look(); });
window.addEventListener('focus', look);

// --- Photos -------------------------------------------------------------------------------------------

let adding = false;
const fromCamera = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });
const fromGallery = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-hidden': 'true', tabindex: '-1' });
document.body.append(fromCamera, fromGallery);

/** `of` is the barcode and name of the pack, when it was scanned before. */
function takePhoto({ gallery = false, more = false, of } = {}) {
  adding = more;
  if (of) pack = of;
  else if (!more) pack = {};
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
      run((ctx) => checkPhotos(photos, ctx), { photo: photo.preview }, pack);
    } catch (error) {
      trouble(error, () => takePhoto({ of: pack }));
    }
  });
  input.addEventListener('cancel', look);
}

// --- Checking ---------------------------------------------------------------------------------------------

const checking = new Set(); // the screens of one check stand in for each other
const step = (build) => { checking.add(build); if (checking.has(stack.at(-1))) replace(build); else open(build); };
const trouble = (error, retry) => step(() => problemScreen(error.kind ? error : { message: 'The app ran into a problem. Try again.' }, { onAgain: retry, onType: () => type(), onClose: close, onAction: act }));

/** `extra` is what a retry adds, such as the letters somebody chose. */
async function run(check, about, extra = {}) {
  turn += 1;
  const mine = turn;
  again = () => run(check, about, extra);
  let screen;
  step(() => { screen = workingScreen({ ...about, onCancel: close }); return screen; });
  try {
    if (!engine) screen.step('first');
    await ready;
    const result = await check({
      engine, snacks, settings: store.settings(), language: LANGUAGES[language()].name, ai: { readLabel, judges, judgeWith }, products: { lookup, picture: fetchPhoto },
      reader: { read: (photo, options) => reader.read(photo, { likely: likely(), ...options }) },
      onStep: (name, done, total) => { if (mine === turn) screen.step(name, done, total); }, ...extra,
    });
    if (mine !== turn) return;
    if (result.status !== 'done') {
      const of = { code: result.code ?? extra.code, name: result.name ?? extra.name };
      step(() => missingScreen(result, { onPhoto: () => takePhoto({ of: result.kind === 'barcode' ? of : extra }), onType: () => type('', of), onClose: close, onLetters: (alphabet) => { store.saveSettings({ letters: alphabet }); run(check, about, { ...extra, alphabet }); } }));
    } else answer(store.remember(result));
  } catch (error) {
    if (mine === turn) trouble(error, () => again());
  }
}

/** Shows an answer. The tea takes its colour. */
function answer(entry, { quietly = false, focusOn } = {}) {
  const of = { code: entry.code, name: entry.name };
  const change = (patch, on) => { const next = store.remember({ ...entry, ...patch }); if (patch.complete && entry.code) store.learn(entry.code, { complete: true }); answer(next, { quietly: true, focusOn: on }); };
  const build = () => answerScreen(entry, {
    settings: store.settings(), onClose: close, onAgain: home, onPhoto: () => takePhoto({ of: entry.kind === 'barcode' ? of : undefined }), onMore: () => takePhoto({ more: true }), onAction: act,
    onFix: (text) => type(text, of), onWhole: () => change({ complete: true }), onLogo: (key) => change({ [key]: !entry[key] }, key), onAsk: () => talk(), onShare: () => share(entry),
  });
  const result = judge(entry, store.settings());
  lastChecked = `${entry.name || 'unnamed product'}: ${result.verdict}. ${result.headline}`;
  step(build);
  if (focusOn) main.querySelectorAll('[aria-pressed]')[focusOn === 'halalLogo' ? 0 : 1]?.focus({ preventScroll: true });
  if (quietly) return;
  tea.splash(window.innerWidth / 2, 1.5);
  current.bao.land(1.4);
  navigator.vibrate?.({ halal: [30], doubtful: [30, 70, 30], haram: [160] }[result.verdict]);
}

async function share(entry) {
  const result = entry && judge(entry, store.settings());
  const text = result ? `${entry.name ? `${entry.name}: ` : ''}${t(result.verdict)}. ${headline(result, entry)}` : t('about.how', { n: known || 7500 });
  const what = { title: t('name'), text, url: `${location.origin}${location.pathname}` };
  try {
    if (navigator.share) await navigator.share(what);
    else { await navigator.clipboard.writeText(`${what.text} ${what.url}`); toast(t('copied')); }
  } catch { /* closed again */ }
}

// --- Other screens --------------------------------------------------------------------------------------------

const act = ({ screen }) => ({ ai: plugIn }[screen] ?? settings)();

/** "6 901668 929716" is a barcode, not an ingredient. */
const barcodeIn = (text) => (/^[\d\s-]+$/.test(text) && /^(?:\d{8}|\d{12,14})$/.test(text.replace(/\D/g, '')) ? text.replace(/\D/g, '') : '');

function type(text = '', of = {}) {
  const extra = of.code ? of : {};
  step(() => typeScreen({ text, onClose: close, onCheck: (typed) => { const code = barcodeIn(typed); run((ctx) => (code ? checkBarcode(code, ctx) : checkText(typed, ctx)), code ? { code } : {}, code ? {} : extra); } }));
}

const past = () => open(() => historyScreen(store.history(), { settings: store.settings(), onClose: close, onOpen: (entry) => answer(entry, { quietly: true }), onClear: clearPast }));
/** One tap must not lose a hundred checks, so for ten seconds it can be taken back, as long as the page is open. */
function clearPast() {
  const [all, page] = [store.history(), stack.at(-1)];
  store.clearHistory();
  replace(page);
  moment = toast(t('undo'), () => { store.restoreHistory(all); if (stack.at(-1) === page) replace(page); }, { ms: 10000, icon: 'again' });
}

function settings() {
  open(() => settingsScreen(store.settings(), {
    place: here(), installed, mail: mailLink({ language: language(), place: here() }), onPlace: choosePlace, onAi: plugIn, onInstall: install, onShare: () => share(), onClose: close,
    onStrict: (strict) => store.saveSettings({ strict }), onCalm: (calm) => { store.saveSettings({ calm }); beCalm(calm); tea.start(); }, onAbout: () => open(() => aboutScreen({ count: known || 7500, version: VERSION, mail: mailLink({ language: language(), place: here() }), onClose: close })),
  }));
}

const install = () => open(() => installScreen({ apple, canPrompt: Boolean(installPrompt), onClose: close, onInstall: async () => { await installPrompt.prompt(); installPrompt = undefined; close(); } }));
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; });

function choosePlace() {
  openWith(worldReady, () => placesScreen({ places: world.places, here: here(), onClose: close, onPick: (place, x, y) => goTo(place, x, y), onLanguage: (code) => goTo(here(), window.innerWidth / 2, window.innerHeight / 2, code) }));
}

/** Travels to a country: its city grows out of the tea, and the app speaks its language. */
async function goTo(place, x, y, code) {
  const next = code ?? (languageOf(place, world.places) || language());
  store.saveSettings({ place });
  const city = code && code !== languageOf(place, world.places) ? LANGUAGES[code].place : place;
  let late = false;
  const came = useLanguage(next, asText, () => !late).then(() => store.saveSettings({ language: next }));
  const changed = Promise.race([came, pause(8000).then(() => { late = true; })]);
  changed.then(() => { if (late) toast(t('err.offline')); }); // the old language stays
  await showCity({ place: city, x, y, changed, unknown: !code && !languageOf(place, world.places), under: home });
}

const tips = (place) => {
  openWith(worldReady, () => tipsScreen({ place, places: world.places, words: world.words, onClose: close, onPlace: choosePlace, onSnacks: snackGuide, onAsk: () => talk(t('chat.q4', { place: new Intl.DisplayNames([LANGUAGES[language()].tag ?? language()], { type: 'region' }).of(place.toUpperCase()) })), onCard: (text, lang) => { const card = bigCard(text, lang, () => card.node.remove()); document.body.append(card.node); card.focus.focus(); } }));
};
const snackGuide = () => openWith(guide(), (found) => snacksScreen({ guide: found, onClose: close, onAsk: () => talk(t('chat.q2')) }));

let chat;
function talk(question) {
  let first = question;
  openWith(Promise.all([ready, worldReady]), () => {
    chat ??= createChat({ engine, places: world.places, words: world.words, home: here, keys: () => store.settings().keys, product: () => lastChecked });
    const screen = chatScreen({ chat, place: here(), question: first, onClose: close, onPlug: plugIn, onOpen: ({ screen: name, place }) => ({ tips: () => tips(place), snacks: snackGuide, scan: home })[name]() });
    first = undefined;
    return screen;
  });
}

function plugIn() {
  let screen;
  open(() => {
    screen = aiScreen({
      keys: store.settings().keys, inChina: inChina(), onClose: close,
      onConnect: async () => { location.href = await startSignIn({ storage, here: location.href }); },
      onTry: async (pasted) => { const { provider, key } = await tryKey(pasted); store.saveSettings({ keys: { ...store.settings().keys, [provider]: key } }); return store.settings().keys; },
      onRemove: (id) => { const { [id]: gone, ...rest } = store.settings().keys; store.saveSettings({ keys: rest }); return rest; },
    });
    return screen;
  });
  return screen;
}

// --- Start --------------------------------------------------------------------------------------------------------

const start = async () => {
  const wanted = store.settings().language || pick(navigator.languages) || 'en';
  // Texts that are not on the phone and do not arrive must not keep the app closed. English is always there.
  let late = false;
  await Promise.race([useLanguage(wanted, asText, () => !late), pause(navigator.onLine === false ? 1500 : 6000).then(() => { late = true; })]);
  if (late) {
    await useLanguage('en', asText);
    useLanguage(wanted, asText).then(() => { if (!stack.length && current) scan(); }).catch(() => {});
  }
  history.replaceState({ depth: 0 }, '', `${location.pathname}`);
  entered = enter({ show: () => scan(true) });
  await entered;
};
const search = location.search;
const started = start();

started.then(async () => {
  // Back from signing in: the address holds a code that is traded for a key.
  if (!/[?&]code=/.test(search)) return;
  const screen = plugIn();
  try {
    const key = await finishSignIn(search, { storage });
    if (key) await screen.save(key);
    else toast(t('bad.other')); // came back in another browser, which does not know the secret
  } catch (error) { toast(error.kind === 'offline' ? t('err.aiOffline') : t('ai.wrong')); }
});
worldReady.then(() => started).then(() => { if (!stack.length && current?.level === 'home') current.flags?.(here()); }).catch(() => {});
namesReady().catch(() => {});
navigator.storage?.persist?.().catch(() => {});

// --- Keeping the app on the phone. That can wait until it runs, so both do not fight over a slow line. ---

/** Comes true when sw.js looks after this page. It keeps only what is asked for from then on. */
const lookedAfter = new Promise((resolve) => {
  const { serviceWorker } = navigator;
  if (!serviceWorker) return;
  const had = Boolean(serviceWorker.controller);
  if (had) resolve(false);
  serviceWorker.addEventListener('controllerchange', () => { if (had) toast(t('update'), () => location.reload()); else resolve(true); });
  ready.catch(() => {}).then(() => started).then(() => serviceWorker.register('sw.js')).catch(() => {});
});
// What this first visit has used already, such as the texts of the language, is asked for once more. Without
// it the app could not open again when its address is blocked.
lookedAfter.then(async (first) => {
  if (!first) return;
  await namesReady().catch(() => {});
  const used = new Set(performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => name.startsWith(new URL('./', location.href).href)));
  for (const file of used) await fetch(file).then((reply) => reply.arrayBuffer()).catch(() => {});
}).then(async () => {
  // What the first photo and the Chinese barcodes need is fetched while nobody is waiting for it.
  if (navigator.connection?.saveData) return;
  for (const file of ['data/snack-guide.json', ...snacks.files]) await fetch(file).then((reply) => reply.arrayBuffer()).catch(() => {});
  reader.fetch(likely());
}).catch(() => {});
