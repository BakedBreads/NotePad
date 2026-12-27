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
    cultured expeller evaporated extractive extractives extract extracts oleoresin textured degerminated degermed milled parboiled cured encapsulated buffered purified
    isolated isolate resistant inactive inactivated deactivated skim nonfat lowfat lean defatted aged minced rasped burnt caramelized caramelised browned steel cut rolled prepared
    boneless skinless anhydrous monohydrate dihydrate desiccated degummed select sectors segments halves strips juice juices puree pulp paste liquid well spring alkalized alkalised
    malted gm gmo ogm undefined null none quot amp nbsp unenriched llc inc ltd artificial grain grains blend blends filtered sea active live freeze identical carbonated nature sprouted baby vine fire brewed soluble
    stone hot flower flowers grown clarified preserved sour himalayan rock cracked sparkling unbromated unfiltered soaked crisp hydrated decaffeinated coated organically young popped
    wood bark tree slices slice fillets fillet amber mild california madagascar cube cubes split pearl pearled mature permitted
    reduce root leaf leaves stem bulb whites sweet unbleached bleached pregelatinized pregelatinised hydrolysed hydrolyzed deodorised deodorized winterized micronized agglomerated spray`),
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
    complet complète complets complètes pulpe sec sèche secs sèches mélange vierge fleur fleurs feuille feuilles autres naturellement grain grains pur pure purs torréfié torréfiée torréfiés torréfiées
    sauvage sauvages précuite blanches blancs noires noirs vertes verts rouges jaunes doux douce petit petite petits séchés poudres issues certifié certifiée modifié modifiée modifiés écorce écorces éclats
    minérale salé salée sucré sucrée réhydratée réhydratées concassé concassée durable atlantique pacifique norvège écosse espagne italie pérou équateur madagascar provence camargue aop igp
    cuits cuites râpée râpées râpés reconstitué reconstituée réduit réduite mi extrait extraits purée maltée malté flocons liquide jus précuit précuits réhydratés tranches rondelles copeaux filet filets queue queues arête arêtes hydrogénées fumées français française françaises qualité supérieure ingrédient ingrédients produit produits homogénéisé morceaux`),
  // German
  ...words(`und oder aus mit von vom zum in im der die das den dem des ein eine einer einem pulver konzentrat getrocknet getrocknete getrockneter getrocknetes gemahlen gemahlene geröstet
    geröstete gerösteter frisch frische frischer frisches bio ganze ganz ganzes gehärtet gehärtetes teilweise raffiniert raffiniertes entölt entrahmt fettarm natürlich natürliches natürliche
    herkunft enthält mindestens gesamt stark schwach geräuchert geräucherte unter verwendung aus kontrolliert biologischem anbau eu nicht hell dunkel fein grob ungehärtet
    pasteurisiert pasteurisierte pasteurisierter jodiert jodiertes biologischer biologische ökologischem ökologischer rote roter rotes schwarze schwarzer schwarzes grüne grüner grünes weiße weißer weißes gelbe gelber
    gefriergetrocknet gefriergetrocknete gefriergetrockneter vollkorn geschält geschälte geschälter landwirtschaft landbau extrakt püree mark saft eingedickte eingedickter enthalten zutaten produkt gehackt gehackte homogenisiert speise fein zerkleinert`),
  // Spanish and Portuguese
  ...words(`y o u e de del la el los las en con por para polvo concentrado concentrada ecológico ecológica orgánico orgánica fresco fresca contiene origen natural naturales entero entera
    fortificado fortificada enriquecido enriquecida hidrolizado hidrolizada pasteurizado pasteurizada deshidratado deshidratada refinado refinada parcialmente hidrogenado hidrogenada mínimo cocido cocida ahumado ahumada molido molida desnatada desnatado semi blanco blanca
    do da dos das em com pó origem contém integral moído moída desidratado desidratada desnatado refinado`),
  // Italian
  ...words(`e o ed di del della dello dei delle degli da dal dalla in con per polvere concentrato concentrata biologico biologica fresco fresca contiene origine intero intera pastorizzato
    pastorizzata disidratato disidratata raffinato naturale naturali minimo cotto cotta reidratato reidratata maltato estratto succo purea integrale duro tenero secco secchi rosso rossa polpa affumicato affumicata macinato scremato magro magra magri magre scremata ue italia parzialmente bianca bianco gialla giallo`),
  // Dutch and Nordic
  ...words(`en of van met uit in op poeder biologisch biologische gedroogd gedroogde gemalen vers verse geheel gedeeltelijk gehard volle magere natuurlijk natuurlijke oorsprong bevat gepasteuriseerde gepasteuriseerd gekaramelliseerde extract zwarte concentraat volkoren rode groene gele geroosterde geconcentreerd geconcentreerde
    och eller av från med i på pulver ekologisk ekologiskt torkad torkade malen färsk naturlig naturliga innehåller rökt og af fra økologisk tørret tørrede malet frisk naturlig røget
    ja tai jauhe kuivattu luomu tuore savustettu`),
  // Polish, Czech, Hungarian, Romanian, Turkish, Russian, Indonesian, Vietnamese
  ...words(`i lub z ze w na proszek proszku suszony suszona suszone mielony naturalny naturalne pasteryzowane pasteryzowany wędzony a nebo ze v prášek sušený sušené mletý és vagy por szárított füstölt természetes
    și sau din cu praf uscat naturale ve veya ile toz tozu doğal kurutulmuş и или из с в порошок сушеный сушёный натуральный молотый цельное dan atau dari dengan bubuk serbuk kering alami asli
    và hoặc từ bột khô tự nhiên
    içerir içeren içermektedir ürünü konsantresi konsantre püresi parçaları taneleri karışımı kavrulmuş öğütülmüş rafine tam yağlı yarım az pastörize ilaveli menşei
    mengandung mengandungi konsentrat pekatan kering segar halus cincang giling panggang goreng`),
].map(normalize).filter(Boolean));

