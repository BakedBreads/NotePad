// What the app remembers, on this phone only: settings (with the AI codes and
// the letters chosen last) and the last 100 checks.
const SETTINGS = 'halal.settings';
const HISTORY = 'halal.history';
const LIMIT = 100;
const DEFAULTS = { googleCode: '', routerCode: '', strict: false, letters: '' };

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

  const history = () => {
    const list = read(HISTORY, []);
    return Array.isArray(list) ? list : [];
  };

  return {
    settings: () => ({ ...DEFAULTS, ...read(SETTINGS, {}) }),
    saveSettings: (patch) => write(SETTINGS, { ...DEFAULTS, ...read(SETTINGS, {}), ...patch }),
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
  };
}
