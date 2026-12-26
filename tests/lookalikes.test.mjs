// Harmless phrases that were once called haram, and dangerous ones that must
// stay haram. Nearly all come from 141,000 real products (Open Food Facts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, verdict } from '../app/js/engine.js';

const engine = createEngine(JSON.parse(readFileSync(new URL('../app/data/ingredients.json', import.meta.url), 'utf8')));
const statusOf = (text, lang) => verdict(engine.judgeText(text, lang), { complete: true }).verdict;
const wrong = (table, isWrong) => Object.entries(table).flatMap(([lang, list]) => list.map((text) => [`${lang}: ${text}`, statusOf(text, lang)]).filter(([, status]) => isWrong(status)));

test('harmless phrases are not haram', () => {
  assert.deepEqual(wrong({
    en: ['tiger prawns', 'black tiger shrimp', 'tiger nuts', 'tiger nut flour', 'lions mane mushroom powder', 'monkey nuts', 'snake beans', 'snake fruit', 'snake head fish', 'gummy bears', 'bear garlic', 'hog plum', 'crackling candy',
      'maraschino cherries', 'maraschino cherry', 'blue curacao syrup', 'campari tomatoes', 'wine yeast', 'champagne mango', 'garam marsala', 'wine grape', 'scotch bonnet', 'scotch beef pgi', 'madeira sponge',
      'imitation bacon bits', 'imitation bacon bits (textured soy flour, canola oil, salt)', 'soy bacon', 'rose', 'rose extract', 'dried rose bud', 'rose bark extract', 'colors added (rose: organic black carrot juice concentrate)',
      'organic red wine vinegar', 'sherry wine vinegar', 'brandy vinegar', 'champagne wine vinegar', 'grande champagne wine vinegar', 'blood orange juice from concentrate', 'organic blood orange juice from concentrate',
      'vanilla bean specks', 'natural vanilla flavor with specks', 'organic vanilla specks', 'milk chocolate liquor', 'chocolate liqueur processed with alkali', 'vi', 'sea', 'ron', 'cin', 'bourbon vanilla beans', 'natural vanilla flavor bourbon',
      'this product contains ingredients that may affect blood pressure', 'contains nature-identical flavouring substance rum', 'artificial flavor tequila', 'alcohol-free chardonnay wine', 'de-alcoholised concentrated white wine',
      'Our products do not contain any alcohol or pork-based ingredients', 'None of our products contain lard', 'Do not drink alcoholic beverages while taking this product', 'non-alcoholic drink', "tiger's blood flavor", 'mini crocodile', 'does not contain pork', 'chicken bratwurst', 'turkey kielbasa', 'white vinegar powder', 'distilled white vinegar powder', 'chardonnay wine vinegar powder', 'sherry vinegar powder', 'gummy pigs', 'aloe vera', 'vera', 'helps to produce red blood cells', 'capillary and blood vessel integrity', 'crossing the blood brain barrier', 'chicken luncheon meat', 'luncheon meat', 'chocolate salami', 'port salut cheese'],
    es: ['lomos de merluza', 'lomo de atún', 'lomos de salmón', 'lomo', 'licor de cacao', 'licor de chocolate', 'queso magro', 'estabilizantes (goma arábiga y éster de glicerol de colofonia de madera)', 'saborizante artificial de jerez', 'vinagre de vino'],
    pt: ['lombo de salmão', 'lombos de bacalhau', 'licor de cacau', 'fiambre de peru', 'leite pasteurizado magro', 'iogurte magro', 'cacau em pó magro', 'queijo quark magro', 'fumado com madeira de faia', 'chouriço de frango'],
    fr: ['carrés de chocolat', "carré d'agneau", 'carré', 'liqueur de cacao', 'liqueur de chocolat', 'rillettes de thon', 'rillettes de saumon', 'marc de pomme déshydraté', 'marc de café', "ventrèche de thon albacore à l'huile d'olive", 'baie rose', 'purée de goyave rose', 'fleur de rose', 'haricots rosés',
      'du saumon kéta et/ou rose du pacifique (poisson)', 'poudre de biscuits roses de reims', 'pêché en ane', 'vanille de bourbon', "vinaigres de vin et d'alcool", "vinaigre d'alcool et de vin blanc", 'vinaigre de brandy', 'vinaigre balsamique de vin blanc',
      'bacon de dinde (viande de dinde, sel et épices)', 'saucisson de poulet', 'saucisson de dinde', 'andouillette de volaille', 'Vin rouge désalcoolisé', 'ale de blé', 'ne contient pas de porc', "le fer contribue à la formation normale de globules rouges et d'hémoglobine"],
    it: ['salame di cioccolato', 'peperoni', 'yogurt greco magro', 'cacao magro', 'lievito di birra', 'salame di tacchino', 'mortadella di pollo'],
    de: ['Pepperoni', 'Wein-Branntweinessig', 'Bourbon Ville Vanille', 'kühl und trocken lager', 'Geflügel-Bratwurst', 'Puten-Leberkäse', 'Rinder-Krakauer', 'Butterschmalz', 'enthält kein Schweinefleisch', 'unsere Produkte enthalten kein Schmalz', 'Unsere Produkte beinhalten kein Schwein', 'Blut Orangensaft', 'Wien', 'Branntwein- und Weißweinessig', 'natürliches Kirsch - aroma'],
    tr: ['cin mısırı', 'cin darı', 'bira mayası', 'şarap sirkesi', 'rom aroması', 'ham ayçiçek yağı', 'domuz eti içermez', 'ürünlerimiz domuzdan elde edilen katkı maddesi içermez'], ca: ['vinagre de vi (sulfits)'], sk: ['nealkoholické pivo'],  hr: ['feferoni', 'sadrže soju'], lv: ['satur soju'], fi: ['pepperoni'],
    sv: ['rom', 'rom från stenbit', 'karré av lamm'], da: ['flere slags frø'], pl: ['polędwiczki z kurczaka', 'kiełbasa z kurczaka', 'kabanosy z indyka'],
    vi: ['chất rắn sữa không béo', 'chất rắn', 'xem chi tiết trên bao bì', 'giấm rượu', 'men bia'], zh: ['蛇果', '不含猪肉', '含麩質的穀物', '本產品含有麩質的穀類'], ja: ['リジン', 'ヒスチジン', 'ヘスペリジン', 'ジンジャーエキス', '100グラム', 'ラムネ'], uz: ["Gluten ham bo'lishi mumkin"], el: ['μπύρα χωρίς αλκοόλ'], ar: ['خال من لحم الخنزير و منتجاته'],
    nl: ['draagt bij aan de instandhouding van een normaal cholesterolgehalte in het bloed', 'kipbraadworst', 'bevat geen varkensvlees'],
  }, (status) => status === 'haram'), []);
});

