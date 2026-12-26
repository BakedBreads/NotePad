// Words on a label that say what an ingredient is made from: "fish gelatine",
// "emulsifier (soy)", "turkey ham". They can settle a doubt or raise one.
import { normalize, fold, hasNoSpaces } from './words.js';

const WORDS = {
  plant: `vegetable vegetables veg vegetal plant plants plant-based soy soya soybean soybeans soja sunflower palm rapeseed canola colza coconut
    corn maize cottonseed olive potato tapioca wheat végétal végétale végétales végétaux tournesol pflanzlich pflanzliche pflanzlichen
    pflanzlicher pflanzliches pflanzlichem sonnenblumen raps vegetales girasol vegetale vegetali girasole plantaardig plantaardige zonnebloem
    vegetabilisk vegetabiliska vegetabilske vegetabilskt solros solsikke kasviperäinen kasviperäinen auringonkukka roślinny roślinne
    roślinnego roślinna roślinnych słonecznik rostlinný rostlinné rostlinného rastlinný rastlinné rastlinného növényi napraforgó
    vegetală biljni biljno biljnog biljna растительный растительного растительное растительные рослинний рослинного растителен
    растителни растителна подсолнечный φυτικό φυτικά φυτικής φυτική bitkisel نباتي نباتية nabati kedelai sawit sayuran`,
  microbe: `microbial microbe microbes fermentation fungal bacterial yeast microbien microbienne mikrobiell mikrobielles mikrobielle
    microbiano microbico microbieel микробный микробиальный`,
  synthetic: `synthetic synthetique synthétique synthetisch synthetische sintetico sintetica sintético sintética syntetisk syntetyczny синтетический`,
  fish: `fish salmon tilapia tuna marine poisson fisch pescado pesce peixe vis fisk kala ryba rybí rybia рыба рыбный balık سمك ikan
    thon saumon morue cabillaud maquereau truite lachs thunfisch kabeljau forelle atún salmón merluza bacalao trucha atum salmão bacalhau pescada truta
    tonno salmone merluzzo trota tonijn zalm kabeljauw forel lax torsk laks hake haddock trout mackerel łosoś tuńczyk dorsz`,
  egg: `egg eggs oeuf œuf ei eier huevo uovo uova ovo ägg æg egg muna jajo jaja vejce vajce tojás ou jaje яйцо яичный yumurta بيض telur`,
  halal: `halal halaal helal حلال халяль халал zabiha zabihah`,
  vegan: `vegan vegane veganer veganes vegano vegana végane végétalien végétalienne vegaani vegaaninen veganistisch vegansk wegański веганский веган`,
  vegetarian: `vegetarian vegetarisch vegetarische végétarien végétarienne vegetariano vegetariana vegetarisk wegetariański вегетарианский veggie`,
  animal: `animal animals bovine animale animales animaux tierisch tierische tierischen tierischer tierisches dierlijk dierlijke animalisk
    animaliska zwierzęcy zwierzęcego zwierzęce živočišný živočišného živočíšny állati životinjski životinjska животный животного животные
    животински ζωικό ζωικής hayvansal حيواني حيوانية hewani haiwan`,
  othermeat: `turkey beef chicken lamb mutton duck veal goat goose ostrich poultry venison dinde boeuf bœuf poulet volaille canard agneau veau
    puten pute rind rinder hähnchen huhn geflügel kalb lamm ente pollo pavo ternera vacuno cordero pato tacchino manzo bovino vitello agnello
    frango vaca novilho kip kalkoen rund runder kalkon nöt nötkött kyckling kylling okse oksekød kalkun nauta kana kalkkuna indyk indyka
    wołowina wołowy wołowe drobiowy drobiowe kurczak kurczaka krůta krůtí kuře kuřecí hovězí morčacie kuracie hovädzie pulyka csirke marha
    curcan pui vită junetina piletina puretina говядина говяжий говяжье курица куриный индейка баранина пилешко говеждо телешко яловичина
    курятина kurczaka kurcząt indyka indycze wołowiny wołowa drobiowa drobiu cielęcina galinha faisão borrego hindi dana sığır tavuk kuzu بقري دجاج غنم sapi ayam lembu kambing`,
};

// Vietnamese tone marks carry the meaning, so these must match exactly:
// "cá" is fish, "ca." is "about".
const EXACT = { fish: 'cá', egg: 'trứng', othermeat: 'bò gà vịt' };

const PARTS = {
  plant: ['植物', '大豆', 'ひまわり', 'ヒマワリ', 'パーム', '葵花', '棕榈', '椰子', '玉米', '식물', '대두', '해바라기', '팜유', '콩', 'พืช', 'ถั่วเหลือง'],
  microbe: ['微生物', '発酵由来', '미생물'],
  synthetic: ['合成', '합성'],
  fish: ['魚', '鱼', '생선', '어류', '어피', '피쉬', 'フィッシュ', 'ปลา'],
  egg: ['卵', '蛋黄', '계란', '난황', 'ไข่'],
  halal: ['할랄', 'ハラール', 'ハラル', '清真', 'ฮาลาล'],
  vegan: ['비건', 'ヴィーガン', 'ビーガン', '纯素', '純素', 'วีแกน'],
  vegetarian: ['ベジタリアン', '素食', '채식'],
  animal: ['動物', '动物', '동물', 'สัตว์'],
  othermeat: ['牛', '鶏', '鸡', '雞', '羊', '鴨', '鸭', '七面鳥', '火鸡', '火雞', '소고기', '쇠고기', '닭', '치킨', '오리', '칠면조', 'ไก่', 'วัว', 'เป็ด'],
};

// "Not from animals", said in one phrase.
const NOT_ANIMAL = /\b(non|not of|not from|no|free from|without)( any)? animals?( origin)?\b|\banimal free\b/g;
// "non-halal", "not suitable for vegans": the word settles nothing.
const DENIED = /\b(?:non|not|no|nicht|niet|inte|ikke|unsuitable|free from|without|nie|не)(?: suitable)?(?: for)? (?:halal|vegans?|vegetarians?|végétariens?|végans?|vegetable|vegetal|plant|fish|microbial|synthetic)\b/g;
const PLANT_PHRASES = /\b(đậu nành|thực vật|floarea soarelui)\b/;

const index = new Map();
function add(source, key) {
  if (!index.has(key)) index.set(key, new Set());
  index.get(key).add(source);
}
for (const [source, words] of Object.entries(WORDS)) {
  for (const word of words.split(/\s+/)) {
    add(source, normalize(word));
    add(source, fold(normalize(word)));
  }
}
for (const [source, words] of Object.entries(EXACT)) for (const word of words.split(' ')) add(source, normalize(word));

/** The set of sources a piece of label text names. */
export function sourcesIn(text) {
  let phrase = normalize(text);
  const found = new Set();
  if (NOT_ANIMAL.test(phrase)) {
    found.add('microbe');
    phrase = phrase.replace(NOT_ANIMAL, ' ');
  }
  NOT_ANIMAL.lastIndex = 0;
  phrase = phrase.replace(DENIED, ' ');
  if (/\bplant based\b/.test(phrase) || PLANT_PHRASES.test(phrase)) found.add('plant');
  for (const word of phrase.split(' ')) {
    for (const source of index.get(word) ?? []) found.add(source);
  }
  if (hasNoSpaces(phrase)) {
    for (const [source, parts] of Object.entries(PARTS)) if (parts.some((part) => phrase.includes(part))) found.add(source);
  }
  return found;
}
