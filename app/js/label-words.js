// Words on food packs that are not ingredients.
import { normalize } from './words.js';

const words = (text) => text.trim().split(/\s+/);

// Words that describe an ingredient without changing what it is. A word that
// could hide something ("sauce", "extract", "fermented") does not belong here.
export const FILLERS = new Set([
  // English
  ...words(`and or with without from of in the a an as for to by on at per plus contains containing contain content including include includes incl added
    adds other others natural naturally organic bio fresh freshly dried dry dehydrated powder powdered powders ground whole wholegrain refined unrefined raw
    roasted toasted baked cooked precooked boiled steamed blanched smoked salted unsalted lightly sweetened unsweetened concentrated concentrate
    reconstituted rehydrated pasteurised pasteurized homogenised homogenized sterilised sterilized uht frozen chopped diced sliced crushed grated shredded
    pieces piece chunks bits flakes flaked granules granulated crystals crystalline kernels kernel pure premium quality selected extra virgin cold pressed
    partially partly fully fractionated modified enriched fortified reduced low high light non gmo certified sustainable fairtrade fair trade rainforest
    alliance rspo origin eu uk usa product products ingredient ingredients less than more minimum min maximum max approx approximately total solids food
    grade edible variable varying proportion proportions one following may be used either both based made using filling topping coating base ready use
    first second quality free range cage barn farmed wild caught hand picked sun ripened ripe unripe red green yellow white black brown dark light golden
    pink purple blue orange large small medium fine finely coarse coarsely thick thin soft hard semi skimmed full half part parts mixed mix assorted
    traditional authentic original classic real genuine finest best choice classified class type style variety varieties local imported
    percent percentage pct weight w wt vol g kg mg ml l oz lb iu vitamin vitamins mineral minerals source this that is are it its contains
    inside outside also not all any each which where agent agents additive additives colour color coloured colored alkali processed treated
    stabilised stabilized instant quick double single triple concentrated drops chips nibs shell shells skin peel peeled seedless pitted stoned
    shelled hulled husked grilled fried hydrogenated interesterified pre di tri mono hen hens preserve freshness protect maintain guaranteed
    unbleached bleached pregelatinized pregelatinised hydrolysed hydrolyzed deodorised deodorized winterized micronized agglomerated spray`),
  // Countries that follow an ingredient in brackets
  ...words(`australia australian brazil brazilian canada canadian china chinese france french germany german india indian indonesia indonesian ireland irish
    italy italian japan japanese korea korean malaysia malaysian mexico mexican netherlands dutch norway norwegian poland polish portugal portuguese
    scotland scottish singapore spain spanish sweden swedish thailand thai turkey's ukraine vietnam vietnamese zealand new america american england english
    britain british european europe asia asian africa african ghana ivory coast ecuador peru chile argentina`),
  // French
  ...words(`et ou de du des la le les l d un une a à au aux en avec par sur pour sans poudre concentré concentrée concentrés biologique biologiques bio entier entière
    entiers frais fraîche séché séchée déshydraté déshydratée déshydratés pasteurisé pasteurisée origine ue contient dont issu issus issue agriculture équitable moulu moulue grillé
    grillée broyé râpé fumé fumée fumés écrémé demi naturel naturelle naturels réhydraté raffiné teneur minimum total france non hydrogéné hydrogénée partiellement totalement blanc
    blanche rouge noir noire vert jaune guérande concentrées entières déshydratées séchées grillés grillées décortiqué décortiquée décortiqués décortiquées cru crue crus crues cuit cuite
    cuits cuites précuit précuits réhydratés tranches rondelles copeaux filet filets queue queues arête arêtes hydrogénées fumées français française françaises qualité supérieure ingrédients morceaux`),
  // German
  ...words(`und oder aus mit von vom zum in im der die das den dem des ein eine einer einem pulver konzentrat getrocknet getrocknete getrockneter getrocknetes gemahlen gemahlene geröstet
    geröstete gerösteter frisch frische frischer frisches bio ganze ganz ganzes gehärtet gehärtetes teilweise raffiniert raffiniertes entölt entrahmt fettarm natürlich natürliches natürliche
    herkunft enthält mindestens gesamt stark schwach geräuchert geräucherte unter verwendung aus kontrolliert biologischem anbau eu nicht hell dunkel fein grob ungehärtet
    pasteurisiert`),
  // Spanish and Portuguese
  ...words(`y o u e de del la el los las en con por para polvo concentrado concentrada ecológico ecológica orgánico orgánica fresco fresca contiene origen natural naturales entero entera
    pasteurizado pasteurizada deshidratado deshidratada refinado refinada parcialmente hidrogenado hidrogenada mínimo cocido cocida ahumado ahumada molido molida desnatada desnatado semi blanco blanca
    do da dos das em com pó origem contém integral moído moída desidratado desidratada desnatado refinado`),
  // Italian
  ...words(`e o ed di del della dello dei delle degli da dal dalla in con per polvere concentrato concentrata biologico biologica fresco fresca contiene origine intero intera pastorizzato
    pastorizzata disidratato disidratata raffinato naturale naturali minimo cotto cotta affumicato affumicata macinato scremato magro magra magri magre scremata ue italia parzialmente bianca bianco gialla giallo`),
  // Dutch and Nordic
  ...words(`en of van met uit in op poeder biologisch biologische gedroogd gedroogde gemalen vers verse geheel gedeeltelijk gehard volle magere natuurlijk natuurlijke oorsprong bevat
    och eller av från med i på pulver ekologisk ekologiskt torkad torkade malen färsk naturlig naturliga innehåller rökt og af fra økologisk tørret tørrede malet frisk naturlig røget
    ja tai jauhe kuivattu luomu tuore savustettu`),
  // Polish, Czech, Hungarian, Romanian, Turkish, Russian, Indonesian, Vietnamese
  ...words(`i lub z ze w na proszek proszku suszony suszona suszone mielony naturalny naturalne wędzony a nebo ze v prášek sušený sušené mletý és vagy por szárított füstölt természetes
    și sau din cu praf uscat naturale ve veya ile toz tozu doğal kurutulmuş и или из с в порошок сушеный сушёный натуральный молотый dan atau dari dengan bubuk serbuk kering alami asli
    và hoặc từ bột khô tự nhiên`),
].map(normalize).filter(Boolean));