test('the real thing stays haram', () => {
  assert.deepEqual(wrong({
    en: ['armagnac', 'port', 'madeira', 'ale', 'lager', 'spirits', 'mead', 'rosé wine', 'salted sake', 'salted vodka', 'sherry cooking wine', 'marsala wine sauce', 'white wine spices', 'rum raisins', 'beer batter', 'bourbon', 'bourbon whiskey', 'natural flavor and bourbon whiskey',
      'smoked kielbasa', 'andouille sausage', 'bratwurst', 'in natural hog casing', 'pig protein', 'smoked bacon', 'smoke flavoured bacon', 'uncured bacon', 'pork and beef', 'sausage made with pork and chicken', 'ham and turkey', 'pig skin', '<span class="allergen">pork</span>',
      'crocodile meat', 'alligator meat', 'snake meat', 'pork blood', 'dried blood', 'Contains pork', 'chocolate with cherry liqueur', 'no nitrates added bacon', 'Vinegar · Brandy · Salt', 'white wine and vinegar', 'pork raised without antibiotics', 'spray dried animal blood cells', 'Turkey, paprika, packed into a natural pork casing.', 'Chicken, salt. Packed in pork casing', 'Bacon (cured with water, salt, sodium nitrite) beef, pepper', 'ale (contains barley)', 'alcoholic beverage'],
    fr: ['vin rosé', 'marc de bourgogne', 'marc de champagne', 'eau de vie', 'couenne', 'saucisses de toulouse', 'saucisson', 'porto', 'madère', 'vin blanc (raisins)', 'raisins macérés au rhum', 'boudin noir', 'viande de porc et dinde', 'bacon', 'andouillette', "viande d'âne", 'Crème (lait) · Vinaigre · Brandy · Sel', 'vinaigre vin blanc sel', 'boisson alcoolisée soju saveur prune', 'levure Jambon out et ALLERGENES PRESENTS DANS LUSINE SOJA'],
    de: ['Weinbrand', 'Schwarten', 'Eierlikör', 'Kirschwasser', 'Bratwurst', 'Leberkäse', 'Weißwein (enthält Sulfite)', 'Speck', 'Kochschinken'], it: ['carne suina', 'salame', 'mortadella', 'coppa', 'cotenna', 'vino bianco', 'pancetta di suino', 'CARNE DI POLLO 7% PANCETTA DI SUINO 5%'],
    es: ['magro de cerdo', 'lomo de cerdo', 'lomo embuchado', 'jamón serrano', 'vino tinto', 'ron', 'butifarra', 'jerez'], pt: ['lombo de porco', 'presunto', 'chouriço', 'couratos', 'vinho branco'],
    sv: ['fläskkarré', 'gris', 'skinka', 'vin'], pl: ['kiełbasa', 'boczek wędzony', 'słonina', 'spirytus', 'Wyprodukowano w Polsce, mięso wieprzowe z UE'], hu: ['szalonna', 'bor'], fi: ['silava', 'kinkku', 'valkoviini'], tr: ['cin', 'domuz jambonu', 'bira'], da: ['grisekød', 'rom'],
    ko: ['돼지고기', '소주', '베이컨'], ja: ['ベーコン', '豚肉', '清酒', 'ロースハム', '生ハム', 'ハムカツ', 'ドライジン'], zh: ['猪肉', '料酒', '午餐肉'], vi: ['thịt heo', 'mỡ heo', 'rượu trắng', 'huyết heo'], ru: ['сало', 'свинина', 'коньяк'], bg: ['сланина'], hr: ['slanina', 'pršut'], nl: ['spek', 'varkensvlees', 'rode wijn'],
  }, (status) => status !== 'haram'), []);
});
