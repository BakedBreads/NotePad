// What counts as haram, doubtful, a small doubt (note) or fine, and why.
// tools/build-data.mjs applies these rules to the food dictionary and to
// Singapore's official additive list. Extra label words live in
// tools/extra-names.txt. Change something, then run `npm run data` and `npm test`.
//
// The line between "doubtful" and "note":
//   doubtful = pork, other animals that need halal slaughter, or alcohol is a
//              common source of this ingredient
//   note     = it nearly always comes from plants, minerals, microbes or a
//              factory, and the doubt is about a rare source or a tiny trace

/**
 * fix:    words on the label that settle the doubt ("fish gelatine")
 * animal: a confirmed vegan logo settles the doubt
 * opened: when the label lists at least this many things inside it, judge those instead
 */
const g = (status, why, { fix = [], animal = false, opened = 0 } = {}) => ({ status, why, fix, animal, opened });

export const GROUPS = {
  // haram
  pork: g('haram', 'Comes from pigs.', { animal: true }),
  porkish: g('haram', 'Normally made from pork.', { fix: ['halal', 'vegan', 'vegetarian'], animal: true }),
  drink: g('haram', 'An alcoholic drink.'),
  blood: g('haram', 'Blood is haram.', { animal: true }),
  beast: g('haram', 'This animal is not allowed.', { animal: true }),

  // doubtful
  meat: g('doubtful', 'Meat is only halal if the animal was slaughtered the halal way. Look for a halal logo.', { fix: ['halal', 'vegan'], animal: true }),
  cut: g('doubtful', 'A cut of meat. The label does not say from which animal.', { fix: ['fish', 'halal', 'vegan', 'vegetarian'], animal: true }),
  'two-meanings': g('doubtful', 'This word has two meanings, and one of them is haram.'),
  'mixed-meat': g('doubtful', 'Often made with pork. The label does not say which meat.', { fix: ['halal', 'vegan', 'vegetarian'], animal: true, opened: 2 }),
  'rare-animal': g('doubtful', 'Scholars differ on this animal, and most do not allow it.', { animal: true }),
  insect: g('doubtful', 'Most scholars do not allow eating insects, except locusts.', { animal: true }),
  'animal-part': g('doubtful', 'Comes from an animal. The label does not say how it was slaughtered.', { fix: ['fish', 'halal', 'vegan'], animal: true }),
  'animal-fat': g('doubtful', 'Animal fat can come from pigs, or from animals not slaughtered the halal way.', { fix: ['halal', 'vegan'], animal: true }),
  'any-fat': g('doubtful', 'This fat can come from plants or animals. The label does not say which.', { fix: ['plant', 'halal', 'vegan', 'vegetarian'], animal: true, opened: 2 }),
  casing: g('doubtful', 'Sausage casing is often made from pig or other animal gut.', { fix: ['halal', 'vegan', 'vegetarian'], animal: true }),
  gelatine: g('doubtful', 'Made from the skin and bones of pigs or cattle, unless the label says fish.', { fix: ['fish', 'plant', 'halal', 'vegan'], animal: true }),
  'fat-based': g('doubtful', 'Made from fat that can come from plants or from animals, including pigs.', { fix: ['plant', 'synthetic', 'halal', 'vegan', 'vegetarian'], animal: true }),
  'gum-base': g('doubtful', 'A mix for chewing gum that can hold softeners made from animal fat.', { fix: ['plant', 'halal', 'vegan', 'vegetarian'], animal: true }),
  emulsifier: g('doubtful', 'Emulsifiers can be made from animal fat. The label does not say which one this is.', { fix: ['plant', 'synthetic', 'halal', 'vegan', 'vegetarian'], animal: true, opened: 1 }),
  'gelling-agent': g('doubtful', 'This can be gelatine from pigs or cattle. The label does not say which one it is.', { fix: ['plant', 'halal', 'vegan', 'vegetarian'], animal: true, opened: 1 }),
  glycerine: g('doubtful', 'Can be made from plant oil, from animal fat or in a factory.', { fix: ['plant', 'synthetic', 'halal', 'vegan', 'vegetarian'], animal: true }),
  nucleotide: g('doubtful', 'A flavour booster that can be made from meat, fish or yeast.', { fix: ['plant', 'microbe', 'fish', 'halal', 'vegan', 'vegetarian'], animal: true }),
  cysteine: g('doubtful', 'Can be made from feathers or animal hair. Some is made by fermentation.', { fix: ['plant', 'microbe', 'synthetic', 'halal', 'vegan', 'vegetarian'], animal: true }),
  bone: g('doubtful', 'Made from animal bones.', { fix: ['fish', 'halal'], animal: true }),
  'insect-red': g('doubtful', 'A red colour made from insects. Most scholars say it is haram, some allow it.', { animal: true }),
  shellac: g('doubtful', 'A shiny coating made by insects. Scholars differ on whether it is allowed.', { animal: true }),
  'gelatine-food': g('doubtful', 'Usually made with gelatine, which can come from pigs or cattle.', { fix: ['fish', 'halal', 'vegan', 'vegetarian'], animal: true, opened: 2 }),
  cheese: g('doubtful', 'Cheese can be made with rennet from calves that were not slaughtered the halal way.', { fix: ['microbe', 'halal', 'vegan', 'vegetarian'], animal: true }),
  whey: g('doubtful', 'Whey is left over from cheese, which can be made with animal rennet.', { fix: ['microbe', 'halal', 'vegan', 'vegetarian'], animal: true }),
  rennet: g('doubtful', 'Rennet comes from a calf stomach unless the label says microbial or vegetarian.', { fix: ['microbe', 'plant', 'halal', 'vegan', 'vegetarian'], animal: true }),
  enzyme: g('doubtful', 'Enzymes can come from animals, including pigs, or from microbes.', { fix: ['microbe', 'plant', 'halal', 'vegan', 'vegetarian'], animal: true }),
  mix: g('doubtful', 'A ready-made mix. The label does not say what is in it.', { fix: ['halal', 'vegan'], animal: true, opened: 2 }),
  stock: g('doubtful', 'Stock is often made from meat. The label does not say which.', { fix: ['plant', 'fish', 'halal', 'vegan', 'vegetarian'], animal: true, opened: 2 }),
  protein: g('doubtful', 'This protein can come from animals or plants. The label does not say which.', { fix: ['plant', 'microbe', 'fish', 'halal', 'vegan', 'vegetarian'], animal: true }),
  'meat-flavour': g('doubtful', 'Named after a meat. It can be made from meat or be artificial.', { fix: ['halal', 'vegan', 'vegetarian'], animal: true }),
  alcohol: g('doubtful', 'Alcohol used as an ingredient. Many authorities do not allow it, some accept tiny amounts.'),
  vanilla: g('doubtful', 'Vanilla extract is made with alcohol. Scholars differ on the tiny amount left in food.'),
  'drink-flavour': g('doubtful', 'Tastes like an alcoholic drink. It can contain some, or be artificial.'),
  'drink-trace': g('doubtful', 'Often made with wine or another alcoholic drink.', { opened: 2 }),
  'wine-grape': g('doubtful', 'The name of a wine grape, so this may be wine.'),
  cider: g('doubtful', 'Cider is alcoholic in many countries and plain apple juice in others.'),
  'low-alcohol': g('doubtful', 'Made from an alcoholic drink, or fermented so that some alcohol stays in it.'),
  brewing: g('doubtful', 'Beer is brewed with this. Check that the product is not an alcoholic drink.'),

  // small doubts
  listed: g('note', "Usually fine. Singapore's official list marks it doubtful because of how it can be made."),
  lecithin: g('note', 'Almost always from soy, sunflower or egg.', { fix: ['plant', 'egg', 'halal', 'vegan', 'vegetarian'], animal: true }),
  carotene: g('note', 'A plant or factory colour. It is sometimes mixed with a little gelatine.', { fix: ['vegan'], animal: true }),
  'wine-acid': g('note', 'Often made from what is left after winemaking. It is not alcohol.'),
  flavouring: g('note', 'Usually fine. Flavourings can hold a trace of alcohol or come from animals.', { fix: ['halal'] }),
  'soy-sauce': g('note', 'Brewing leaves a little natural alcohol, which most authorities allow.', { fix: ['halal'] }),
  'yeast-left': g('note', 'Usually fine. Some yeast is left over from beer making.', { fix: ['halal'] }),
  'wine-vinegar': g('note', 'The wine has turned into vinegar, which most scholars allow.'),
  shellfish: g('note', 'Allowed by most schools. The Hanafi school does not allow most shellfish.'),
  casein: g('note', 'Made from milk, sometimes with animal rennet.', { fix: ['halal', 'microbe'], animal: true }),
  bee: g('note', 'Made by bees. Most scholars allow it.', { animal: true }),
  wool: g('note', 'Comes from sheep wool, which most scholars allow.', { animal: true }),
  vitamin: g('note', 'Usually fine. Some vitamins are mixed with a little gelatine.', { fix: ['halal', 'vegan', 'plant'], animal: true }),
  oil: g('note', 'Cooking oil is almost always from plants.', { fix: ['plant', 'vegan', 'vegetarian'], animal: true }),
  'rarely-animal': g('note', 'Usually made without animals, but it can also be made from them.', { fix: ['halal', 'vegan', 'plant', 'synthetic', 'microbe'], animal: true }),
  colour: g('note', 'The label does not say which colour this is. A few are made from insects.', { fix: ['plant', 'halal', 'vegan'], animal: true, opened: 1 }),
  helper: g('note', 'The label only gives the type of additive, not its name.', { fix: ['plant', 'halal', 'vegan'], animal: true, opened: 1 }),
  shared: g('note', 'Made in a place that also handles this.'),
  mentioned: g('doubtful', 'The pack mentions this outside the ingredient list.'),

  // fine
  plant: g('ok', 'From plants.'),
  mineral: g('ok', 'Not from an animal.'),
  fish: g('ok', 'Fish is halal.'),
  egg: g('ok', 'Egg is halal.'),
  milk: g('ok', 'Milk is halal.'),
  'no-meat': g('ok', 'Normally made without meat, pork or alcohol.', { opened: 2 }),
  honey: g('ok', 'Honey is halal.'),
  vinegar: g('ok', 'The alcohol has turned into vinegar, which is halal.'),
  microbe: g('ok', 'Made by microbes, not from animals.'),
  made: g('ok', "Not marked doubtful on Singapore's official list."),
  additive: g('ok', 'An additive that does not come from animals.'),
  settled: g('ok', 'The label names a halal source.'),
  'free-from': g('ok', 'The label says there is none in it.'),
};

