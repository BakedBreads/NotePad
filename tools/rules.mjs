// What counts as haram, doubtful, a small doubt (note) or fine, and why.
// tools/build-data.mjs applies these rules to the food dictionary and to
// Singapore's official additive list. Change a rule here, then run
// `npm run data` and `npm test`.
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
  'mixed-meat': g('doubtful', 'Often made with pork. The label does not say which meat.', { fix: ['halal', 'vegan', 'vegetarian'], animal: true, opened: 2 }),
  'rare-animal': g('doubtful', 'Scholars differ on this animal, and most do not allow it.', { animal: true }),
  insect: g('doubtful', 'Most scholars do not allow eating insects, except locusts.', { animal: true }),
  'animal-part': g('doubtful', 'Comes from an animal. The label does not say how it was slaughtered.', { fix: ['fish', 'halal', 'vegan'], animal: true }),
  'animal-fat': g('doubtful', 'Animal fat can come from pigs, or from animals not slaughtered the halal way.', { fix: ['halal', 'vegan'], animal: true }),
  'any-fat': g('doubtful', 'This fat can come from plants or animals. The label does not say which.', { fix: ['plant', 'halal', 'vegan', 'vegetarian'], animal: true, opened: 2 }),
  casing: g('doubtful', 'Sausage casing is often made from pig or other animal gut.', { fix: ['halal', 'vegan', 'vegetarian'], animal: true }),
  gelatine: g('doubtful', 'Made from the skin and bones of pigs or cattle, unless the label says fish.', { fix: ['fish', 'plant', 'halal', 'vegan'], animal: true }),
  'fat-based': g('doubtful', 'Made from fat that can come from plants or from animals, including pigs.', { fix: ['plant', 'synthetic', 'halal', 'vegan', 'vegetarian'], animal: true }),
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