// Of those, the ones that mean nothing at all by themselves. Any other filler
// standing alone ("filling", "coating") is an ingredient we do not know.
export const NOISE = new Set(words(`and or with without from of in the a an as for to by on at per plus contains containing contain content including include includes incl
  added adds other others organic bio certified sustainable fairtrade fair trade rainforest alliance rspo origin eu uk usa product products ingredient ingredients less than more minimum
  min maximum max approx approximately total variable varying proportion proportions one following may be used either both percent percentage pct weight w wt vol g kg mg ml l oz lb iu this that
  is are it its also not all any each which where non gmo imported local fresh natural quality
  australia australian brazil brazilian canada canadian china chinese france french germany german india indian indonesia indonesian ireland irish italy italian japan japanese korea korean
  malaysia malaysian mexico mexican netherlands dutch norway norwegian poland polish portugal portuguese scotland scottish singapore spain spanish sweden swedish thailand thai ukraine vietnam
  vietnamese zealand new america american england english britain british europe european asia asian africa african ghana ivory coast ecuador peru chile argentina
  et ou de du des la le les d une à au aux en avec par sur pour origine ue issu issus agriculture biologique biologiques und oder aus mit von vom im der die das den dem ein eine herkunft enthält
  y o u e del el los las con por para ecológico orgánico origen ed di della dei delle da dal biologico origine ue van met uit och eller av från og af fra ja tai i lub z ze w nebo és vagy și sau din cu
  ve veya ile и или из с в dan atau dari và hoặc từ`).map(normalize));