/** A family covers an ingredient and everything below it. The nearest one wins; with two parents, the worst. */
export const FAMILIES = {
  // pigs, alcohol, blood
  'en:wild-boar': 'pork', 'en:wild-boar-meat': 'pork', 'en:pork-protein': 'pork', 'de:hydrolysiertes-schweineprotein': 'pork', 'en:pork-collagen-protein': 'pork',
  'en:pork': 'pork', 'en:pork-meat': 'pork', 'en:pork-fat': 'pork', 'en:pork-fond': 'pork', 'en:pork-sausage': 'pork',
  'en:bacon': 'porkish', 'en:bacon-grease': 'pork', 'en:ham': 'porkish', 'en:lardon': 'porkish', 'en:chorizo': 'porkish',
  'es:chistorra': 'porkish', 'en:botifarra': 'porkish', 'en:pepperoni': 'porkish', 'en:mortadella': 'porkish',
  'en:coppa': 'porkish', 'en:guanciale': 'porkish', 'en:ham-sausages': 'porkish', 'en:dewlap': 'porkish',
  'fr:rosettte-de-lyon': 'porkish', 'fr:saucisson-de-porc': 'pork', 'fr:saucisses-de-toulouse': 'porkish',
  'fr:chipolatas-aux-herbes': 'porkish', 'en:chipolata-slim-sausage': 'porkish', 'en:montbeliard-sausage': 'porkish',
  'en:morteaux-sausage': 'porkish', 'fr:barde': 'porkish',
  'en:alcohol': 'drink', 'en:mirin': 'drink', 'en:varietal': 'wine-grape',
  'en:blood': 'blood', 'en:chicken-blood': 'blood', 'en:blood-proteins': 'blood', 'en:haemoglobin': 'blood', 'fr:plasma-de-boeuf-deshydrate': 'blood', 'fr:plasma-deshydrate': 'blood', 'fr:os-et-viande-de-porc': 'pork',
  'en:black-pudding': 'blood', 'en:black-botifarra': 'blood', 'en:pigs-blood': 'pork',

  // meat and animal parts
  'en:animal': 'animal-part', 'en:meat': 'meat', 'en:poultry': 'meat', 'en:beef': 'meat', 'en:sheep': 'meat', 'en:goat': 'meat',
  'en:game-animal': 'meat', 'en:sausage': 'mixed-meat', 'en:cured-sausage': 'mixed-meat', 'en:smoked-sausage': 'mixed-meat',
  'en:garlic-sausage': 'mixed-meat', 'en:salami': 'mixed-meat', 'en:meatball': 'mixed-meat', 'en:prepared-meat': 'mixed-meat',
  'en:meat-preparation': 'mixed-meat', 'en:mechanically-separated-meat': 'mixed-meat', 'fr:saucisse-de-strasbourg': 'mixed-meat',
  'en:sausage-meat': 'mixed-meat', 'fi:ruokamakkara': 'mixed-meat', 'fr:viande-hachee': 'mixed-meat',
  'en:merguez': 'meat', 'en:mechanically-separated-meat-of-beef': 'meat', 'en:mechanically-separated-meat-of-chicken': 'meat',
  'en:mechanically-separated-meat-of-turkey': 'meat', 'en:mechanically-separated-duck-meat': 'meat', 'en:mechanically-separated-poultry-meat': 'meat',
  'en:meat-and-animal-derivatives': 'mixed-meat', 'en:animal-derivatives': 'mixed-meat', 'en:offal': 'mixed-meat', 'en:liver': 'meat',
  'en:horse': 'rare-animal', 'en:horse-meat': 'rare-animal', 'en:donkey': 'beast', 'en:donkey-meat': 'beast', 'en:bear': 'beast',
  'en:bear-meat': 'beast', 'en:squirrel': 'rare-animal', 'en:muskrat': 'rare-animal', 'en:beaver': 'rare-animal',
  'en:green-turtle': 'rare-animal', 'en:frog-legs': 'rare-animal', 'en:snail': 'rare-animal',
  'en:fish-and-fish-derivatives': 'fish', 'en:fish-derivatives': 'fish', 'en:jellyfish': 'shellfish',

  'en:rabbit': 'meat', 'en:camel': 'meat', 'en:kangaroo': 'meat', 'en:caribou': 'meat', 'en:bull': 'meat', 'en:cow': 'meat', 'en:breast': 'meat', 'en:smoked-breast': 'meat',
  'en:patty': 'mixed-meat', 'fr:viande-cuisinee': 'mixed-meat', 'fr:preparation-de-viande-de-boeuf-cuite': 'meat', 'en:raw-minced-beef-steak-with-10-fat': 'meat', 'en:raw-minced-beef-steak-with-15-fat': 'meat',
  'en:chicken-flavour-taste': 'meat-flavour', 'en:bone': 'bone',

  // fats
  'en:animal-fat': 'animal-fat', 'en:poultry-fat': 'animal-fat', 'en:fat': 'any-fat', 'en:shortening': 'any-fat',
  'en:hydrogenated-fat': 'any-fat', 'en:oil-and-fat': 'any-fat', 'en:oil': 'oil', 'en:milkfat': 'milk', 'en:margarine': 'any-fat',
  'en:vegetable-oil-and-fat': 'plant', 'en:refined-vegetable-oil': 'plant', 'en:fish-oil': 'fish', 'en:lard-and-vegetable-oil-shortening': 'pork',

  // gelatine, enzymes, proteins, stock
  'en:e428': 'gelatine', 'en:beef-gelatin': 'gelatine', 'en:pork-gelatin': 'pork', 'en:fish-gelatine': 'fish', 'en:collagen': 'gelatine',
  'en:aspic': 'gelatine-food', 'en:marshmallow': 'gelatine-food', 'en:marshmallow-paste': 'gelatine-food', 'en:panna-cotta': 'gelatine-food', 'en:refrigerated-panna-cotta': 'gelatine-food', 'en:capsule-shell': 'gelatine-food',
  'en:casing': 'casing', 'en:sausage-skin': 'casing', 'en:natural-sheep-casing': 'casing', 'en:sheeps-casing': 'casing',
  'en:pork-collagen': 'pork', 'en:natural-casing': 'casing', 'en:beef-casing': 'casing', 'fr:boyau-collagenique': 'casing',
  'en:enzyme': 'enzyme', 'en:cellulase': 'microbe', 'en:xylanase': 'microbe', 'en:lactase': 'microbe',
  'en:coagulating-enzyme': 'rennet', 'en:rennet': 'rennet', 'en:microbial-coagulating-enzyme': 'microbe',
  'en:protein': 'protein', 'en:animal-protein': 'animal-part', 'en:hydrolysed-protein': 'protein', 'en:plant-protein': 'plant',
  'en:yeast-protein': 'microbe', 'en:milk-proteins': 'casein', 'en:casein': 'casein', 'en:caseinate': 'casein', 'en:whey-protein': 'whey',
  'en:egg-protein': 'egg', 'en:fish-protein': 'fish',
  'en:broth': 'stock', 'en:fond': 'stock', 'en:vegetable-broth': 'plant', 'en:fish-stock': 'fish', 'en:dashi': 'fish', 'en:white-dashi': 'fish',
  'fr:bouillon-de-homard': 'shellfish', 'it:brodo-di-vongole': 'shellfish', 'en:shellfish-fond': 'shellfish',

  // milk and eggs
  'en:dairy': 'milk', 'en:cheese': 'cheese', 'en:cheese-rind': 'cheese', 'en:cheese-sauce': 'cheese', 'en:pesto': 'cheese', 'en:basil-pesto': 'cheese', 'en:whey': 'whey', 'en:lactose': 'casein', 'en:egg': 'egg', 'en:lumpfish-egg': 'fish', 'en:tuna-egg': 'fish',

  // sea, bees
  'en:fish-sauce': 'fish', 'en:nuoc-mam': 'fish', 'fr:oeufs-de-lompe': 'fish', 'fr:oeufs-de-lompe-noirs': 'fish', 'fr:oeufs-de-lompe-rouges': 'fish',
  'en:fish': 'fish', 'en:shellfish': 'shellfish', 'en:oyster-sauce': 'shellfish', 'en:honey': 'honey', 'en:royal-jelly': 'bee', 'en:propolis': 'bee',

  // brewing and baking
  'en:hops': 'brewing',
  'en:vinegar': 'vinegar', 'en:wine-vinegar': 'wine-vinegar', 'en:red-wine-vinegar': 'wine-vinegar', 'en:sherry-vinegar': 'wine-vinegar',
  'en:balsamic-vinegar': 'wine-vinegar', 'en:soy-sauce': 'soy-sauce', 'en:miso': 'soy-sauce',
  'en:teriyaki-sauce': 'drink-trace', 'en:yeast': 'microbe', 'en:brewer-s-yeast': 'yeast-left', 'en:yeast-extract': 'yeast-left', 'en:hops-yeast': 'yeast-left',
  'en:ferment': 'microbe', 'en:koji': 'microbe',

  // flavourings, amino acids, vitamins
  'en:flavouring': 'flavouring', 'en:meat-flavour': 'meat-flavour', 'en:beef-flavouring': 'meat-flavour', 'en:chicken-flavouring': 'meat-flavour',
  'en:natural-chicken-flavouring': 'meat-flavour', 'en:nature-identical-chicken-flavour': 'meat-flavour', 'en:bacon-flavouring': 'meat-flavour', 'en:natural-poultry-flavouring': 'meat-flavour',
  'en:natural-pork-flavouring': 'meat-flavour', 'en:rum-flavouring': 'drink-flavour', 'en:natural-rum-flavouring': 'drink-flavour',
  'en:brandy-flavouring': 'drink-flavour', 'en:rum-flavouring-preparation': 'drink-flavour', 'en:vanilla-extract': 'vanilla',
  'en:nucleotides': 'rarely-animal', 'en:inosine-monophosphate': 'nucleotide',
  'en:cystine-4': 'cysteine', 'en:n-acetyl-l-cysteine': 'cysteine', 'en:taurine': 'rarely-animal',
  'en:carnitine': 'rarely-animal', 'en:creatine': 'rarely-animal', 'en:amino-acids': 'rarely-animal', 'en:vitamins': 'mineral', 'en:vitamin-a': 'vitamin', 'en:vitamin-d': 'vitamin',

  // everyday foods, when the label does not list what is inside them
  'en:pasta': 'no-meat', 'en:noodle': 'no-meat', 'en:jam': 'no-meat', 'en:marmalade': 'no-meat', 'en:ketchup': 'no-meat', 'en:low-sodium-catsup': 'no-meat', 'en:mayonnaise': 'no-meat', 'en:reduced-fat-mayonnaise': 'no-meat', 'en:salad-mayonnaise': 'no-meat', 'en:breadcrumbs': 'no-meat', 'en:wheat-breadcrumbs': 'no-meat', 'en:wholemeal-breadcrumbs': 'no-meat', 'en:panko': 'no-meat', 'en:crouton': 'no-meat', 'en:biscuit': 'no-meat', 'en:wafer': 'no-meat', 'en:neapolitan-wafer': 'no-meat', 'en:waffle': 'no-meat', 'en:corn-flakes': 'no-meat', 'en:muesli': 'no-meat', 'en:marzipan': 'no-meat', 'en:persipan': 'no-meat', 'en:tomato-sauce': 'no-meat', 'en:hot-sauce': 'no-meat', 'en:vinaigrette': 'no-meat', 'en:hummus': 'no-meat', 'en:falafel': 'no-meat', 'en:tempeh': 'no-meat', 'en:mango-chutney': 'no-meat', 'en:cereal-crispies': 'no-meat', 'en:rice-crispies': 'no-meat', 'en:cola': 'no-meat', 'en:soft-drink': 'no-meat', 'en:lemonade': 'no-meat', 'en:ginger-ale': 'no-meat', 'en:tonic-water': 'no-meat', 'en:iced-tea': 'no-meat', 'en:iced-coffee': 'no-meat', 'en:speculoos': 'no-meat', 'en:shortbread': 'no-meat', 'en:sponge-cake': 'no-meat', 'en:spaghetti': 'no-meat', 'en:macaroni': 'no-meat', 'en:linguine': 'no-meat', 'en:tagliatelle': 'no-meat', 'en:vermicelli': 'no-meat', 'en:lasagne': 'no-meat', 'en:penne': 'no-meat', 'en:risoni': 'no-meat', 'en:udon': 'no-meat', 'en:soba': 'no-meat', 'en:rice-noodles': 'no-meat', 'en:glass-noodle': 'no-meat', 'en:dry-rice-noodles': 'no-meat', 'en:wheat-noodles': 'no-meat', 'en:alkaline-noodles': 'no-meat', 'en:sweet-potato-noodle': 'no-meat', 'en:chow-mein-chinese-noodles': 'no-meat', 'en:guacamole': 'no-meat', 'en:harissa': 'no-meat', 'en:sambal': 'no-meat', 'en:salsa': 'no-meat', 'en:nougat': 'no-meat', 'en:gomasio': 'no-meat',
  'en:soy-milk': 'plant', 'en:oat-milk': 'plant', 'en:rice-milk': 'plant', 'en:almond-milk': 'plant', 'en:milk-substitute': 'plant', 'en:soy-protein-product': 'plant', 'en:soy-preparation': 'plant', 'en:oat-base': 'plant', 'en:rice-base': 'plant', 'en:fructooligosaccharide': 'plant', 'en:oligosaccharides': 'plant', 'en:isomalto-oligosaccharide': 'plant', 'en:isomaltose': 'plant', 'en:mannan-oligosaccharides': 'plant', 'en:xylose': 'plant', 'en:puree': 'plant', 'en:concentrate': 'plant', 'en:pollen': 'plant', 'en:omega-9': 'plant', 'en:phytosterol-esters': 'plant', 'en:lime-oil': 'plant', 'en:thyme-oil': 'plant', 'en:aniseed-oil': 'plant', 'en:eucalyptus-oil': 'plant', 'en:orange-essential-oil': 'plant', 'en:essential-oil': 'plant', 'en:fruit-juice-concentrate': 'plant', 'en:fruit-juice-from-concentrate': 'plant', 'en:blackcurrant-juice-from-concentrate': 'plant', 'en:tomato-preparation': 'plant', 'en:fried-onion': 'plant', 'en:french-fries': 'plant', 'en:fruit-filling': 'plant',
  'en:choline': 'mineral', 'en:choline-chloride': 'mineral', 'en:choline-bitartrate': 'mineral', 'en:curing-salt': 'mineral', 'en:nitrite-curing-salt': 'mineral', 'en:inorganic-salts': 'mineral', 'en:salt-substitute': 'mineral', 'en:carbonic-acid': 'mineral', 'en:sulfite': 'mineral', 'en:brine': 'mineral', 'en:glucuronolactone': 'mineral', 'de:jodiertes-nitritpökelsalz': 'mineral',
  'en:galacto-oligosaccharides': 'milk', 'en:menthol': 'additive', 'en:mortierella-alpina-oil': 'microbe',

  // plants and minerals
  'en:vegetable': 'plant', 'en:fruit': 'plant', 'en:cereal': 'plant', 'en:plant': 'plant', 'en:herb': 'plant', 'en:nut': 'plant', 'en:rice': 'plant',
  'en:seed': 'plant', 'en:mushroom': 'plant', 'en:algae': 'plant', 'en:starch': 'plant', 'en:soya': 'plant', 'en:coffee': 'plant', 'en:tea': 'plant',
  'en:cocoa': 'plant', 'en:spice': 'plant', 'en:flour': 'plant', 'en:juice': 'plant', 'en:fiber': 'plant', 'en:malt': 'plant', 'en:legume': 'plant',
  'en:added-sugar': 'plant', 'en:sugar': 'plant', 'en:mustard': 'plant', 'en:flax': 'plant', 'en:vegetable-extract': 'plant',
  'en:minerals': 'mineral', 'en:salt': 'mineral', 'en:water': 'mineral',
};