/** Ingredients the food dictionary lacks. `names` are extra spellings by language. */
export const EXTRA_ITEMS = [
  ['x:cooking-wine', 'cooking wine', 'drink', {
    en: ['cooking wine', 'chinese cooking wine', 'shaoxing wine', 'shao hsing wine', 'huangjiu', 'yellow wine', 'rice cooking wine', 'cooking sake', 'aji mirin', 'hon mirin'],
    zh: ['料酒', '黄酒', '黃酒', '绍兴酒', '紹興酒', '花雕酒', '米酒', '白酒', '烧酒', '燒酒'],
    ja: ['料理酒', '紹興酒', '酒', '清酒', '日本酒', '本みりん', '焼酎', '洋酒'],
    ko: ['맛술', '요리술', '미향', '청주', '정종', '소주', '막걸리', '약주'],
    vi: ['rượu', 'rượu trắng', 'rượu nấu ăn', 'rượu gạo'], th: ['เหล้า', 'เหล้าจีน', 'สุรา', 'ไวน์ข้าว'],
    id: ['arak', 'arak masak', 'angciu', 'tuak', 'anggur merah'], ms: ['arak', 'arak masak', 'tuak', 'samsu', 'todi', 'wain masak'],
  }],
  ['x:liquor', 'liquor', 'drink', {
    en: ['liquor', 'spirits', 'bourbon', 'bourbon whiskey', 'scotch', 'schnapps', 'prosecco', 'mead', 'ale', 'lager', 'soju', 'makgeolli', 'baijiu', 'port wine', 'dessert wine', 'grappa', 'ouzo', 'arrack', 'hard cider', 'ice wine', 'mulled wine', 'fortified wine'],
    de: ['weinbrand', 'branntwein', 'sekt', 'schnaps', 'eierlikör', 'kirschwasser', 'glühwein'], nl: ['jenever', 'brandewijn'],
    it: ['grappa', 'prosecco', 'spumante'], es: ['aguardiente', 'jerez', 'cava'], pt: ['aguardente', 'cachaça'],
    pl: ['wódka'], cs: ['vodka'], hu: ['pálinka'], ro: ['țuică', 'palincă'], tr: ['rakı'],
    ar: ['خمر', 'خمور', 'جعة'], fa: ['آبجو', 'عرق'],
  }],
  ['x:prosciutto', 'prosciutto', 'porkish', {
    en: ['lardons', 'prosciutto', 'pancetta', 'speck', 'gammon', 'jamon', 'serrano ham', 'parma ham', 'capicola', 'fatback', 'fat back', 'chicharron', 'chicharrones', 'pork scratchings', 'spam', 'andouille', 'bratwurst', 'char siu', 'tonkatsu', 'tonkotsu', 'crackling'],
    it: ['prosciutto', 'pancetta', 'speck', 'lardo', 'cotechino', 'culatello', 'cotenna'], fr: ['jambon', 'jambon cru', 'couenne', 'rillettes', 'boudin noir', 'andouillette'],
    es: ['jamón', 'jamón serrano', 'jamón ibérico', 'panceta', 'tocino', 'chicharrón', 'lomo embuchado', 'torrezno'], pt: ['presunto', 'toucinho', 'fiambre', 'torresmo', 'linguiça'],
    de: ['schinken', 'speck', 'räucherspeck', 'schinkenspeck', 'kassler', 'eisbein'], nl: ['ham', 'spek', 'spekjes'],
    sv: ['skinka', 'fläsk', 'späck'], da: ['skinke', 'flæsk', 'spæk'], nb: ['skinke', 'flesk', 'spekk'], fi: ['kinkku', 'pekoni', 'silava'], is: ['skinka', 'beikon'],
    pl: ['szynka', 'boczek', 'słonina'], cs: ['šunka', 'slanina', 'anglická slanina'], sk: ['šunka', 'slanina'], hu: ['sonka', 'szalonna', 'tepertő'],
    ro: ['șuncă', 'slănină', 'jumări'], hr: ['šunka', 'slanina', 'pršut'], sr: ['шунка', 'сланина', 'šunka', 'slanina', 'pršut'], sl: ['šunka', 'slanina', 'pršut'],
    bg: ['шунка', 'сланина', 'бекон'], ru: ['ветчина', 'бекон', 'сало', 'шпик', 'грудинка'], uk: ['шинка', 'бекон', 'сало', 'шпик'],
    el: ['ζαμπόν', 'μπέικον', 'λαρδί'], et: ['sink', 'peekon', 'pekk'], lv: ['šķiņķis', 'bekons', 'speķis'], lt: ['kumpis', 'šoninė', 'lašiniai'],
    ko: ['베이컨', '햄', '삼겹살', '족발', '차슈'], ja: ['ベーコン', 'ハム', 'チャーシュー', '焼豚', '叉焼'], zh: ['培根', '火腿', '叉烧', '叉燒', '腊肉', '臘肉', '火腿肠'],
    th: ['เบคอน', 'แฮม', 'หมูยอ', 'หมูแดง', 'กุนเชียง'], vi: ['giăm bông', 'thịt xông khói', 'chả lụa', 'lạp xưởng'], tl: ['hamon', 'tocino', 'bacon'],
    id: ['bakon', 'ham'], ms: ['bakon', 'ham'], hi: ['बेकन', 'हैम'],
  }],
  ['x:pork-dish', 'a pork product', 'porkish', {
    en: ['brawn', 'head cheese', 'headcheese', 'scrapple', 'chitterlings', 'chitlins', 'trotters', 'rasher', 'streaky bacon', 'back bacon', 'canadian bacon', 'saveloy', 'haslet', 'nduja', 'soppressata', 'sopressata', 'finocchiona', 'cotechino',
      'zampone', 'lonza', 'culatello', 'sobrasada', 'longaniza', 'fuet', 'carnitas', 'al pastor', 'pulled pork', 'luncheon meat', 'liverwurst', 'braunschweiger', 'knackwurst', 'weisswurst', 'bockwurst', 'kielbasa', 'linguica', 'lap cheong', 'lap xuong',
      'chinese sausage', 'siu yuk', 'ham hock', 'pork hock', 'jamon iberico', 'pork crackling', 'butifarra', 'chistorra', 'tasso', 'bacon fat', 'bacon grease', 'ham powder', 'bacon powder', 'pork belly', 'lechon'],
    de: ['leberwurst', 'mettwurst', 'mett', 'bockwurst', 'weißwurst', 'leberkäse', 'landjäger', 'krakauer', 'bratwurst', 'jagdwurst', 'teewurst', 'cervelatwurst', 'bauchspeck'],
    fr: ['andouille', 'cervelas', 'rillons', 'cretons', 'saucisson', 'saucisson sec', 'pâté de campagne', 'fromage de tête'], es: ['lacón', 'butifarra', 'longaniza', 'salchichón', 'mortadela', 'sobrasada', 'chistorra', 'fuet', 'lomo', 'paleta ibérica', 'cochinita'],
    it: ['porchetta', 'nduja', 'salsiccia', 'salame', 'mortadella', 'coppa', 'capocollo', 'zampone', 'soppressata', 'guanciale'], pt: ['chouriço', 'paio', 'salpicão', 'mortadela', 'copa'], pl: ['kiełbasa', 'kabanos', 'kabanosy', 'salceson', 'golonka', 'pasztet wieprzowy'],
    ko: ['보쌈', '스팸', '제육', '수육', '항정살', '목살'], ja: ['とんかつ', 'トンカツ', '角煮', 'とんこつスープ', '豚カツ'], zh: ['肉松', '肉鬆', '午餐肉', '腊肠', '臘腸', '红烧肉', '五花肉', '狮子头', '里脊肉'], vi: ['giò lụa', 'nem chua', 'chả giò', 'chà bông', 'giò chả'],
    th: ['แหนม', 'หมูหย็อง', 'แคบหมู', 'หมูกรอบ'], tl: ['chicharon', 'longganisa', 'lechon', 'sisig'],
  }],
  ['x:blood-dish', 'blood sausage', 'blood', {
    en: ['blood sausage', 'blood pudding', 'black pudding', 'dried blood', 'blood plasma', 'plasma protein', 'blood powder', 'morcilla', 'blood curd', 'blood tofu', 'plasma', 'dehydrated plasma', 'dried plasma', 'plasma powder'], de: ['blutwurst', 'blutplasma'], fr: ['boudin noir', 'boudin', 'plasma sanguin', 'plasma', 'plasma déshydraté'], es: ['morcilla'],
    pl: ['kaszanka'], ko: ['순대', '선지', '혈장단백'], zh: ['血', '鸭血', '猪血糕', '血豆腐'], vi: ['tiết', 'huyết'], id: ['darah'], ms: ['darah'], tl: ['dinuguan'], th: ['เลือด'],
  }],
  ['x:mixed-meat', 'mixed or unnamed meat', 'mixed-meat', {
    en: ['hot dog', 'hotdog', 'corn dog', 'frankfurter', 'wiener', 'vienna sausage', 'bologna', 'polony', 'meatloaf', 'haggis', 'cold cuts', 'deli meat', 'burger patty', 'meatball', 'minced meat', 'ground meat', 'mince', 'meat', 'meat powder', 'meat product', 'meat pie', 'salami', 'spreadable meat', 'offal', 'tripe', 'giblets', 'gizzard', 'sweetbread', 'liver', 'liver pate', 'stomach', 'intestine'],
    ko: ['소시지', '고기', '분쇄육', '육류', '미트볼', '돈까스소스'], ja: ['ソーセージ', 'ウインナー', 'フランクフルト', 'ひき肉', '挽肉', '合挽肉', 'サラミ', 'ハンバーグ', 'ミートボール', '肉'], zh: ['香肠', '香腸', '肉末', '肉馅', '肉丸', '热狗', '肉酱', '碎肉'], th: ['ไส้กรอก', 'ลูกชิ้น', 'เนื้อสัตว์'], vi: ['xúc xích', 'thịt viên', 'pate', 'pa tê'],
    id: ['sosis', 'daging', 'bakso'], ms: ['sosej', 'bebola daging'], de: ['wurst', 'würstchen', 'hackfleisch', 'fleisch', 'frikadelle'], fr: ['saucisse', 'viande', 'viande hachée', 'pâté', 'charcuterie'], es: ['salchicha', 'carne', 'carne picada', 'embutido', 'albóndigas'], it: ['carne', 'wurstel', 'polpette', 'insaccati'], pt: ['carne', 'salsicha', 'enchidos'], pl: ['mięso', 'parówki', 'parówka'], ru: ['мясо', 'фарш', 'сосиски', 'колбаса', 'сардельки'], tr: ['sosis', 'salam'],
  }],
  ['x:non-alcoholic-wine', 'non-alcoholic wine or beer', 'low-alcohol', {
    en: ['non alcoholic beer', 'alcohol free beer', 'non alcoholic wine', 'alcohol free wine', 'dealcoholised wine', 'dealcoholized wine', 'de alcoholised wine', 'wine lees', 'sake lees', 'sake kasu', 'beer powder', 'wine powder', 'mirin style seasoning', 'mirin type seasoning', 'mirin fu chomiryo'],
    de: ['alkoholfreies bier', 'alkoholfreier wein'], fr: ['bière sans alcool', 'vin désalcoolisé'], es: ['cerveza sin alcohol'], it: ['birra analcolica'],
    ja: ['酒粕', '酒かす', '酒種', 'みりん風調味料', '発酵調味料', '醸造調味料', '甘酒'], zh: ['酒糟', '酒酿', '酒釀', '醪糟', '酒曲'], ko: ['술지게미', '주박', '발효조미료'],
  }],
  ['x:tallow', 'beef tallow', 'animal-fat', {
    en: ['tallow', 'beef tallow', 'beef dripping', 'dripping', 'beef fat', 'mutton fat', 'lamb fat', 'chicken fat', 'duck fat', 'goose fat', 'schmaltz', 'ghee tallow'],
    de: ['rindertalg', 'talg', 'gänseschmalz', 'rinderfett', 'tierisches fett', 'tierische fette'], fr: ['suif', 'graisse de boeuf', 'graisse de bœuf', 'graisse de canard', "graisse d'oie", 'graisse animale', 'graisses animales'],
    es: ['sebo', 'grasa de vacuno', 'grasa animal', 'manteca'], it: ['sego', 'grasso bovino', 'grasso animale'], pt: ['sebo', 'gordura bovina', 'gordura animal'], nl: ['rundvet', 'dierlijk vet', 'dierlijke vetten'],
    ko: ['우지', '계유', '동물성유지', '동물성 유지'], ja: ['牛脂', '鶏油', '鶏脂', '動物油脂', '動物性油脂', 'ヘット'], zh: ['牛油', '牛脂', '鸡油', '雞油', '动物油', '動物油', '动物脂肪'],
    id: ['lemak sapi', 'lemak hewani', 'lemak ayam'], ms: ['lemak lembu', 'lemak haiwan'], tr: ['hayvansal yağ', 'iç yağı', 'kuyruk yağı'], ru: ['говяжий жир', 'животный жир', 'животные жиры'], th: ['ไขมันสัตว์', 'ไขมันวัว'], vi: ['mỡ động vật', 'mỡ bò', 'mỡ gà'],
  }],
  ['x:edible-fat', 'edible fat', 'any-fat', {
    en: ['edible fat', 'animal and or vegetable fat', 'vegetable and or animal fat', 'animal shortening', 'cake margarine', 'processed fat'],
    ja: ['ショートニング', '加工油脂', '食用油脂', '食用精製加工油脂', 'ファットスプレッド', 'マーガリン'], ko: ['쇼트닝', '가공유지', '마가린', '혼합식용유'], zh: ['起酥油', '人造奶油', '食用油脂制品', '白油'],
    fr: ['graisse', 'matière grasse', 'matières grasses'], de: ['speisefett', 'backfett'], es: ['grasa'], it: ['grasso'], pt: ['gordura'], hu: ['zsír'],
  }],
  ['x:soy-lecithin', 'soy or sunflower lecithin', 'plant', { en: ['soy lecithin', 'soya lecithin', 'sunflower lecithin', 'rapeseed lecithin', 'soybean lecithin'], de: ['sojalecithin', 'sonnenblumenlecithin'], fr: ['lécithine de soja', 'lécithine de tournesol'], es: ['lecitina de soja', 'lecitina de soya', 'lecitina de girasol'], it: ['lecitina di soia', 'lecitina di girasole'], pt: ['lecitina de soja', 'lecitina de girassol'], nl: ['sojalecithine', 'zonnebloemlecithine'], ru: ['соевый лецитин', 'лецитин соевый', 'подсолнечный лецитин'], ko: ['대두레시틴', '해바라기레시틴'], ja: ['大豆レシチン', 'ヒマワリレシチン', '植物レシチン', 'レシチン 大豆由来'], zh: ['大豆磷脂', '大豆卵磷脂', '葵花籽磷脂'], id: ['lesitin kedelai'], ms: ['lesitin soya'], tr: ['soya lesitini', 'ayçiçek lesitini'], ar: ['ليسيثين الصويا'] }],
  ['x:isinglass', 'isinglass', 'fish', { en: ['isinglass'] }],
  ['x:pepsin', 'pepsin', 'enzyme', { en: ['pepsin', 'trypsin', 'pancreatin', 'chymosin', 'lipase', 'animal enzymes', 'animal rennet', 'protease', 'enzymes', 'enzyme'], ko: ['효소', '펩신'], ja: ['酵素', 'ペプシン'], zh: ['酶', '胃蛋白酶', '酵素'] }],
  ['x:microbial-rennet', 'microbial rennet', 'microbe', { en: ['microbial rennet', 'vegetable rennet', 'vegetarian rennet', 'non animal rennet', 'microbial enzymes', 'microbial enzyme', 'microbial lipase', 'fungal enzymes', 'fungal amylase', 'bacterial amylase', 'papain', 'bromelain', 'papaya enzyme', 'invertase', 'vegetable enzymes', 'plant enzymes'], de: ['mikrobielles lab', 'mikrobielles labaustauschstoff'], fr: ['présure microbienne'], es: ['cuajo microbiano'], it: ['caglio microbico', 'caglio vegetale'] }],
  ['x:cricket', 'cricket or other insect flour', 'insect', { en: ['cricket flour', 'cricket powder', 'crickets', 'mealworm', 'mealworms', 'insect protein', 'insect powder', 'acheta domesticus', 'tenebrio molitor', 'alphitobius diaperinus', 'silkworm', 'silkworm pupae'], fr: ['poudre de grillon'], de: ['grillenpulver'], ko: ['번데기'] }],
  ['x:locust', 'locust', 'fish', { en: ['locust', 'locusts'] }],
  ['x:reptile', 'crocodile, snake or similar', 'beast', { en: ['crocodile', 'alligator', 'snake', 'dog meat', 'cat meat', 'monkey', 'lion', 'tiger'], zh: ['蛇', '狗肉'], vi: ['thịt chó', 'rắn'], ko: ['개고기', '뱀'] }],
  ['x:kahlua', 'coffee or cream liqueur', 'drink', { en: ['kahlua', 'baileys', 'tia maria', 'frangelico', 'grand marnier', 'jagermeister', 'pisco', 'sambuca', 'chocolate liqueur', 'cherry liqueur', 'almond liqueur', 'coconut rum', 'spiced rum', 'aperol'] }],
  ['x:meat-extract', 'meat extract', 'meat', {
    en: ['meat extract', 'chicken extract', 'chicken powder', 'chicken essence', 'beef powder', 'bone broth', 'bone extract', 'chicken bouillon', 'beef bouillon', 'chicken skin', 'chicken meat', 'beef meat', 'poultry', 'hydrolysed chicken', 'turkey ham', 'turkey bacon', 'beef bacon', 'chicken sausage', 'beef sausage', 'corned beef', 'beef jerky', 'beef brisket', 'brisket', 'steak', 'jerky', 'biltong', 'oxtail', 'chicken feet', 'duck meat', 'quail', 'pheasant', 'pigeon', 'squab', 'goat meat', 'pastrami', 'pate', 'foie gras', 'duck liver', 'chicken liver', 'mutton', 'bovine', 'bovine collagen', 'bovine gelatin', 'bovine gelatine', 'ox', 'buffalo meat', 'bison', 'venison'],
    ko: ['소고기', '쇠고기', '우육', '한우', '사골', '사골엑기스', '우골', '닭고기', '계육', '치킨', '닭', '오리고기', '양고기', '비프', '육수', '우육엑기스', '계육엑기스'],
    ja: ['牛肉', 'ビーフ', 'ビーフエキス', '鶏肉', '鶏', 'チキン', 'チキンエキス', '鶏がら', '鶏ガラ', '羊肉', 'ラム肉', '肉エキス', '畜肉エキス', '鴨肉', '牛骨', '食肉'],
    zh: ['牛肉', '鸡肉', '雞肉', '鸡精', '雞精', '鸡粉', '雞粉', '羊肉', '鸭肉', '鴨肉', '牛骨', '鸡骨', '肉类提取物', '牛肉粉', '鸡肉粉', '肉粉'],
    id: ['daging sapi', 'daging ayam', 'ayam', 'sapi', 'ekstrak daging', 'kaldu ayam', 'kaldu sapi'], ms: ['daging lembu', 'daging ayam', 'ayam', 'lembu', 'daging'],
    vi: ['thịt bò', 'thịt gà', 'gà', 'bò', 'thịt', 'xương gà'], th: ['เนื้อวัว', 'เนื้อไก่', 'ไก่', 'วัว', 'เป็ด', 'กระดูกไก่'], tr: ['sığır eti', 'dana eti', 'tavuk eti', 'tavuk', 'et'],
    ar: ['لحم', 'لحم بقري', 'لحم البقر', 'دجاج', 'لحم دجاج', 'لحم غنم'], ru: ['говядина', 'курица', 'мясо', 'мясо птицы', 'индейка', 'баранина', 'мясо кур'], hi: ['मांस', 'चिकन', 'गोमांस'],
  }],
  ['x:fish-gelatin', 'fish gelatine', 'fish', { en: ['fish gelatin', 'fish gelatine', 'fish collagen', 'marine collagen', 'fish collagen peptide'], ja: ['魚由来ゼラチン', '魚コラーゲン'], ko: ['어류젤라틴', '피쉬젤라틴', '어류콜라겐', '피쉬콜라겐'], zh: ['鱼明胶', '魚明膠', '鱼胶原蛋白'] }],
  ['x:carmine', 'carmine', 'insect-red', { en: ['carmine', 'carmines', 'cochineal', 'cochineal extract', 'carminic acid', 'natural red 4', 'crimson lake', 'cochineal colour', 'cochineal color'], ko: ['카민', '카르민', '코치닐', '코치닐추출색소', '코치닐추출물'], ja: ['コチニール', 'コチニール色素', 'カルミン', 'カルミン酸'], zh: ['胭脂虫红', '胭脂蟲紅', '洋红', '洋紅'], id: ['karmin'], ms: ['karmin'], tr: ['karmin', 'koşinel'], ar: ['كارمين', 'قرمز'] }],
  ['x:shellac', 'shellac', 'shellac', { en: ['shellac', "confectioner's glaze", 'confectioners glaze', 'resinous glaze', 'lac resin', 'pharmaceutical glaze'], ko: ['셸락', '쉘락'], ja: ['シェラック', 'セラック'], zh: ['虫胶', '紫胶', '蟲膠'] }],
  ['x:beer-yeast', 'yeast from beer', 'yeast-left', { zh: ['啤酒酵母'], ja: ['ビール酵母'], ko: ['맥주효모'], de: ['bierhefe'], fr: ['levure de bière'], es: ['levadura de cerveza'], it: ['lievito di birra'], en: ['beer yeast', 'brewers yeast', "brewer's yeast"] }],
  ['x:absorb', 'harmless look-alike', 'plant', {
    // Fine words that contain a dangerous-looking one.
    en: ['hamburger bun', 'burger bun', 'root beer', 'ginger beer', 'ginger ale', 'butter beans', 'kidney beans', 'red kidney beans', 'goose berries', 'gooseberry', 'graham flour', 'graham crackers', 'pigeon peas', 'porcini', 'porcini mushrooms', 'oyster mushroom', 'chicken of the woods', 'beef tomato', 'beefsteak tomato', 'lambs lettuce', "lamb's lettuce", 'grape must', 'wine grapes', 'jackfruit', 'cream soda', 'hen of the woods', 'turkey berry', 'cashew apple', 'bee pollen', 'king oyster mushroom', 'ox eye daisy', 'locust bean gum', 'carob', 'chickpeas', 'duckweed'],
    ko: ['햄버거', '햄프', '햄프씨드', '크럼블', '크럼', '빵가루', '닭의장풀'], ja: ['グラハム', 'グラハム粉', 'ハンバーガーバンズ', '河豚', '牛蒡', '果肉'], zh: ['啤酒花', '葡萄', '猪笼草', '牛奶', '牛乳', '牛油果', '鸡蛋', '雞蛋', '羊奶', '牛至', '猪屎豆', '羊栖菜', '牛蒡', '肉桂', '肉豆蔻', '果肉'],
    th: ['แฮมเบอร์เกอร์', 'รูทเบียร์', 'ไข่ไก่', 'นมวัว', 'ไข่เป็ด'], vi: ['trứng gà', 'trứng', 'sữa bò', 'bơ', 'bột'], tr: ['tavuk göğsü tatlısı'],
    de: ['weintrauben', 'hopfen'], ms: ['telur ayam', 'susu lembu'], id: ['telur ayam', 'susu sapi', 'anggur'],
  }],
  ['x:cjk-egg', 'egg', 'egg', { ja: ['鶏卵', '卵', '全卵', '卵黄', '卵白', '卵白粉'], ko: ['계란', '달걀', '난백', '난황', '전란액', '난각칼슘'], zh: ['鸡蛋', '雞蛋', '蛋黄', '蛋白粉', '蛋清'], th: ['ไข่', 'ไข่ไก่'], vi: ['trứng gà', 'trứng'], id: ['telur ayam', 'telur'], ms: ['telur ayam', 'telur'] }],
  ['x:cjk-milk', 'milk', 'milk', { ja: ['牛乳', '乳', '生乳', '全粉乳', '脱脂粉乳', 'バター', '乳脂肪', '生クリーム'], ko: ['우유', '원유', '전지분유', '탈지분유', '버터', '생크림', '유크림'], zh: ['牛奶', '牛乳', '生牛乳', '全脂奶粉', '脱脂奶粉', '羊奶', '黄油', '稀奶油'], th: ['นมวัว', 'นม'], vi: ['sữa bò', 'sữa'], id: ['susu sapi', 'susu'], ms: ['susu lembu', 'susu'] }],
  ['x:tartaric', 'tartaric acid', 'wine-acid', { en: ['tartaric acid', 'cream of tartar', 'potassium bitartrate', 'potassium hydrogen tartrate', 'l tartaric acid'], ja: ['酒石酸', 'L-酒石酸', '酒石酸水素K', '酒石酸水素カリウム', '酒石酸Na'], zh: ['酒石酸', '酒石酸氢钾', 'L-酒石酸'], ko: ['주석산', '주석산수소칼륨'], de: ['weinsäure', 'weinstein', 'weinsteinpulver'] }],
  ['x:cjk-wine-vinegar', 'wine vinegar', 'wine-vinegar', { ja: ['ワインビネガー', '酒酢'], ko: ['와인식초', '와인비니거', '포도주식초'], zh: ['葡萄酒醋', '酒醋'], de: ['weinessig', 'weißweinessig', 'rotweinessig'], en: ['champagne vinegar', 'white wine vinegar', 'red wine vinegar'] }],
  ['x:alcohol-free', 'alcohol free', 'free-from', { en: ['alcohol free', 'non alcoholic', 'no alcohol', 'without alcohol', 'contains no alcohol', 'pork free', 'no pork', 'contains no pork', 'without pork', 'no lard', 'gelatin free', 'gelatine free', 'no gelatin', 'no gelatine', 'free from pork', 'free of alcohol', 'free from alcohol', 'free of pork', 'no pork no lard'], de: ['alkoholfrei', 'ohne alkohol', 'ohne schweinefleisch', 'ohne gelatine', 'schweinefrei'], fr: ['sans alcool', 'sans porc', 'sans gélatine'], es: ['sin alcohol', 'sin cerdo', 'sin gelatina'], it: ['senza alcol', 'analcolico', 'senza maiale', 'senza gelatina'], ko: ['무알콜', '무알코올', '무주정'], ja: ['ノンアルコール', 'アルコールフリー', '豚不使用', '豚肉不使用', 'アルコール不使用'], zh: ['无酒精', '無酒精', '不含酒精', '不含猪肉', '不含猪油', '不含豬肉'], id: ['bebas babi', 'tanpa alkohol', 'non alkohol'], ms: ['bebas babi', 'tanpa alkohol', 'tiada babi'], tr: ['alkolsüz', 'domuz içermez'], ar: ['خال من الكحول', 'خالي من الكحول', 'خالي من لحم الخنزير', 'بدون كحول'] }],
  ['x:minerals', 'mineral', 'mineral', { en: ['bicarbonate', 'bicarbonates', 'chloride', 'chlorides', 'sulfate', 'sulfates', 'sulphate', 'sulphates', 'nitrate', 'nitrates', 'fluoride', 'silica', 'calcium', 'magnesium', 'potassium', 'sodium', 'iron', 'zinc', 'iodine', 'phosphate', 'phosphates', 'phosphorus', 'selenium', 'copper', 'manganese'], fr: ['bicarbonate', 'chlorure', 'chlorures', 'sulfates', 'nitrates', 'fluor', 'silice'] }],
  ['x:everyday', 'plant food', 'plant', { en: ['cocoa liquor', 'cacao liquor', 'chocolate liquor', 'cocoa bean liquor', 'cocoa paste', 'corn steep liquor', 'mushrooms of paris', 'fermented wheat flour', 'fermented wheat', 'salt and pepper', 'olive extract', 'white beans', 'lingot beans', 'spice extract', 'spice extracts', 'herb extract', 'herb extracts', 'sauerkraut', 'juniper berries', 'corn meal', 'cornmeal', 'popcorn', 'gum base plant'], fr: ['oignons frits', 'haricots blancs', 'haricots lingots', 'choucroute', 'baies de genièvre', 'feuilles de laurier', 'champignons de paris'] }],
  ['x:halal-word', 'halal certified', 'settled', { en: ['halal', 'halal certified', 'halal slaughtered', 'zabiha', 'zabihah'] }],
];