// The same for scripts without spaces.
// "산" also means acid in Korean, so only real places count as an origin.
const KOREAN_ORIGIN = '(?:국내|국|외국|수입|미국|호주|중국|일본|태국|베트남|인도|인도네시아|말레이시아|필리핀|러시아|캐나다|브라질|칠레|페루|스페인|이탈리아|프랑스|독일|영국|네덜란드|덴마크|벨기에|노르웨이|스웨덴|폴란드|우크라이나|뉴질랜드|터키|튀르키예|대만|멕시코|아르헨티나|에콰도르|유럽|eu)산';
const JAPANESE_ORIGIN = '(?:国|国内|[\\u30a1-\\u30fc]{2,9}|北海道|中国|米国|韓国|豪州|台湾)産';
export const JOINED_NOISE = new RegExp(`${KOREAN_ORIGIN}|${JAPANESE_ORIGIN}|함유|함량|이상|및|国内製造|製造|遺伝子組換えでない|分別生産流通管理済み|由来|等|含有|进口|国产|添加量|จาก|และ`, 'gu');
export const JOINED_FILLERS = new RegExp([
  // Korean
  '분말', '엑기스', '추출물', '추출액', '추출분말', '농축액', '농축', '퓨레', '페이스트', '혼합', '정제', '볶음', '건조', '냉동', '가공품', '가공', '함유', '함량', '천연', '유기농', '무첨가', '원료', '고형분', '이상',
  KOREAN_ORIGIN, '파우더', '조각', '및', '등', '의', '빵',
  // Japanese
  'パウダー', 'エキス', 'ペースト', '粉末', '濃縮', JAPANESE_ORIGIN, '国内製造', '製造', '遺伝子組換えでない', '分別生産流通管理済み', '一部に', 'を含む', '含む', '由来', '乾燥', '加工品', '有機', '天然', '混合', '等', 'の', '色素', '風', '粉',
  // Chinese
  '提取物', '浓缩', '濃縮', '粉', '颗粒', '含有', '含', '进口', '国产', '添加量', '食用', '有机', '天然', '干', '制品', '调味', '复合', '精制', '精炼', '的', '和', '及', '或',
  // Thai
  'ผง', 'สกัด', 'อบแห้ง', 'จาก', 'และ', 'หรือ',
].join('|'), 'gu');

// "Ingredients:" in the languages found on packs.
export const HEADING = /(?:^|[\s.;])(?:ingredients?(?: list)?|ingr[ée]dients?|ingrediant|zutaten(?:verzeichnis)?|ingredienti|ingredientes|ingredi[ëe]nten|ingredienser|ainekset|ainesosat|sk[łl]adniki|slo[žz]en[íi]|zlo[žz]enie|[öo]sszetev[őo]k|ingrediente|sastojci|sestavine|koostis(?:osad)?|sud[ėe]tis|sast[āa]vda[ļl]as|съставки|състав|состав|склад|συστατικ[άα]|i[çc]indekiler|المكونات|مكونات|komposisi|bahan-bahan|bahan|ramuan|th[àa]nh ph[ầa]n|ส่วนประกอบ(?:ที่สำคัญ)?|原材料名?|配料表?|原料|成分|원재료명(?:\s*및\s*함량)?|원재료)\s*[:：]\s*|^\s*(?:원재료명(?:\s*및\s*함량)?|原材料名|配料表?|ingredients?)\s+/iu;

// "Contains 2% or less of:" on American packs introduces more ingredients.
export const LESS_THAN = /(?:contains?\s+)?(?:less than|up to)\s+\d+(?:\.\d+)?\s*%\s*(?:or less\s*)?(?:of)?(?:\s+(?:each|one or more))?(?:\s+of)?(?:\s+the following)?\s*:?|contains?\s+\d+(?:\.\d+)?\s*%\s*or less\s*(?:of)?(?:\s+the following)?\s*:?/gi;