/** One ingredient only, not its children. `null` leaves it out, so the two AIs judge it. */
export const OVERRIDES = {
  'en:chick-egg-white-or-protein': 'egg', 'en:vitis-vinifera': 'plant',
  'en:alcohol': 'alcohol', 'fr:alcool-de-sucre-de-canne': 'alcohol', 'en:rectified-spirit': 'alcohol',
  'en:cider': 'cider', 'en:malt-beer': 'low-alcohol', 'en:red-wine-extract': 'low-alcohol', 'en:white-wine-extract': 'low-alcohol',
  'fr:extrait-de-vin-blanc-distille': 'low-alcohol',
  'fr:gelatine-non-porcine': 'gelatine', 'en:kosher-gelatin': 'gelatine', 'fr:viande-bovine-halal': 'settled',
  'en:chocolate-liqueur': null, // "chocolate liquor" is cocoa mass, the liqueur is alcohol
  'en:raspberry-liqueur': 'drink', 'fr:arome-naturel-de-vin-blanc': 'drink-flavour',
  'en:vanillin': 'additive', 'en:ethylvanillin': 'additive',
  'en:quenelle': null, 'en:sweetener': 'helper',
  'en:unprepared-canadian-bacon': 'porkish',
};

/** Additives where the plain rule (official star + may be animal = doubtful) needs a human decision. */
export const E_OVERRIDES = {
  120: 'insect-red', // not starred by Singapore, but most scholars outside it say haram
  441: 'gelatine', 428: 'gelatine',
  // the food dictionary calls these vegetarian, but they are built from fatty acids, meat or wool
  429: 'protein', 446: 'fat-based', 485: 'fat-based', 486: 'fat-based', 488: 'fat-based', 496: 'fat-based', 571: 'fat-based', 573: 'fat-based', 911: 'fat-based',
  344: 'lecithin', 383: 'rarely-animal', 445: 'rarely-animal', 487: 'rarely-animal', 1517: 'rarely-animal', 909: 'animal-part', 913: 'wool',
  // newer additives the dictionary has no answer for
  246: 'microbe', 586: 'additive', 969: 'additive', 1206: 'additive', 1207: 'additive', 1208: 'additive', 1209: 'additive', 1210: 'additive',
  1510: 'alcohol',
  322: 'lecithin', '322i': 'lecithin', '322ii': 'lecithin', // the food trade uses soy, sunflower, rapeseed and egg
  '160a': 'carotene', '160ai': 'carotene', '160aii': 'carotene', 160: 'carotene',
  334: 'wine-acid', 335: 'wine-acid', 336: 'wine-acid', 337: 'wine-acid', 353: 'wine-acid', 354: 'wine-acid',
  422: 'glycerine',
  542: 'bone',
  626: 'nucleotide', 627: 'nucleotide', 628: 'nucleotide', 629: 'nucleotide', 630: 'nucleotide', 631: 'nucleotide',
  632: 'nucleotide', 633: 'nucleotide', 634: 'nucleotide', 635: 'nucleotide',
  640: 'rarely-animal', 641: 'rarely-animal', 642: 'rarely-animal', 375: 'vitamin', 101: 'listed',
  901: 'bee', 904: 'shellac',
  910: 'fat-based', 920: 'cysteine', 921: 'cysteine',
  1000: 'animal-part', 1104: 'enzyme', 1101: 'enzyme', 1100: 'rarely-animal', 1102: 'microbe', 1103: 'microbe',
  1105: 'egg', // lysozyme from egg white
  312: 'rarely-animal', 442: 'rarely-animal', // the food dictionary says "maybe", Singapore does not
  '170i': 'listed', 963: 'casein', 966: 'casein',
};