/** More spellings for ingredients the dictionary already has. */
export const EXTRA_NAMES = {
  'en:pork': {
    en: ['pig', 'pigs', 'swine', 'porcine', 'hog', 'pork meat', 'pork extract', 'pork powder', 'pork bone', 'pork bone extract', 'pork skin', 'pork rind', 'pork derived', 'ground pork', 'suckling pig', 'porcine gelatin', 'porcine gelatine', 'porcine collagen', 'porcine plasma', 'gelatin pork', 'piglet', 'pork seasoning', 'pork floss', 'boar', 'wild boar', 'boar meat', 'pork and beef', 'pigmeat', 'pig meat', 'pork lean', 'pork trimmings'],
    de: ['schweinefleisch', 'schweinefett', 'schweinegelatine', 'schweineschmalz', 'schweineschwarte', 'schweinespeck', 'schweineleber', 'schweinebauch', 'gelatine vom schwein', 'schweineprotein', 'schwein'], fr: ['porc', 'porcin', 'porcine', 'viande de porc', 'gras de porc', 'gélatine de porc', 'gélatine porcine', 'cochon', 'maigre de porc', 'gorge de porc', 'foie de porc', 'couenne de porc'],
    es: ['cerdo', 'porcino', 'porcina', 'carne de cerdo', 'gelatina porcina', 'gelatina de cerdo', 'puerco', 'grasa de cerdo', 'magro de cerdo', 'tocino de cerdo'], it: ['suino', 'suina', 'suini', 'maiale', 'carne di suino', 'carne suina', 'gelatina suina', 'gelatina di suino', 'grasso di suino'], pt: ['porco', 'suíno', 'suína', 'carne de porco', 'carne suína', 'gelatina suína', 'gordura de porco'],
    nl: ['varkensvlees', 'varken', 'varkensgelatine', 'varkensvet', 'varkens'], sv: ['fläskkött', 'griskött', 'svinkött', 'grisfett', 'gelatin gris'], da: ['svinekød', 'svin', 'svinefedt', 'grisekød', 'svinegelatine'], nb: ['svinekjøtt', 'svin', 'svinefett', 'svinegelatin'], fi: ['sianliha', 'sika', 'sianihra', 'porsaanliha', 'sianlihaa', 'liivate sika'], is: ['svínakjöt', 'svín'],
    pl: ['wieprzowina', 'wieprzowy', 'wieprzowa', 'wieprzowe', 'mięso wieprzowe', 'żelatyna wieprzowa', 'świnia', 'tłuszcz wieprzowy', 'skórki wieprzowe'], cs: ['vepřové', 'vepřové maso', 'vepřová želatina', 'vepřový', 'prase', 'vepřová'], sk: ['bravčové', 'bravčové mäso', 'bravčová želatína', 'bravčová', 'bravčový'], hu: ['sertés', 'sertéshús', 'sertészselatin', 'disznó', 'sertészsír', 'sertéshús kivonat'],
    ro: ['porc', 'carne de porc', 'gelatină de porc', 'grăsime de porc'], hr: ['svinjetina', 'svinjsko meso', 'svinjska želatina', 'svinjska'], sr: ['svinjetina', 'свињетина', 'svinjsko meso', 'свињско месо', 'svinjska mast'], sl: ['svinjina', 'svinjsko meso', 'svinjska'], bs: ['svinjetina', 'svinjsko meso'], mk: ['свинско месо', 'свинско'], bg: ['свинско', 'свинско месо', 'свински желатин', 'свинска мас'],
    ru: ['свинина', 'свиной', 'свиная', 'свиное', 'свиной жир', 'свиной желатин', 'шкурка свиная', 'свиная шкурка'], uk: ['свинина', 'свинячий', 'свинячий жир', 'свиняча'], el: ['χοιρινό', 'χοιρινό κρέας', 'χοίρος', 'χοιρινό λίπος', 'χοιρινή ζελατίνη'], tr: ['domuz', 'domuz eti', 'domuz yağı', 'domuz jelatini'], sq: ['derri', 'mish derri'],
    et: ['sealiha', 'sea', 'searasv'], lv: ['cūkgaļa', 'cūku', 'cūkas gaļa', 'cūku tauki'], lt: ['kiauliena', 'kiaulių', 'kiaulienos', 'kiaulių taukai'],
    ar: ['خنزير', 'الخنزير', 'لحم الخنزير', 'لحم خنزير', 'شحم الخنزير', 'دهن الخنزير', 'جيلاتين خنزير', 'جيلاتين الخنزير'], fa: ['خوک', 'گوشت خوک', 'چربی خوک', 'ژلاتین خوک'], ur: ['سور', 'خنزیر', 'سور کا گوشت', 'خنزیر کا گوشت'], he: ['חזיר', 'בשר חזיר', 'שומן חזיר'],
    hi: ['सूअर', 'सुअर', 'सूअर का मांस', 'पोर्क'], bn: ['শূকর', 'শুকর', 'শূকরের মাংস'], ta: ['பன்றி', 'பன்றி இறைச்சி'],
    id: ['babi', 'daging babi', 'minyak babi', 'lemak babi', 'gelatin babi', 'kulit babi', 'ekstrak babi'], ms: ['babi', 'khinzir', 'daging babi', 'lemak babi', 'lemak khinzir', 'gelatin babi', 'gelatin khinzir', 'daging khinzir'], tl: ['baboy', 'karne ng baboy', 'mantika ng baboy'],
    vi: ['thịt heo', 'thịt lợn', 'heo', 'lợn', 'mỡ heo', 'mỡ lợn', 'da heo', 'xương heo', 'gelatin heo'], th: ['หมู', 'เนื้อหมู', 'น้ำมันหมู', 'มันหมู', 'กากหมู', 'กระดูกหมู', 'หนังหมู', 'สุกร', 'เนื้อสุกร', 'ไขมันสุกร'],
    ja: ['豚', '豚肉', '豚脂', '豚骨', '豚エキス', 'ポーク', 'ポークエキス', 'とんこつ', '豚由来', '豚ゼラチン', '豚皮'], ko: ['돼지', '돼지고기', '돈육', '돈지', '돈골', '돈피', '돈까스', '돈가스', '포크', '돼지기름', '돈골엑기스', '돈골농축액', '돼지뼈', '돈육엑기스', '돈장', '돈지방'],
    zh: ['猪', '豬', '猪肉', '豬肉', '猪骨', '豬骨', '猪皮', '豬皮', '猪明胶', '猪血', '猪肉粉', '猪骨粉', '猪肝', '猪牛肉'], xx: ['sus scrofa'],
  },
  'en:lard': { en: ['lard', 'pork fat', 'pig fat', 'hog fat', 'leaf lard', 'refined lard', 'rendered pork fat'], ja: ['ラード', '豚脂'], ko: ['라드', '돈지', '정제돈지'], zh: ['猪油', '豬油', '猪脂'], es: ['manteca de cerdo'], pt: ['banha', 'banha de porco'], it: ['strutto', 'sugna'], fr: ['saindoux', 'lard'], de: ['schmalz'], nl: ['reuzel'], ro: ['untură'], hr: ['svinjska mast'], cs: ['sádlo'], sk: ['bravčová masť'], id: ['lard'], ms: ['lard'], vi: ['mỡ heo'], th: ['น้ำมันหมู'], hi: ['लार्ड'], fi: ['laardi'], nb: ['smult'] },
  'en:wine': { ar: ['نبيذ', 'النبيذ'], tr: ['şarap'], ru: ['вино'], uk: ['вино'], bg: ['вино'], ko: ['와인', '포도주'], ja: ['ワイン', '赤ワイン', '白ワイン', '果実酒'], zh: ['葡萄酒', '红酒', '紅酒', '红葡萄酒', '白葡萄酒', '酒'], vi: ['rượu vang'], th: ['ไวน์'], id: ['wine'], ms: ['wain', 'wine'], pl: ['wino'], cs: ['víno'], sk: ['víno'], hu: ['bor'], ro: ['vin'], fi: ['viini', 'punaviini', 'valkoviini'], el: ['κρασί', 'οίνος'], he: ['יין'], fa: ['شراب'], ur: ['شراب'], hi: ['शराब', 'वाइन'], en: ['wine', 'wines'], de: ['wein', 'weißwein', 'rotwein'], sv: ['vin', 'vitt vin', 'rött vin'], da: ['vin', 'hvidvin', 'rødvin'], nb: ['vin', 'hvitvin', 'rødvin'], nl: ['wijn', 'witte wijn', 'rode wijn'] },
  'en:beer': { tr: ['bira'], ru: ['пиво'], uk: ['пиво'], ar: ['بيرة'], ko: ['맥주'], ja: ['ビール'], zh: ['啤酒'], vi: ['bia'], th: ['เบียร์'], id: ['bir'], ms: ['bir'], pl: ['piwo'], cs: ['pivo'], sk: ['pivo'], hu: ['sör'], ro: ['bere'], fi: ['olut'], el: ['μπύρα'], hr: ['pivo'], sv: ['öl'], da: ['øl'], nb: ['øl'] },
  'en:rum': { ko: ['럼주'], ja: ['ラム酒'], zh: ['朗姆酒', '兰姆酒', '蘭姆酒'], ru: ['ром'], fi: ['rommi'], es: ['ron'], fr: ['rhum'], el: ['ρούμι'], hu: ['rum'], tr: ['rom'] },
  'en:whisky': { ko: ['위스키'], ja: ['ウイスキー', 'ウィスキー'], zh: ['威士忌'], ru: ['виски'], es: ['whisky', 'güisqui'], pt: ['uísque'] },
  'en:brandy': { ko: ['브랜디', '꼬냑'], ja: ['ブランデー', 'コニャック'], zh: ['白兰地', '白蘭地'], ru: ['бренди', 'коньяк'], uk: ['коньяк'], pl: ['brandy'], es: ['brandy', 'coñac'], hu: ['konyak'] },
  'en:liqueur': { ja: ['リキュール'], ko: ['리큐르'], zh: ['利口酒'], ru: ['ликёр', 'ликер'], uk: ['лікер'], sv: ['likör'], da: ['likør'], nb: ['likør'], es: ['licor'], pt: ['licor'], it: ['liquore'], nl: ['likeur'], pl: ['likier'], tr: ['likör'], de: ['likör'], fr: ['liqueur'], ro: ['lichior'] },
  'en:vodka': { ru: ['водка'], uk: ['горілка'], ko: ['보드카'], ja: ['ウォッカ'], zh: ['伏特加'], bg: ['водка'] },
  'en:sake': { en: ['sake', 'saké'], ko: ['사케'], zh: ['清酒'], th: ['เหล้าสาเก'], ru: ['саке'] },
  'en:mirin': { ja: ['みりん', '味醂', '本みりん'], ko: ['미림', '미린'], zh: ['味醂', '味淋'], th: ['มิริน'] },
  'en:alcohol': { en: ['alcohol', 'alcohols', 'edible alcohol', 'food grade alcohol', 'food alcohol', 'grain alcohol', 'neutral alcohol', 'neutral spirit', 'distilled alcohol'], de: ['alkohol', 'trinkalkohol'], fr: ['alcool'], es: ['alcohol'], it: ['alcol', 'alcool'], pt: ['álcool'], nl: ['alcohol'], sv: ['alkohol', 'sprit'], da: ['alkohol', 'sprit'], nb: ['alkohol', 'sprit'], fi: ['alkoholi'], pl: ['alkohol'], cs: ['alkohol', 'líh'], sk: ['alkohol', 'lieh'], hu: ['alkohol'], ro: ['alcool'], ru: ['алкоголь', 'спирт', 'этиловый спирт'], uk: ['алкоголь', 'спирт'], bg: ['алкохол', 'спирт'], tr: ['alkol'], ar: ['كحول', 'الكحول'], fa: ['الکل'], ur: ['الکحل'], hi: ['अल्कोहल', 'एल्कोहल'], id: ['alkohol'], ms: ['alkohol'], vi: ['cồn'], th: ['แอลกอฮอล์'], ko: ['주정', '알코올', '알콜', '발효주정', '에탄올', '에틸알코올'], ja: ['酒精', 'アルコール', 'エタノール', '醸造アルコール'], zh: ['酒精', '食用酒精', '乙醇'], el: ['αλκοόλη', 'οινόπνευμα'], he: ['אלכוהול'] },
  'en:e428': { en: ['gelatin', 'gelatine', 'gelatin powder', 'edible gelatin', 'edible gelatine', 'beef gelatin', 'beef gelatine', 'collagen', 'hydrolysed collagen', 'hydrolyzed collagen', 'collagen peptide', 'collagen peptides', 'collagen casing'], ko: ['젤라틴', '젤라틴분말', '콜라겐', '콜라겐펩타이드'], ja: ['ゼラチン', 'コラーゲン', 'コラーゲンペプチド'], zh: ['明胶', '明膠', '吉利丁', '食用明胶', '胶原蛋白', '膠原蛋白'], ar: ['جيلاتين', 'جيلاتين بقري'], tr: ['jelatin', 'sığır jelatini'], id: ['gelatin', 'gelatin sapi'], ms: ['gelatin', 'gelatin lembu'], de: ['gelatine', 'speisegelatine', 'rindergelatine'], vi: ['gelatin', 'gelatine'], th: ['เจลาติน', 'คอลลาเจน'], ru: ['желатин'], hi: ['जिलेटिन'], nl: ['gelatine', 'rundergelatine'] },
  'en:cheese': { ko: ['치즈', '치즈분말'], ja: ['チーズ', 'ナチュラルチーズ', 'プロセスチーズ'], zh: ['奶酪', '芝士', '乳酪', '干酪', '起司'], id: ['keju'], ms: ['keju'], vi: ['phô mai'], th: ['ชีส', 'เนยแข็ง'], ar: ['جبن', 'جبنة'], tr: ['peynir'], ru: ['сыр'] },
  'en:whey': { ko: ['유청', '유청분말', '유청단백'], ja: ['ホエイ', 'ホエイパウダー', '乳清', '乳清たんぱく', 'ホエイたんぱく', '乳清たん白'], zh: ['乳清', '乳清粉', '乳清蛋白', '乳清蛋白粉'], id: ['whey', 'bubuk whey'], ms: ['whey', 'serbuk whey'], tr: ['peynir altı suyu', 'peynir altı suyu tozu'], ar: ['مصل اللبن', 'مصل الحليب'], ru: ['сыворотка', 'молочная сыворотка'] },
  'en:e422': { ko: ['글리세린', '글리세롤'], ja: ['グリセリン'], zh: ['甘油', '丙三醇'], id: ['gliserin', 'gliserol'], ms: ['gliserin', 'gliserol'], tr: ['gliserin'], ar: ['جليسرين', 'غليسيرين'], en: ['glycerin', 'glycerine', 'glycerol'] },
  'en:e471': { en: ['mono and diglycerides', 'monoglycerides', 'diglycerides', 'monoglyceride', 'mono diglycerides', 'mono and di glycerides', 'mono and diglycerides of fatty acids', 'mono and di glycerides of fatty acids', 'glycerol monostearate', 'distilled monoglycerides', 'glyceryl monostearate', 'fatty acid esters of glycerol', 'glycerin fatty acid ester', 'glycerol esters of fatty acids', 'fatty acids'], ko: ['글리세린지방산에스테르', '모노글리세라이드', '지방산에스테르'], ja: ['グリセリン脂肪酸エステル', 'グリセリンエステル'], zh: ['单双甘油脂肪酸酯', '单甘酯', '单硬脂酸甘油酯', '單雙甘油脂肪酸酯', '脂肪酸甘油酯'] },
  'en:flavouring': { en: ['flavour', 'flavor', 'flavours', 'flavors', 'flavouring', 'flavoring', 'flavourings', 'flavorings', 'aroma', 'aromas', 'artificial flavour', 'artificial flavor', 'artificial flavours', 'artificial flavors', 'natural flavours', 'natural flavors', 'natural flavour', 'natural flavor', 'natural and artificial flavors', 'natural and artificial flavours', 'nature identical flavour', 'nature identical flavouring substances', 'synthetic flavour', 'vanilla flavour', 'vanilla flavor', 'smoke flavour', 'smoke flavor'], ko: ['향료', '합성향료', '천연향료', '착향료', '바닐라향'], ja: ['香料', 'バニラ香料'], zh: ['食用香精', '香精', '食用香料', '食品用香精'], id: ['perisa', 'perisa alami', 'perisa sintetik', 'aroma'], ms: ['perisa', 'perasa', 'perisa tiruan', 'perasa tiruan'], vi: ['hương liệu', 'hương', 'chất tạo hương'], th: ['กลิ่น', 'แต่งกลิ่น', 'วัตถุแต่งกลิ่น'], tr: ['aroma', 'aroma verici', 'doğal aroma verici'], ar: ['نكهة', 'منكهات', 'نكهات', 'نكهة طبيعية'], ru: ['ароматизатор', 'ароматизаторы', 'натуральный ароматизатор'] },
  'en:soy-sauce': { ko: ['간장', '양조간장', '혼합간장'], ja: ['醤油', 'しょうゆ', 'しょう油', '粉末醤油'], zh: ['酱油', '醬油', '生抽', '老抽'], id: ['kecap', 'kecap manis', 'kecap asin'], ms: ['kicap', 'kicap soya'], vi: ['nước tương', 'xì dầu'], th: ['ซีอิ๊ว', 'ซอสถั่วเหลือง'], en: ['soy sauce powder', 'soya sauce powder', 'tamari', 'shoyu', 'dark soy sauce', 'light soy sauce'] },
  'en:e920': { en: ['l cysteine', 'cysteine', 'l cysteine hydrochloride', 'l cystine', 'cystine'], ko: ['l 시스테인', '시스테인'], ja: ['l システイン', 'システイン'], zh: ['l 半胱氨酸', '半胱氨酸', 'l 半胱氨酸盐酸盐'] },
  'en:e627': { en: ['disodium guanylate', 'disodium 5 guanylate', 'sodium guanylate'], ko: ['5 구아닐산이나트륨', '구아닐산이나트륨'], zh: ['5 鸟苷酸二钠', '鸟苷酸二钠'], ja: ['5 グアニル酸二ナトリウム'] },
  'en:e631': { en: ['disodium inosinate', 'disodium 5 inosinate', 'sodium inosinate'], ko: ['5 이노신산이나트륨', '이노신산이나트륨'], zh: ['5 肌苷酸二钠', '肌苷酸二钠'], ja: ['5 イノシン酸二ナトリウム'] },
  'en:e635': { en: ['disodium 5 ribonucleotides', 'disodium 5 ribonucleotide', 'disodium ribonucleotides', "sodium 5 ribonucleotide"], ko: ['5 리보뉴클레오티드이나트륨', '핵산'], zh: ['5 呈味核苷酸二钠', '呈味核苷酸二钠'], ja: ['5 リボヌクレオチド二ナトリウム', '調味料 アミノ酸等 核酸'] },
  'en:e621': { en: ['msg', 'monosodium glutamate', 'monosodium l glutamate', 'sodium glutamate', 'mono sodium glutamate'], ko: ['l 글루탐산나트륨', '글루탐산나트륨', '엠에스지'], ja: ['グルタミン酸ナトリウム', '調味料 アミノ酸', '調味料 アミノ酸等', 'アミノ酸等'], zh: ['谷氨酸钠', '味精', '味素'], id: ['mononatrium glutamat'], ms: ['mononatrium glutamat'], vi: ['bột ngọt', 'mì chính'], th: ['ผงชูรส', 'โมโนโซเดียมกลูตาเมต'] },
  'en:e330': { en: ['citric acid', 'citric acid anhydrous'], ko: ['구연산', '무수구연산'], ja: ['クエン酸'], zh: ['柠檬酸', '檸檬酸'], id: ['asam sitrat'], ms: ['asid sitrik'], vi: ['axit citric', 'acid citric'], th: ['กรดซิตริก', 'กรดมะนาว'], tr: ['sitrik asit'], ar: ['حمض الستريك', 'حامض الستريك'], ru: ['лимонная кислота'] },
  'en:e322': { en: ['lecithin', 'lecithins'], ko: ['레시틴'], ja: ['レシチン'], zh: ['卵磷脂', '磷脂'], id: ['lesitin'], ms: ['lesitin'], vi: ['lecithin'], th: ['เลซิติน'], tr: ['lesitin'], ar: ['ليسيثين'], ru: ['лецитин'] },
  'en:shrimp': { en: ['shrimp', 'shrimps', 'prawn', 'prawns', 'shrimp powder', 'dried shrimp', 'shrimp paste', 'krill'], ko: ['새우', '새우분말', '건새우'], ja: ['えび', 'エビ', '海老', 'えびエキス'], zh: ['虾', '蝦', '虾米', '虾粉'], id: ['udang'], ms: ['udang', 'belacan'], vi: ['tôm'], th: ['กุ้ง'] },
  'en:crab': { ko: ['게살', '꽃게', '게엑기스'], ja: ['かに', 'カニ', '蟹'], zh: ['蟹', '螃蟹', '蟹肉'], en: ['crab', 'crab extract'] },
  'en:squid': { ko: ['오징어'], ja: ['いか', 'イカ', '烏賊'], zh: ['鱿鱼', '魷魚', '墨鱼'], en: ['squid', 'cuttlefish', 'calamari', 'squid ink', 'cuttlefish ink'] },
  'en:shellfish': { en: ['clam', 'clam extract', 'oyster', 'oyster extract', 'oyster sauce', 'mussels', 'scallop', 'scallop extract', 'lobster', 'abalone', 'octopus', 'shellfish extract'], ko: ['조개', '굴소스', '굴엑기스', '홍합', '가리비', '문어', '바지락'], ja: ['貝', '牡蠣', 'かきエキス', 'オイスターソース', 'ホタテエキス', 'ホタテ', 'あさり', 'たこ', '貝エキス'], zh: ['蚝油', '蠔油', '牡蛎', '扇贝', '贝类', '章鱼'] },
  'en:vinegar': { en: ['vinegar', 'vinegar powder', 'distilled vinegar', 'white vinegar', 'malt vinegar', 'rice vinegar', 'brewed vinegar'], ko: ['식초', '양조식초', '발효식초'], ja: ['酢', '醸造酢', '食酢', '米酢', '穀物酢'], zh: ['醋', '食醋', '酿造食醋', '米醋', '陈醋', '白醋'], id: ['cuka'], ms: ['cuka'], vi: ['giấm'], th: ['น้ำส้มสายชู'], tr: ['sirke'], ar: ['خل'] },
  'en:vegetable-oil': { en: ['vegetable oil', 'vegetable oils', 'vegetable fat', 'vegetable fats', 'vegetable shortening', 'hydrogenated vegetable oil', 'hydrogenated vegetable fat', 'refined vegetable oil', 'palm olein', 'vegetable ghee', 'vegetable oil and fat', 'vegetable oils and fats', 'plant oil'], ko: ['식물성유지', '식물성 유지', '식물성오일', '식용유', '팜유', '팜올레인유', '대두유', '옥수수유', '카놀라유', '해바라기유', '야자유', '식물성크림', '정제가공유지', '식물성경화유'], ja: ['植物油脂', '植物油', '食用植物油脂', 'パーム油', '植物性油脂', '大豆油', 'なたね油', '菜種油', 'ごま油', '米油', 'ひまわり油', 'ココアバター'], zh: ['植物油', '精炼植物油', '棕榈油', '大豆油', '食用植物油', '植脂末', '氢化植物油', '菜籽油', '葵花籽油', '玉米油', '可可脂', '代可可脂'], id: ['minyak nabati', 'lemak nabati', 'minyak kelapa sawit', 'minyak sawit'], ms: ['minyak sayuran', 'lemak sayuran', 'minyak kelapa sawit', 'minyak sawit'], vi: ['dầu thực vật', 'dầu cọ', 'dầu đậu nành'], th: ['น้ำมันพืช', 'ไขมันพืช', 'น้ำมันปาล์ม'], tr: ['bitkisel yağ', 'bitkisel yağlar', 'palm yağı', 'ayçiçek yağı'], ar: ['زيت نباتي', 'زيوت نباتية', 'زيت النخيل', 'دهون نباتية'], ru: ['растительное масло', 'пальмовое масло', 'подсолнечное масло'] },
  'en:sugar': { ko: ['설탕', '백설탕', '정백당', '갈색설탕'], ja: ['砂糖', 'グラニュー糖', '粉糖', '三温糖'], zh: ['白砂糖', '糖', '白糖', '冰糖', '红糖'], id: ['gula'], ms: ['gula'], vi: ['đường'], th: ['น้ำตาล', 'น้ำตาลทราย'], tr: ['şeker'], ar: ['سكر'], ru: ['сахар'], en: ['sugar', 'cane sugar', 'white sugar', 'brown sugar', 'icing sugar', 'powdered sugar', 'caster sugar', 'raw sugar', 'invert sugar', 'invert sugar syrup'] },
  'en:salt': { ko: ['소금', '정제소금', '천일염', '식염', '정제염'], ja: ['食塩', '塩'], zh: ['食盐', '食用盐', '食鹽', '盐', '鹽'], id: ['garam'], ms: ['garam'], vi: ['muối'], th: ['เกลือ'], tr: ['tuz'], ar: ['ملح'], ru: ['соль'], en: ['salt', 'sea salt', 'iodised salt', 'iodized salt', 'edible salt'] },
  'en:water': { ko: ['정제수', '물'], ja: ['水'], zh: ['水', '饮用水'], id: ['air'], ms: ['air'], vi: ['nước'], th: ['น้ำ'], tr: ['su'], ar: ['ماء'], ru: ['вода'], en: ['water', 'aqua', 'purified water', 'carbonated water', 'filtered water', 'drinking water'] },
  'en:wheat-flour': { ko: ['소맥분', '밀가루', '밀'], ja: ['小麦粉', '小麦'], zh: ['小麦粉', '小麥粉', '面粉', '麵粉'], id: ['tepung terigu', 'terigu'], ms: ['tepung gandum'], vi: ['bột mì'], th: ['แป้งสาลี'], tr: ['buğday unu', 'un'], ar: ['دقيق القمح', 'طحين'], ru: ['пшеничная мука', 'мука пшеничная'], en: ['wheat flour', 'enriched flour', 'plain flour', 'enriched wheat flour', 'bleached wheat flour', 'unbleached flour', 'all purpose flour', 'whole wheat flour', 'fortified wheat flour', 'flour'] },
  'en:starch': { ko: ['전분', '옥수수전분', '감자전분', '변성전분', '타피오카전분', '소맥전분'], ja: ['でん粉', 'でんぷん', '澱粉', 'コーンスターチ', '加工でん粉', '加工デンプン', '増粘剤 加工でん粉'], zh: ['淀粉', '澱粉', '玉米淀粉', '马铃薯淀粉', '变性淀粉', '木薯淀粉'], en: ['starch', 'modified starch', 'corn starch', 'cornstarch', 'modified corn starch', 'tapioca starch', 'potato starch', 'wheat starch', 'modified food starch', 'modified tapioca starch', 'maltodextrin', 'dextrin'] },
  'en:glucose-syrup': { ko: ['물엿', '포도당', '과당', '액상과당', '올리고당', '덱스트린', '말토덱스트린', '기타과당', '고과당', '결정포도당'], ja: ['水あめ', '水飴', 'ぶどう糖', '果糖ぶどう糖液糖', '果糖', 'デキストリン', '還元水あめ', '麦芽糖', 'オリゴ糖', 'トレハロース', '異性化液糖'], zh: ['麦芽糖浆', '葡萄糖浆', '葡萄糖', '果葡糖浆', '麦芽糊精', '麥芽糊精', '麦芽糖', '低聚糖'], en: ['glucose syrup', 'corn syrup', 'high fructose corn syrup', 'fructose', 'dextrose', 'glucose', 'rice syrup', 'malt syrup', 'fructose syrup', 'glucose fructose syrup', 'golden syrup', 'molasses', 'maple syrup', 'agave syrup', 'sucrose', 'maltose'] },
};

