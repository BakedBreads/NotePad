// What a product is matters as much as what is in it. Beer lists only water,
// malt, hops and yeast. Cheese rarely names its rennet. American bacon lists
// only what it was cured with. So the kind of product and its name are judged
// too, next to the ingredients.
import { sourcesIn } from './sources.js';

const PORK = ['pork', 'porkish'];
const ANY_MEAT = [...PORK, 'settled', 'blood', 'beast', 'meat', 'mixed-meat', 'cut', 'rare-animal', 'animal-part', 'animal-fat', 'meat-flavour', 'casing'];
const ANY_DRINK = ['drink', 'drink-flavour', 'drink-trace', 'low-alcohol', 'alcohol', 'cider', 'wine-grape', 'brewing', 'two-meanings'];
const NO_CALF = /\b(?:microbial|vegetable|vegetarian|non[ -]animal) (?:rennet|enzymes?|coagulants?|coagulating enzymes?)\b/i;
const CURING_SALT = /nitrit|\be[ -]?2(?:49|50)\b|亚硝酸|亞硝酸|亜硝酸|아질산/i;
// The database files these under meat too.
const INSTEAD_OF_MEAT = /\b(?:soy\w*|soja\w*|tofu|nigari|seitan|gluten|lentils?|chickpeas?|beans?|pea protein|mycoprotein|jackfruit|mushrooms?|eggplant)\b/i;
const NOT_BEER = /root beer|birch beer|ginger (?:beer|ale)/i;
const NOT_A_DRINK = /\b(?:mix|mixers?|syrup|sauce|seasoning|glaze|marinade|jelly|jam|cand(?:y|ies)|chocolates?)\b/i;
const VINEGAR = /vinegar|vinaigre|aceto|vinagre|essig|azijn|ocet|eddike|vinäger|sirke/i;

/**
 * Returns the findings with what the product itself adds to them, marked `itself`.
 *   kinds     what the database or the photo says it is: drink, alcohol-free, cheese, pork, meat
 *   strength  percent of alcohol, or null when nobody says
 */
export function withIdentity({ name = '', lang = '', kinds = [], strength = null }, findings, engine) {
  const { groups } = engine;
  const finding = (english, group, why = groups[group].why) => ({ original: english, english, status: groups[group].status, why, by: 'list', group, animal: groups[group].animal, itself: true });
  const listed = (wanted) => findings.some((found) => wanted.includes(found.group));
  const says = (pattern) => findings.some((found) => pattern.test(`${found.original} ; ${found.english}`));
  const is = (kind) => kinds.includes(kind);
  const named = engine.judgeName(name, lang);
  const naming = (wanted) => named.find((hit) => wanted.includes(hit.group));
  const quote = ({ phrase, name: meaning, inEnglish }) => `The name says \u201c${phrase}\u201d${inEnglish || meaning.toLowerCase() === phrase ? '' : ` (${meaning.toLowerCase()})`}`;

  const percent = Math.round(strength * 10) / 10;
  if (is('drink')) {
    // Cocktail mixers and wine sauces stand on the same shelf, and most hold no alcohol.
    if (NOT_A_DRINK.test(name) && !(strength > 0.5) && findings.length) return [finding('Kind of product', 'mentioned', 'The food database files this under alcoholic drinks. Look for an alcohol percentage on the pack.'), ...findings];
    return [finding('Alcoholic drink', 'drink', `This is an alcoholic drink${percent ? ` (${percent}%)` : ''}.`), ...findings];
  }
  const pork = naming(PORK);
  if (!findings.length) return pork && is('pork') ? [finding(pork.name, 'pork')] : [];

  const mild = naming(['low-alcohol']);
  if ((is('alcohol-free') && !NOT_BEER.test(name)) || mild) {
    // The first ingredient of an alcohol-free beer is often "beer".
    const { status, why } = groups['low-alcohol'];
    return [finding(mild?.name ?? 'Alcohol-free beer or wine', 'low-alcohol'), ...findings.map((found) => (found.group === 'drink' ? { ...found, status, why, group: 'low-alcohol' } : found))];
  }
  const extra = [];
  const drink = naming(['drink', 'cider']);
  if (drink?.group === 'drink' && listed(['brewing'])) extra.push(finding(drink.name, 'drink', `${quote(drink)}, and it is made with hops, like beer.`));
  // Vinegar holds a trace of alcohol, and its strength is sometimes filled in as alcohol.
  if (!listed(ANY_DRINK) && !VINEGAR.test(name) && !listed(['vinegar', 'wine-vinegar'])) {
    if (strength > 0.5) extra.push(finding(`Alcohol, ${percent}%`, 'alcohol'));
    else if (drink) extra.push(finding(drink.name, 'mentioned', `${quote(drink)}. If this is an alcoholic drink, it is haram.`));
  }
  if (!listed(ANY_MEAT)) {
    const cured = says(CURING_SALT);
    const meatless = listed(['fish', 'shellfish']) || sourcesIn(name).has('fish') || says(INSTEAD_OF_MEAT);
    if (pork && (cured || is('pork')) && !meatless) extra.push(finding(pork.name, 'porkish', `${quote(pork)}, and the ingredient list names no other meat.`));
    else if (pork) extra.push({ ...finding(pork.name, 'mentioned', `${quote(pork)}, but the ingredient list names no pork.`), animal: true });
    else if ((is('pork') || is('meat')) && !meatless) extra.push(finding('Meat product', 'mixed-meat', 'The food database files this under meat, but the ingredient list does not name any.'));
    else if (cured && !meatless) extra.push(finding('Cured meat', 'mixed-meat', 'The list has a salt that is used to cure meat, but it does not say which meat.'));
  }
  // "Cheese puffs" are mostly corn. A real cheese starts with milk.
  const isCheese = is('cheese') ? listed(['milk']) : naming(['cheese']) && findings[0].group === 'milk';
  if (isCheese && !listed(['cheese', 'rennet', 'enzyme']) && !says(NO_CALF)) extra.push(finding('Cheese', 'cheese'));
  return [...extra, ...findings];
}
