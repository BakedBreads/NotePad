// What the app remembers, on this phone only: settings (with the AI keys and
// the letters chosen last), the last 100 checks, and the packs it has
// photographed, by barcode.
const SETTINGS = 'halal.settings';
const HISTORY = 'halal.history';
const PACKS = 'halal.packs';
const LIMIT = 100;
const MOST_PACKS = 400;
const DEFAULTS = { keys: {}, strict: false, letters: '', language: '', place: '', calm: false };

export function createStore(storage) {
  const read = (key, fallback) => {
    try {
      return JSON.parse(storage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const write = (key, value) => {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false; // storage is full or switched off; the check itself still works
    }
  };

  const settings = () => {
    // Older versions of the app kept two keys under other names.
    const { googleCode, routerCode, ...kept } = read(SETTINGS, {});
    const old = { ...(googleCode ? { google: googleCode } : {}), ...(routerCode ? { openrouter: routerCode } : {}) };
    return { ...DEFAULTS, ...kept, keys: { ...old, ...kept.keys } };
  };

  const history = () => {
    const list = read(HISTORY, []);
    return Array.isArray(list) ? list : [];
  };

  return {
    settings,
    saveSettings: (patch) => write(SETTINGS, { ...settings(), ...patch }),
    history,
    /** Adds a check, or updates it if it is already there. Returns it with its id. */
    remember(result) {
      const entry = { ...result, id: result.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, at: result.at ?? new Date().toISOString() };
      const list = history();
      const place = list.findIndex((item) => item.id === entry.id);
      if (place >= 0) list[place] = entry;
      else list.unshift(entry);
      write(HISTORY, list.slice(0, LIMIT));
      return entry;
    },
    forget: (id) => write(HISTORY, history().filter((item) => item.id !== id)),
    clearHistory: () => write(HISTORY, []),
    /** Puts back a history that was cleared, under what has been checked since. */
    restoreHistory: (list) => write(HISTORY, [...history(), ...list].slice(0, LIMIT)),
    /** What a photo of this pack said: { name, lang, text, complete, halal, typed }. */
    learned: (code) => read(PACKS, {})[code],
    learn(code, pack) {
      const { [code]: before, ...others } = read(PACKS, {});
      const kept = Object.entries(others).slice(-(MOST_PACKS - 1));
      return write(PACKS, { ...Object.fromEntries(kept.map(([key, value]) => [key, value])), [code]: { ...before, ...pack } });
    },
  };
}