/** The kinds of additive ("emulsifier") in languages the dictionary misses. */
export const CLASS_NAMES = {
  'en:emulsifier': { en: ['emulsifiers', 'emulsifying agent'], ko: ['유화제'], ja: ['乳化剤'], zh: ['乳化剂', '乳化劑'], id: ['pengemulsi'], ms: ['pengemulsi', 'pengelmusi'], vi: ['chất nhũ hóa', 'chất nhũ hoá'], th: ['อิมัลซิไฟเออร์', 'สารอิมัลซิไฟเออร์'], ar: ['مستحلب', 'مستحلبات', 'مواد مستحلبة'], tr: ['emülgatör', 'emülgatörler'], ru: ['эмульгатор', 'эмульгаторы'] },
  'en:colour': { en: ['colours', 'colors', 'colouring', 'coloring', 'food colour', 'food color', 'artificial colour', 'artificial color', 'artificial colors', 'artificial colours', 'natural colour', 'natural color', 'food colouring'], ko: ['착색료', '색소', '식용색소'], ja: ['着色料'], zh: ['着色剂', '著色劑', '色素'], id: ['pewarna'], ms: ['pewarna'], vi: ['màu', 'chất tạo màu', 'phẩm màu'], th: ['สี', 'สีผสมอาหาร'], ar: ['ملون', 'ملونات', 'مادة ملونة'], tr: ['renklendirici'], ru: ['краситель', 'красители'] },
  'en:stabiliser': { en: ['stabilisers', 'stabilizers', 'stabiliser', 'stabilizer'], ko: ['안정제'], ja: ['安定剤'], zh: ['稳定剂', '穩定劑'], id: ['penstabil'], ms: ['penstabil'], vi: ['chất ổn định'], th: ['สารทำให้คงตัว', 'สารคงตัว'], ar: ['مثبت', 'مثبتات'], tr: ['stabilizör'], ru: ['стабилизатор', 'стабилизаторы'] },
  'en:thickener': { en: ['thickeners', 'thickening agent'], ko: ['증점제', '증점안정제'], ja: ['増粘剤', '増粘多糖類', '糊料'], zh: ['增稠剂', '增稠劑'], id: ['pengental'], ms: ['pemekat'], vi: ['chất làm dày'], th: ['สารให้ความข้นเหนียว'], ar: ['مكثف', 'مادة مكثفة'], tr: ['kıvam arttırıcı', 'kıvam artırıcı'], ru: ['загуститель', 'загустители'] },
  'en:gelling-agent': { en: ['gelling agents'], ko: ['겔화제'], ja: ['ゲル化剤'], zh: ['凝胶剂', '胶凝剂'], tr: ['jelleştirici'], ru: ['желирующий агент', 'гелеобразователь'] },
  'en:preservative': { en: ['preservatives'], ko: ['보존료', '합성보존료'], ja: ['保存料'], zh: ['防腐剂', '防腐劑'], id: ['pengawet'], ms: ['pengawet'], vi: ['chất bảo quản'], th: ['วัตถุกันเสีย'], ar: ['مادة حافظة', 'مواد حافظة'], tr: ['koruyucu'], ru: ['консервант', 'консерванты'] },
  'en:sweetener': { en: ['sweeteners', 'artificial sweetener', 'artificial sweeteners'], ko: ['감미료', '합성감미료'], ja: ['甘味料'], zh: ['甜味剂', '甜味劑'], id: ['pemanis', 'pemanis buatan'], ms: ['pemanis'], vi: ['chất tạo ngọt'], th: ['สารให้ความหวาน'], ar: ['محلي', 'محليات'], tr: ['tatlandırıcı'], ru: ['подсластитель', 'подсластители'] },
  'en:acidity-regulator': { en: ['acidity regulators', 'acid regulator', 'acidity regulator', 'acidulant', 'acidulants'], ko: ['산도조절제', '산미료'], ja: ['酸味料', 'ph調整剤'], zh: ['酸度调节剂', '酸度調節劑', '酸味剂'], id: ['pengatur keasaman'], ms: ['pengawal asid', 'pengatur keasidan'], vi: ['chất điều chỉnh độ axit', 'chất điều chỉnh độ acid'], th: ['สารควบคุมความเป็นกรด', 'สารควบคุมความเป็นกรดด่าง'], ar: ['منظم حموضة', 'منظم الحموضة'], tr: ['asitlik düzenleyici'], ru: ['регулятор кислотности', 'регуляторы кислотности'] },
  'en:raising-agent': { en: ['raising agents', 'leavening agent', 'leavening agents', 'leavening'], ko: ['팽창제', '합성팽창제'], ja: ['膨張剤', '膨脹剤', 'ベーキングパウダー'], zh: ['膨松剂', '膨鬆劑'], id: ['pengembang'], ms: ['penaik', 'agen penaik'], vi: ['chất tạo xốp', 'bột nở'], th: ['สารช่วยให้ฟู', 'ผงฟู'], ar: ['عامل رفع', 'مواد رافعة'], tr: ['kabartıcı', 'kabartıcılar'], ru: ['разрыхлитель', 'разрыхлители'] },
  'en:antioxidant': { en: ['antioxidants'], ko: ['산화방지제'], ja: ['酸化防止剤'], zh: ['抗氧化剂', '抗氧化劑'], id: ['antioksidan'], ms: ['antioksida', 'antioksidan'], vi: ['chất chống oxy hóa'], th: ['สารกันหืน'], ar: ['مضاد أكسدة', 'مضاد للأكسدة'], tr: ['antioksidan'], ru: ['антиокислитель', 'антиокислители'] },
  'en:flavour-enhancer': { en: ['flavour enhancers', 'flavor enhancers', 'flavor enhancer'], ko: ['향미증진제', '조미료'], ja: ['調味料'], zh: ['增味剂', '增味劑', '鲜味剂'], id: ['penguat rasa'], ms: ['penambah perisa'], vi: ['chất điều vị'], th: ['วัตถุปรุงแต่งรสอาหาร'], ar: ['محسن نكهة', 'معزز نكهة'], tr: ['aroma arttırıcı'], ru: ['усилитель вкуса', 'усилитель вкуса и аромата'] },
};

/** Wrong or misleading synonyms in the food dictionary. */
export const DROP_NAMES = [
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