// Of those, the ones that mean nothing at all by themselves. Any other filler
// standing alone ("filling", "coating") is an ingredient we do not know.
export const NOISE = new Set(words(`and or with without from of in the a an as for to by on at per plus contains containing contain content including include includes incl
  added adds other others organic bio certified sustainable fairtrade fair trade rainforest alliance rspo origin eu uk usa product products ingredient ingredients less than more minimum
  min maximum max approx approximately total variable varying proportion proportions one following may be used either both percent percentage pct weight w wt vol g kg mg ml l oz lb iu this that
  gm gmo ogm undefined null none quot org com inc ltd llc mono dv sat amp nbsp dried dehydrated modified powder powdered pasteurized pasteurised pasteurisé pasteurisée boneless skinless unbleached bleached unenriched enriched
  cultured distilled extract extrakt pulver concentrate liquide liquid root leaf white red yellow black blue green refined roasted homogenisiert homogénéisé uht konzentrat poudre extrakt trocken speise
  ingrédient ingrédients ingredientes ingredienti zutaten zutat produkt produkte produit produits prodotto producto das ce cet cette ces dieses ii iii str rh mm bl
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
  '辐照', '固体饮料', '非基因改造', '未加碘', '及其制品', '及其製品', '及其', '制品', '製品', '脫水', '冷凍', '混合', '精製', '精煉', '新鮮', '天然', '粉末', '國產', '国产', '進口', '进口', '中国', '中國', '台灣', '台湾', '脱水', '冷冻', '速冻', '新鲜', '特级', '一级', '优质', '非转基因', '转基因', '复配', '速溶', '含量', '不低于', '大于等于', '以上', '其他', '添加量不低于', '添加量', '去皮', '去核', '整粒', '鲜', '熟', '烤', '炒', '碎', '粒', '片', '丁', '末', '块', '条', '泥',
  // Thai
  'ผง', 'สกัด', 'อบแห้ง', 'จาก', 'และ', 'หรือ',
].join('|'), 'gu');

// "Ingredients:" in the languages found on packs.
export const HEADING = /(?:^|[\s.;])(?:ingredients?(?: list)?|ingr[ée]dients?|ingrediant|zutaten(?:verzeichnis)?|ingredienti|ingredientes|ingredi[ëe]nten|ingredienser|ainekset|ainesosat|sk[łl]adniki|slo[žz]en[íi]|zlo[žz]enie|[öo]sszetev[őo]k|ingrediente|sastojci|sestavine|koostis(?:osad)?|sud[ėe]tis|sast[āa]vda[ļl]as|съставки|състав|состав|склад|συστατικ[άα]|i[çc]indekiler|المكونات|مكونات|komposisi|bahan-bahan|bahan|ramuan|th[àa]nh ph[ầa]n|ส่วนประกอบ(?:ที่สำคัญ)?|原材料名?|配料表?|原料|成分|원재료명(?:\s*및\s*함량)?|원재료)\s*[:：]\s*|^\s*(?:원재료명(?:\s*및\s*함량)?|原材料名|配料表?|ingredients?)\s+/iu;

// "Contains 2% or less of:" on American packs introduces more ingredients.
export const LESS_THAN = /(?:contains?\s+)?(?:less than|up to)\s+\d+(?:\.\d+)?\s*%\s*(?:or less\s*)?(?:of)?(?:\s+(?:each|one or more))?(?:\s+of)?(?:\s+the following)?\s*:?|contains?\s+\d+(?:\.\d+)?\s*%\s*or less\s*(?:of)?(?:\s+the following)?\s*:?/gi;

// Sentences on a pack that are not part of the list. The checker sets them aside
// one at a time and still searches them for pork and alcohol.
const MAYBE = 'may (?:also )?contain(?! (?:one|any|some|all|either)\\b)|possible traces|traces? of|made in a|(?:produced|manufactured|processed) (?:in|on) (?:an?|the|same|shared|equipment|machinery|lines?)\\b|peut contenir|traces? (?:de|d.|éventuelles|possibles)|présence éventuelle|kann (?:andere |weitere )?(?:hasel|erd|scha?len|weizen|soja|milch)|kann (?:auch )?(?:spuren|enthalten)|puede contener|può contenere|pode conter|kan (?:sporen|spår|spor)|může obsahovat|może zawierać|μπορεί να περιέχει|может содержать|içerebilir|eser miktar(?:da)?|mungkin mengandung|có thể chứa|이 제품은|본 제품은|本製品|本品';
const ASIDE = 'contains\\s*:|enthält\\s*:|contient\\s*:|allerg(?:y|en|ens|ie|ène|eni|enos)\\b|for allergens|store in|storage|keep (?:cool|refrigerated|frozen|in|out)|once opened|after opening|consume within|shake well|serving suggestion|best before|use by|nutrition|net (?:weight|wt)|manufactured by|produced by|packed (?:by|in\\b(?![^.\\n]*\\bcasings?\\b))|distributed by|imported by|product of|suitable for|(?:our |these |this )?products? do(?:es)? not|do(?:es)? not contain|none of our|ne contient (?:pas|aucun)|ne contiennent (?:pas|aucun)|enthält kein|enthalten kein|beinhalte[nt] kein|no contienen?|non contiene|bevat geen|não contém|nie zawiera|à conserver|lihat (?:daftar )?bahan|mengandung alergen|untuk alergen|부정[\\s·,]*불량|품목보고번호|유통기한|소비기한|포장재질|영업소|개봉 ?후|빈 ?용기|알레르기|致敏|过敏原|過敏原';
// The warning Europe requires next to some colours: "may have an adverse effect on activity and attention in children".
const COLOUR_WARNING = "may have an? adverse effect|peu(?:t|vent) avoir des effets|k(?:ann|önnen) (?:die )?aktivität|pued(?:e|en) tener efectos|(?:può|possono) influire|k(?:an|unnen) de activiteit|(?:może|mogą) mieć szkodliwy|pode(?:m)? causar efeitos|kan (?:ha|have) (?:en )?negativ|voi(?:vat)? vaikuttaa haitallisesti|(?:může|mohou) nepříznivě|(?:môže|môžu) mať nepriaznivý|poate afecta|pot afecta|може да има неблагоприятен|μπορεί να έχει ανεπιθύμητες|(?:može|mogu) imati negativan";
// Remarks about farming, packing and nutrition that stand between the ingredients.
const REMARK = [
  // organic, certified, origin
  '(?:produits?|ingrédients?)?\\s*(?:agricoles )?issue?s? de l.agriculture biologique', 'ingrédients (?:d.origine agricole|biologiques)', 'des ingrédients d.origine agricole', 'certifiée? rainforest', '(?:garanti )?sans ogm', 'aus (?:kontrolliert(?:e[mrn])? )?(?:biologische[mrn]|ökologische[mrn]) (?:anbau|landwirtschaft|erzeugung)',
  'rainforest alliance', 'aus (?:boden|freiland)haltung', 'van biologische oorsprong', '=\\s*biologisch', '(?:eu\\s*[/-]\\s*)?(?:niet-)?eu.landbouw', 'da agricoltura biologica', 'de (?:agricultura|cultivo) ecológic[oa]', 'from (?:certified )?organic (?:farming|agriculture)', 'origen de la leche', 'elaborée? à partir de lait', 'van weidemelk',
  // for people with allergies
  'contains (?:a source of )?phenylalanine', 'phenylketonurics', 'contient une source de phénylalanine', 'enthält eine phenylalaninquelle', 'contiene una fuente de fenilalanina', '(?:see|please see) ingredients in bold', 'les informations en gras', '(?:senza glutine|sin gluten|sans gluten|gluten.free|glutenfrei)(?=\\s*(?:[.,;)]|$))', 'contains bioengineered',
  '(?:contient|contains|enthält) (?:des |von natur aus )?(?:sucres naturellement|naturally occurring|zucker)', 'une consommation excessive', 'voir les ingrédients', 'afkomstig van biologische', 'organic farming', 'aus nachhaltigem', 'z ekologického', 'e\\s*=\\s*door', 'origine del latte', 'país de ordenha',
  // storing, packing, numbers
  'conditionnée? sous atmosphère', 'unter schutzatmosphäre', 'packaged in a protective', 'verpakt onder', 'trocken lagern', 'vor wärme', 'refrigerate\\b', 'waarvan toegevoegde', 'no artificial', '(?:find out|learn) more', 'zie voor meer informatie', 'plus d.informations', 'pourcentages? exprimés?', 'poids net', 'some may remain', 'in veränderlichen gewichtsanteilen',
].join('|');
const NOT_IN = '(?:free (?:from|of)|without|contains? no|no|sans|ohne|sin|senza|zonder|sem) (?:any |de |d.|added )?(?:pork|pigs?|lard|alcohol|porc|saindoux|alcool|schweine?\\w*|alkohol|cerdo|manteca|maiale|strutto|alcol|varken\\w*|gelatine?|g[ée]latine)\\b';
/** "Does not contain: pork, alcohol, gelatine". Nothing after it is in the product. */
export const WITHOUT = /^\W*(?:(?:our|these|this|the|all)\s+)?(?:products?\s+)?(?:do(?:es)? not contain|contains? no|free (?:from|of)|without|no|none of|ne contien(?:t|nent) (?:pas|aucun\w*)|sans|(?:enthält|enthalten|beinhalte[nt]) kein\w*|ohne|no contienen?|sin|non conten?g?[io]\w*|senza|bevat(?:ten)? geen|zonder|não contém|sem|nie zawiera)(?![\p{L}])/iu;
export const NOT_INGREDIENTS = new RegExp(`(?:^|[.;,\\n•\\s(*¹²³°†‡=)])\\s*(?:(?:${MAYBE}|${ASIDE}|${COLOUR_WARNING}|(?<=(?:^|[.;,\\n•(])\\s*)${NOT_IN})|(?<remark>${REMARK}))`, 'giu');

/** Words that turn a piece of text into a sentence. Ingredient names do not use them. */
export const PROSE = new Set(words(`is are was be been to your you we our us please keep store stored before after see visit contact call serving servings daily value values calories calorie day away cool place into when
  if it this these that has have do does find out label ticket just ask know avoid consume consumed general information advice note more until best date
  dans est sont être peut peuvent conserver conservez consommer consommez voir votre vos vous nous nos notre avant après abri endroit cet cette ces ce qui que pas ne ni se il elle atelier préférence date emballage ouverture
  bitte siehe kann können ist sind vor nach für auf bei durch werden wird aufbewahren lagern haltbar verbrauchen unser unsere ihr ihre dieses diese auch nicht dem öffnen kühlschrank kühl trocken
  consumir conservar lugar antes ver este esta una como son puede pueden nuestro envase fecha abierto
  conservare consumare luogo entro il che si può asciutto dopo apertura data
  bewaren kan voor na zie een het dit deze worden openen koel droog
  förvaras före efter öppnad opbevares før efter åbning oppbevares etter przechowywać przed po otwarciu uchovávejte při`).map(normalize));

/** What an additive is for: "annatto (color)", "citric acid (for tartness)". Says nothing about where it comes from. */
export const PURPOSE = /^\s*(?:(?:added (?:to|for|as)|to|for|if|si nécessaire|pour|zur?m?|para|voor|preserves?|prevents?|protects?|adds?|retains?) [\p{L}'’ ]+|an? (?:milk derivative|preservative|natural \w+|mou?ld inhibitor|processing aid|thickener|sweetener)|(?:added )?colou?r(?:ing|ed)?|processing aid|mou?ld inhibitor|anti-?caking(?: agent)?|non-?sticking agent|dough conditioner|leavening|mineral nutrients?|non-?nutritive sweetener|preservatives?|thickener|stabili[sz]er|sweetener|antioxidant|acidulant|flavou?r enhancer|alkali[sz]ed|preserves freshness)\s*$/iu;

/**
 * Everyday words, places and names that can also mean a drink. "Madeira" is wood
 * in Portuguese, "lager" is storage in German, "cin" starts popcorn in Turkish.
 * They only count when they are the whole ingredient.
 */
export const ONLY_ALONE = new Set(['ale', 'port', 'madeira', 'madera', 'lager', 'spirits', 'scotch', 'stout', 'mead', 'marc', 'cava', 'copa', 'cin', 'soju', 'spec', 'plasma']);

/** "May contain" and "made in the same factory as": a small doubt, not an ingredient. */
export const ONLY_NEARBY = new RegExp(`${MAYBE}|\\btraces?\\b|same (?:facility|factory|line|equipment|site|place)|\\b(?:facility|factory|equipment)\\b|also (?:processes|handles|produces|makes)|같은 (?:제조)?시설|同じ(?:工場|設備)|同一(?:生产线|工厂)`, 'iu');

/** An allergy note that runs on into more ingredients, because a full stop is missing. Nobody warns about sugar or salt. */
export const RUNS_ON = /\b(?:gelatine?|emulsifiers?|colou?rs?|flavou?r\w*|preservatives?|citric acid|e\s?\d{3})\b/iu;
/** Things every list has. Nobody says that a food is without water or salt. */
export const BASICS = /\b(?:sugar|salt|water|oil|syrup|starch|flour|zucker|salz|wasser|mehl|sucre|sel|eau|farine|az[úu]car|agua|harina|zucchero|acqua|farina|suiker|zout|[şs]eker|tuz|gula|garam)\b|설탕|소금|정제수|砂糖|食塩|白砂糖|食用盐|сахар|соль/iu;

/** "And" and "or" on packs, by language. In English "of" is no "or", in Dutch it is. */
export const JOINING = { en: 'and|or', fr: 'et|ou', de: 'und|oder|sowie', es: 'y|e|o|u', it: 'e|ed|o', pt: 'e|ou', nl: 'en|of', sv: 'och|eller|samt', da: 'og|eller|samt', nb: 'og|eller|samt', no: 'og|eller|samt', nn: 'og|eller', fi: 'ja|tai|sekä',
  pl: 'i|lub|oraz', cs: 'a|nebo', sk: 'a|alebo', hu: 'és|vagy', ro: 'și|şi|si|sau', tr: 've|veya', hr: 'i|ili|te', sr: 'i|ili|и|или', bs: 'i|ili', sl: 'in|ali|ter', ru: 'и|или', uk: 'і|й|та|або', bg: 'и|или', el: 'και|ή', id: 'dan|atau', ms: 'dan|atau',
  vi: 'và|hoặc', et: 'ja|või', lv: 'un|vai', lt: 'ir|arba|bei', ca: 'i|o' };

/** The pack says outright that something is in it. */
export const SAYS_CONTAINS = /\bcontain(?:s|ing)?\b|enthält|contient|contiene|contém|bevat|innehåller|indeholder|zawiera|obsahuje|содержит|περιέχει|içerir|mengandung|함유|含有|含む/iu;

// --- Only for photos, where the list stands between everything else on the pack ------------

/** "Ingredients" and the like, without accents. A photo may add or change a letter or two. */
export const HEADING_WORDS = words(`ingredients ingredient ingredientes ingredienti ingrediente ingredienten ingredienser ingrediens zutaten zutatenliste skladniki sklad slozeni zlozenie
  osszetevok osszetetel sastojci sestavine koostisosad koostis sudetis sudedamosios sastavdalas ainekset ainesosat valmistusaineet icindekiler komposisi composition composizione composicion composicao
  komposition samenstelling bahan ramuan`);
/** The same in other scripts. Short words need a colon, because they are also used in sentences. */
export const HEADINGS_ELSEWHERE = /(?:состав|склад|съставки|състав|ингредиенты|συστατικ[άα])\s*[:：.]\s*|(?:ال)?مكونات\s*[:：]?\s*|المحتويات\s*[:：]\s*|ส่วนประกอบ(?:ที่สำคัญ|สำคัญ)?(?:โดยประมาณ|โคยประมาณ)?\s*[:：]?\s*|th[àa]nh ph[ầa]n(?: nguyên liệu)?\s*[:：]\s*|原材料名?\s*[:：/／\]】）)]?\s*|(?:产品)?配料表?\s*[:：/／\]】）)]?\s*|(?:原料|成分|成份)\s*[:：]\s*|원재료명?(?:\s*및\s*함량)?\s*[:：\]】)]?\s*|(?:원료명?|성분명?)(?:\s*및\s*함량)?\s*[:：]\s*/giu;
/** After "ingredients" these words show that it is part of a sentence. */
export const NOT_A_HEADING = new Set(words('and or in from of are is with may marked issus d de des en aus und von in fett per van uit di da para por may can to that the which for below above').map(normalize));

// Advice, dates, addresses and tables. The list is over where one of these starts.
const LATER = [
  // English
  'shake (?:well|before)', 'serve(?:d)? (?:chilled|cold|hot|with)', 'serving(?:s)? (?:size|per|suggestion)', 'for best (?:taste|before|results)', 'best (?:before|by|if used)', 'use (?:by|before)', 'keep (?:cool|refrigerated|frozen|in|out|away|dry)', 'store(?:d)? (?:in|at|below|cool)', 'refrigerate', 'once open(?:ed)?', 'after opening', 'consume within', 'produced (?:by|for|in|under)', 'manufactured (?:by|for|in)', 'made (?:in|by|for) (?!a )', 'packed (?:by|for|under)', 'dist(?:ributed|\\.)? (?:by|and sold)', 'imported (?:by|in)', 'product of', 'country of origin', 'nutrition(?:al)? (?:facts|information|declaration|values?)', 'typical values', 'net (?:weight|wt|content)', 'reference intake', 'no (?:artificial|added (?:colou?rs?|flavou?rs?|msg|preservatives?)|preservatives|colou?rs)', 'dietary advice', 'allerg(?:y|en) (?:advice|information)', 'for allergens', 'warning', 'cooking instructions', 'preparation', 'questions\\b', 'visit us', 'to find out(?:more| more)?', 'see (?:ingredients|lid|cap|side)', 'consumer services?', 'www\\.',
  // German
  'mindestens haltbar', '(?:un)?geöffnet', 'haltbar bis', 'zu verbrauchen', 'verbrauchen bis', '(?:kühl|trocken|gekühlt|dunkel)(?: und trocken)? (?:lagern|aufbewahren)', 'bei (?:max|\\+|\\d)', 'vor (?:dem|licht|wärme|sonne)', 'nach dem öffnen', 'nährwert', 'durchschnittliche nährwerte', 'hergestellt (?:in|für|von)', 'zubereitung', 'füllmenge', 'nettofüllmenge', 'abtropfgewicht', 'unter schutzatmosphäre', 'vertrieb', 'ohne (?:zusatz|zugesetzte|farb|konserv|geschmacks|künstliche)\\p{L}*', 'kann spuren', 'wir verwenden', 'service.?telefon',
  // French
  'à (?:consommer|conserver|servir)', 'a (?:consommer|conserver|servir)', 'agiter', 'servir', 'se (?:boit|conserve)', 'conserver', 'conservation', 'préparation :', 'mode d.emploi', 'valeurs? nutritionnelles?', 'déclaration nutritionnelle', 'fabriqué', 'élaboré (?:en|par|au)', 'conditionné', 'commercialisé', 'distribué par', 'poids net', 'traces éventuelles', 'peut contenir', 'consommez', 'date limite', 'sans (?:colorant|conservateur|arôme|additif|huile de palme|nitrite)s?', 'une fois ouvert', 'service consommateurs', 'matières? grasses? sur',
  // Spanish, Portuguese, Italian
  'cons[uú]mase', 'consumir', 'conservar', 'cons[eé]rvese', 'mantener', 'agitar', 'fabricado', 'elaborado (?:por|en)', 'envasado', 'información nutricional', 'valores? (?:nutricional|energético)', 'peso neto', 'modo de empleo', 'puede contener', 'conservação', 'validade', 'informação nutricional', 'pode conter', 'da consumarsi', 'conservare', 'consumare', 'agitare', 'prodotto (?:da|in|e)', 'confezionato', 'valori nutrizionali', 'dichiarazione nutrizionale', 'peso netto', 'può contenere', 'modalità di', 'senza (?:coloranti|conservanti|olio di palma)', 'valori medi', 'sin (?:colorantes|conservantes)', 'sem (?:corantes|conservantes)',
  // Dutch, Nordic
  'ten minste houdbaar', 'te gebruiken tot', 'bewaren', 'gekoeld', 'geproduceerd', 'voedingswaarde', 'gemiddelde voedingswaarde', 'kan sporen', 'na openen', 'bäst före', 'förvaras', 'näringsvärde', 'näringsdeklaration', 'tillverkad', 'kan innehålla', 'mindst holdbar', 'opbevares', 'næringsindhold', 'næringsinnhold', 'oppbevares', 'best før', 'produceret', 'produsert', 'kan indeholde', 'kan inneholde', 'parasta ennen', 'säilyt', 'ravintosisältö',
  // Polish, Czech, Slovak, Hungarian, Romanian, Turkish
  'najlepiej spożyć', 'przechowywać', 'wyprodukowano', 'producent', 'wartość odżywcza', 'może zawierać', 'masa netto', 'produkt może', 'minimální trvanlivost', 'spotřebujte', 'skladujte', 'uchovávejte', 'vyrobeno', 'výživové', 'může obsahovat', 'minimálna trvanlivosť', 'skladujte', 'minőségét megőrzi', 'tárolandó', 'gyártja', 'tápérték', 'a se (?:consuma|păstra)', 'a se consuma', 'produs (?:de|în)', 'valori nutritive', 'son tüketim', 'tavsiye edilen', 'serin ve kuru', '(?:üretici|üretim|menşe|ithalatçı)', 'besin (?:öğeleri|değerleri)', 'enerji ve besin', 'alerjen uyarısı', 'eser miktarda', 'saklama', 'net (?:miktar|ağırlık)', 'içerebilir', 'türk gıda',
  // Indonesian, Malay, Vietnamese
  'baik digunakan', 'simpan', 'diproduksi', 'informasi nilai gizi', 'berat bersih', 'saran penyajian', 'mungkin mengandung', 'hướng dẫn', 'bảo quản', 'hạn sử dụng', 'sản xuất', 'khối lượng',
  // Russian and Ukrainian, Greek
  'пищевая ценность', 'хранить', 'срок годности', 'изготовитель', 'масса нетто', 'может содержать', 'произведено', 'гост', 'зберігати', 'поживна', 'διατηρείται', 'ανάλωση', 'μπορεί να περιέχει', 'διατροφική',
].join('|');
const LATER_JOINED = '委托单位|被委托|受委托|委托方|地址[:：]|电话[:：]|产品名称|食品名称|规格[:：]|食品生产许可|许可证|执行标准|产品标准号|质量等级|产品类型|贮藏|储藏|贮存|服务热线|出品商|经销商|进口商|原产国|原产地|致敏|过敏原|温馨提示|开袋即食|冲调方法|条形码|内容量|賞味期限|消費期限|保存方法|販売者|製造者|製造所|加工者|輸入者|原産国|栄養成分|お問い合わせ|本品|净含量|保质期|贮存|储存|生产日期|生产商|制造商|产地|产品标准|营养成分|食用方法|过敏|내용량|유통기한|소비기한|보관|제조원|판매원|업소명|제조업소|영양정보|식품유형|포장재질|반품|본 제품|이 제품|น้ำหนักสุทธิ|ควรบริโภค|เก็บ|ผลิต|ข้อมูลโภชนาการ|ข้อมูลสำหรับผู้แพ้|วันหมดอายุ|วิธี|يحفظ|صالح|انتاج|إنتاج|بلد المنشأ|الوزن|القيمة الغذائية|يخزن|قد يحتوي';
// The camera often misses a space, so "Forallergens" counts too.
/** The table with energy and fat. Its words are no ingredients, although many of them look like some. */
export const NUTRITION = /\b(?:kj|kcal)\b|nutriti|nährwert|nutricional|typical values|valeurs? (?:énerg|nutri|moyennes)|valori (?:medi|nutriz)|voedingswaarde|närings|nærings|odżywcz|besin|gizi|reference intake|营养成分|營養|栄養成分|영양|пищевая ценность/iu;
export const AFTER_LIST = new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${LATER.replace(/ /g, '\\s*')})(?![\\p{L}])|(?:${LATER_JOINED})`, 'giu');
