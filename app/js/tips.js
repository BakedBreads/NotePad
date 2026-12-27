// What a tip says. Its own file, so the tests can read every tip in every language.
import { language, t } from './i18n.js';

/**
 * `[key, word]` as in app/data/places.json, `first` is the language of the country.
 * A word in brackets helps with a foreign language. In one's own it only repeats
 * itself, except where it is what to look for.
 */
export function tipText([key, word = ''], first) {
  const known = first === language() && !['sign', 'app'].includes(key);
  return t(`t.${key}`, { x: known ? '' : word }).replace(/\s*[(（]\s*[)）]/, '');
}