// Sentences on a pack that are not part of the list. The checker sets them aside
// one at a time and still searches them for pork and alcohol.
const MAYBE = 'may (?:also )?contain|possible traces|traces? of|made in a|produced (?:in|on)|manufactured (?:in|on)|peut contenir|traces? (?:de|éventuelles|possibles)|kann (?:auch )?(?:spuren|enthalten)|puede contener|può contenere|pode conter|kan (?:sporen|spår|spor)|může obsahovat|może zawierać|μπορεί να περιέχει|может содержать|içerebilir|mungkin mengandung|có thể chứa|이 제품은|본 제품은|本製品|本品';
const ASIDE = 'contains\\s*:|enthält\\s*:|contient\\s*:|allerg(?:y|en|ens|ie|ène|eni|enos)\\b|for allergens|store in|storage|keep (?:cool|refrigerated|frozen|in|out)|once opened|after opening|consume within|shake well|serving suggestion|best before|use by|nutrition|net (?:weight|wt)|manufactured by|produced by|packed (?:in|by)|distributed by|imported by|product of|suitable for|(?:our |these |this )?products? do(?:es)? not|do(?:es)? not contain|none of our|ne contient (?:pas|aucun)|ne contiennent (?:pas|aucun)|enthält kein|enthalten kein|beinhalte[nt] kein|no contienen?|non contiene|bevat geen|não contém|nie zawiera|à conserver|알레르기|致敏|过敏原|過敏原';
// The warning Europe requires next to some colours: "may have an adverse effect on activity and attention in children".
const COLOUR_WARNING = "may have an? adverse effect|peu(?:t|vent) avoir des effets|k(?:ann|önnen) (?:die )?aktivität|pued(?:e|en) tener efectos|(?:può|possono) influire|k(?:an|unnen) de activiteit|(?:może|mogą) mieć szkodliwy|pode(?:m)? causar efeitos|kan (?:ha|have) (?:en )?negativ|voi(?:vat)? vaikuttaa haitallisesti|(?:může|mohou) nepříznivě|(?:môže|môžu) mať nepriaznivý|poate afecta|pot afecta|може да има неблагоприятен|μπορεί να έχει ανεπιθύμητες|(?:može|mogu) imati negativan";
export const NOT_INGREDIENTS = new RegExp(`(?:^|[.;,\\n•\\s(])\\s*(?:${MAYBE}|${ASIDE}|${COLOUR_WARNING})`, 'giu');

/** An allergy note that runs on into more ingredients, because a full stop is missing. */
export const RUNS_ON = /\b(?:sugar|salt|water|oil|syrup|starch|gelatine?|emulsifiers?|colou?rs?|flavou?r\w*|preservatives?|citric acid|e\s?\d{3}|zucker|salz|wasser|sucre|sel|eau|az[úu]car|agua|zucchero|acqua|[şs]eker|tuz|gula|garam)\b|설탕|소금|정제수|砂糖|食塩|白砂糖|食用盐|сахар|соль/iu;

/**
 * Everyday words, places and names that can also mean a drink. "Madeira" is wood
 * in Portuguese, "lager" is storage in German, "cin" starts popcorn in Turkish.
 * They only count when they are the whole ingredient.
 */
export const ONLY_ALONE = new Set(['ale', 'port', 'madeira', 'madera', 'lager', 'spirits', 'scotch', 'stout', 'mead', 'marc', 'cava', 'copa', 'cin', 'soju', 'spec', 'plasma']);

/** "May contain" and "made in the same factory as": a small doubt, not an ingredient. */
export const ONLY_NEARBY = new RegExp(`${MAYBE}|\\btraces?\\b|same (?:facility|factory|line|equipment|site|place)|\\b(?:facility|factory|equipment)\\b|also (?:processes|handles|produces|makes)|같은 (?:제조)?시설|同じ(?:工場|設備)|同一(?:生产线|工厂)`, 'iu');

/** The pack says outright that something is in it. */
export const SAYS_CONTAINS = /\bcontain(?:s|ing)?\b|enthält|contient|contiene|contém|bevat|innehåller|indeholder|zawiera|obsahuje|содержит|περιέχει|içerir|mengandung|함유|含有|含む/iu;