/** The dictionary uses this code for a withdrawn fat, everyone else for gelatine. */
export const SAME_AS = { 441: '428' };

/** Wrong or misleading synonyms in the food dictionary. */
export const DROP_NAMES = [
  // everyday words that the dictionary only knows as an animal, a cut of pork or a wine
  ['en', 'bear'], ['en', 'donkey'], ['fr', 'ours'], ['fr', 'âne'], ['fr', 'carré'], ['sv', 'karré'], ['es', 'magro'], ['es', 'morro'], ['es', 'cea'], ['es', 'mechar'], ['es', 'papada'], ['da', 'slag'], ['*', 'rosé'], ['pt', 'lombo'], ['sq', 'vera'], ['li', 'wien'], ['ht', 'diven'], ['ja', '麩'], ['ja', 'ジン'],
  ['en', 'spirit'], ['sv', 'rom'], ['en', 'vegetable glycerine'], ['*', 'base'], ['*', 'alkali'], ['*', 'buffer'], ['*', 'filler'], ['*', 'tartness'], ['*', 'binder'], ['*', 'coating'], ['*', 'filling'],
];

/** Label words that only name the kind of additive, by dictionary class. */
export const CLASSES = {
  'en:emulsifier': 'emulsifier', 'de:pflanzlicher-emulgator': 'plant', 'en:natural-emulsifier': 'emulsifier', 'en:gelling-agent': 'gelling-agent',
  'en:colour': 'colour', 'en:natural-colours': 'colour', 'en:concentrated-plant-colour': 'plant',
  'en:stabiliser': 'helper', 'en:thickener': 'helper', 'en:natural-thickener': 'helper', 'en:glazing-agent': 'helper', 'en:flavour-enhancer': 'helper',
  'en:preservative': 'helper', 'en:antioxidant': 'helper', 'en:acidity-regulator': 'helper', 'en:acid': 'helper', 'en:raising-agent': 'helper',
  'en:sweetener': 'helper', 'en:humectant': 'helper', 'en:anti-caking-agent': 'helper', 'en:flour-treatment-agent': 'helper', 'en:firming-agent': 'helper',
  'en:bulking-agent': 'helper', 'en:emulsifying-salts': 'helper', 'en:foaming-agent': 'helper', 'en:anti-foaming-agent': 'helper', 'en:carrier': 'helper',
  'en:bread-improver': 'helper', 'en:sequestrant': 'helper', 'en:modified-starch': 'plant', 'en:minerals': 'mineral', 'en:natural-preservative': 'helper',
  'en:natural-antioxidant': 'helper', 'en:colour-stabiliser': 'helper', 'en:colour-retention-agent': 'helper', 'en:packaging-gas': 'helper', 'en:carbonating-agent': 'helper',
};
