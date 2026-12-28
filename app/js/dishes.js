// What people ask about that is no ingredient: dishes, brands, restaurants and
// small talk. Nearly all answers are sentences the app already has, so they
// exist in every language. Latin words need their borders, others do not. The
// border before a word is part of the match, because older iPhones cannot look back.
const latin = (words) => `(?:^|[^\\p{L}\\d])(?:${words})(?![\\p{L}\\d])`;
const rule = (words, others = '') => new RegExp(others ? `${latin(words)}|${others}` : latin(words), 'iu');

/** Snacks, sweets and drinks by name. Their recipe depends on the country, so only the pack can tell. */
export const BRANDS = rule(
  'oreos?|haribo|gold ?bears|kit ?kats?|red ?bull|monster energy|white rabbit|coca[- ]?cola|coke|pepsi|sprite|fanta|7 ?up|dr\\.? ?pepper|mountain dew|snickers|mars bars?|twix|bounty|milky way|m&ms?|skittles|starburst|mentos|tic ?tacs?|nutella|lay[’\']?s|pringles|doritos|cheetos|takis|indomie|mie sedaap|samyang|shin ramy(?:un|on)|nong ?shim|maruchan|nissin|cup noodles?|pocky|pepero|want want|weilong|master kong|heinz|knorr|maggi|toblerone|ferrero(?: rocher)?|kinder (?:bueno|joy|surprise|riegel|schokolade|country|pingui|maxi)|milka|lindt|cadbury|hershey[’\']?s?|reese[’\']?s?|ben (?:&|and) jerry[’\']?s?|h[äa]agen[- ]?dazs|magnum|activia|yakult|milo|ovaltine|nescaf[ée]|lotte|orion|meiji|calbee|kellogg[’\']?s?|ritz|(?:lotus )?biscoff|silver ?queen|beng beng|chitato|qtela|tango|pop mie|ülker|digestives?|mcvitie[’\']?s?|philadelphia|babybel|laughing cow',
  '奥利奥|奧利奧|哈瑞宝|红牛|紅牛|大白兔|可口可乐|可口可樂|百事|雪碧|芬达|士力架|德芙|彩虹糖|曼妥思|乐事|樂事|品客|多力多滋|辛拉面|农心|康师傅|康師傅|今麦郎|百奇|旺旺|卫龙|衛龍|三只松鼠|良品铺子|百草味|好丽友|徐福记|喜之郎|溜溜梅|王老吉|加多宝|元气森林|农夫山泉|娃哈哈|养乐多|費列羅|费列罗|オレオ|ハリボー|ポッキー|キットカット|コカ・?コーラ|じゃがりこ|カルビー|오레오|하리보|빼빼로|초코파이|신라면|불닭|콜라|โอรีโอ|ฮาริโบ|เป๊ปซี่|มาม่า|орео|харибо|сникерс|твикс|кока-?кола|нутелла|أوريو|هاريبو|كوكا ?كولا|نوتيلا|اوریو|ओरियो|ওরিও',
);

/** Restaurants with many branches. */
export const CHAINS = rule(
  'mc ?donald[’\']?s?|macdo|mcdo|maccas|kfc|burger king|subway|pizza hut|domino[’\']?s?|popeyes|starbucks|five guys|nando[’\']?s?|taco bell|dunkin[’\']?|baskin robbins|jollibee|lotteria|yoshinoya|haidilao|luckin|mixue|chagee',
  '麦当劳|麥當勞|肯德基|汉堡王|漢堡王|必胜客|必勝客|星巴克|瑞幸|海底捞|海底撈|蜜雪冰城|霸王茶姬|吉野家|萨莉亚|マクドナルド|マック|ケンタッキー|スターバックス|スタバ|吉野家|맥도날드|버거킹|롯데리아|스타벅스|แมคโดนัลด์|เคเอฟซี|макдоналдс|бургер кинг|ماكدونالدز|كنتاكي|برجر كينج|میکڈونلڈ|کے ایف سی|मैकडॉनल्ड|केएफसी|ম্যাকডোনাল্ড|কেএফসি',
);

/** Dishes, and the tip (a key without "t.") that belongs to them. The first that fits counts. */
export const DISHES = [
  ['lanzhou', rule('lanzhou|lan zhou|xinjiang', '兰州|蘭州|新疆菜|ланьчжоу|란저우')],
  ['mirin', rule('sushi|sashimi|teriyaki|onigiri|donburi|unagi', '寿司|壽司|照烧|照燒|饭团|すし|鮨|照り焼き|おにぎり|丼|초밥|스시|데리야키|ซูชิ|เทอริยากิ|суши|роллы|терияки|سوشي|سوشی|सुशी|সুশি')],
  ['stock', rule('ramen|pho|udon|laksa|(?:noodle|wonton|miso) soup|soup noodles?|mie kuah|soto', 'phở|拉面|拉麵|汤面|湯麵|米线|米線|螺蛳粉|螺螄粉|牛肉面|ラーメン|うどん|라멘|국수|우동|ราเมน|ก๋วยเตี๋ยว|рамен|лапш|رامن|नूडल सूप|রামেন')],
  ['cookWine', rule('stir[- ]?(?:fry|fried)|(?:egg )?fried rice|chow mein|kung pao|sweet and sour', '炒饭|炒飯|炒面|炒麵|红烧|紅燒|宫保|糖醋|チャーハン|炒飯|볶음|짜장')],
  ['kebab', rule('kebabs?|kebap|kabobs?|d[öo]ner|shawarma|shoarma|gyros', '羊肉串|烤肉串|ケバブ|케밥|เคบับ|шаурм|шаверм|شاورما|كباب|کباب|कबाब|কাবাব')],
  ['gelatine', rule('gumm(?:y|ies|i)(?: \\w+)?|jelly (?:beans?|bab(?:y|ies))|marshmallows?|yogh?urts?|permen (?:jeli|kenyal)|marshmallow|marsmelo|kẹo dẻo|guimauves?|yaourts?|gummib[äa]r\\w*|fruchtgummis?|gominolas?|malvaviscos?|balas? de goma|iogurtes?|caramelle gommose|jelibon|yoğurt|winegums?|joghurt', '软糖|軟糖|棉花糖|酸奶|優格|グミ|マシュマロ|ヨーグルト|구미|마시멜로|요구르트|เยลลี่|มาร์ชเมลโลว์|โยเกิร์ต|мармелад|маршмеллоу|йогурт|مارشميلو|زبادي|پاستیل|مارشمالو|ماست')],
  ['sausage', rule('dumplings?|gyoza|jiaozi|wontons?|dim ?sum|baozi|xiao ?long ?bao|meatballs?|(?:ham|cheese)?burgers?|hot ?dogs?|sausages?|bakso|siomay|sosis|köfte|wurst|würstchen|saucisses?|salchichas?|salsichas?|salsicc\\w+|worstjes?|rookworst|frikandel(?:len)?', '饺子|餃子|馄饨|餛飩|雲吞|包子|小笼|小籠|肉丸|汉堡|漢堡|香肠|香腸|ハンバーグ|ハンバーガー|ソーセージ|肉まん|만두|소시지|햄버거|ไส้กรอก|เกี๊ยว|เบอร์เกอร์|ซาลาเปา|пельмен|котлет|бургер|сосиск|колбас|برغر|نقانق|برگر|ساسیج|सॉसेज|बर्गर|সসেজ|বার্গার|xúc xích|sủi cảo|bánh bao')],
  ['bacon', rule('pizzas?|carbonara|pasta|spaghetti|lasagn[ae]|quiche|salads?|salade|ensalada|insalata', '沙拉|披萨|披薩|比萨|意面|ピザ|パスタ|サラダ|피자|파스타|샐러드|พิซซ่า|สลัด|пицц|паст[аы]|بيتزا|پیتزا|پیزا|पिज़्ज़ा|পিজ্জা|পিৎজা')],
  ['fryer', rule('(?:french )?fries|fish and chips|nuggets?|fried chicken|kentang goreng|ayam goreng|frites|pommes|patatas fritas|batata frita|patatine fritte|friet', '薯条|薯條|炸鸡|炸雞|フライドポテト|唐揚げ|치킨|감자튀김|เฟรนช์ฟรายส์|ไก่ทอด|картош|картофель фри|наггетс|بطاطس مقلية|دجاج مقلي')],
  ['beer', rule('onion rings?|beer batter\\w*')],
  ['lardPastry', rule('pastry|pastries|pies?|croissants?|danish|empanadas?|tamales?|hojaldre|feuilletés?|bl[äa]tterteig', '酥饼|酥餅|蛋黄酥|老婆饼|酥皮|パイ|クロワッサン|크루아상|페이스트리|ครัวซองต์|พาย|пирог|пирож|круассан')],
  ['rum', rule('tiramisu|cakes?|cheesecake|ice ?creams?|chocolates?|truffles?|brownies?|puddings?|desserts?|kue|es krim|cokelat|coklat|aiskrim|kek|g[âa]teaux?|glaces?|chocolat|torten?|kuchen|schokolade|eis|helados?|bolos?|sorvetes?|torta|gelat[oi]|cioccolat\\w*|taart|ijs|pasta \\(tatlı\\)|dondurma|çikolata|kem|bánh ngọt|sô-cô-la', '提拉米苏|提拉米蘇|蛋糕|冰淇淋|冰激凌|巧克力|ケーキ|アイス|チョコ|ティラミス|케이크|아이스크림|초콜릿|티라미수|เค้ก|ไอศกรีม|ช็อกโกแลต|торт|морожен|шоколад|тирамису|كعك|آيس كريم|شوكولات|کیک|بستنی|شکلات|چاکلیٹ|آئس کریم|आइसक्रीम|केक|चॉकलेट|কেক|আইসক্রিম|চকলেট')],
  ['fishsauce', rule('curry|curries|tom yum|pad thai|green papaya salad', '咖喱|咖哩|冬阴功|カレー|카레|แกง|ต้มยำ|карри|कढ़ी')],
];

/** Kinds that the guide to Chinese snacks knows, by the names people use. */
export const GUIDE = rule('latiao|la tiao|moon ?cakes?|bubble tea|boba|milk ?tea|teh susu|hot ?pots?|instant noodles?|mie instan|mi segera|mi instan|seaweed snacks?|rice crackers?|jerky|meat floss', '辣条|辣條|方便面|泡面|泡麵|月饼|月餅|奶茶|火锅|火鍋|锅巴|雪饼|仙贝|豆干|肉松|肉鬆|火腿肠|果冻|沙琪玛|タピオカ|月餅|火鍋|버블티|밀크티|월병|훠궈|라면|ชานม|หม้อไฟ|ขนมไหว้พระจันทร์|молочный чай|лунн\\p{L}+ пряник|شاي الحليب|هوت بوت');

export const THANKS = rule('thanks?(?: you)?(?: so much| a lot)?|thx|ty|terima ?kasih|makasih(?: ya)?|merci(?: beaucoup)?|danke(?: schön)?|(?:muchas )?gracias|obrigad[oa]|grazie(?: mille)?|bedankt|dank je(?: wel)?|teşekkür\\w*(?: ederim)?|sağ ?ol|cảm ơn|спасибо', '谢谢|謝謝|多谢|多謝|ありがとう|감사|고마워|ขอบคุณ|شكرا|شكرًا|شکریہ|ممنون|متشکر|धन्यवाद|शुक्रिया|ধন্যবাদ');
export const WHO = rule('who are you|what are you|what(?: i|\')?s your name|your name|(?:kamu|kau|anda) siapa|siapa (?:kamu|kau|anda|nama)\\w*|qui es[- ]?tu|tu es qui|wer bist du|qui[ée]n eres|quem [ée] voc[êe]|chi sei|wie ben je|kimsin|sen kimsin|bạn là ai|ты кто|кто ты', '你是谁|你是誰|你叫什么|你叫什麼|誰ですか|だれ|누구|คุณคือใคร|من أنت|من انت|تم کون|آپ کون|تو کیستی|شما کی|तुम कौन|आप कौन|আপনি কে|তুমি কে');
export const HELLO = rule('hi+|hey+|hello|hallo|hall[oå]|halo+|hai|hoi|salam|assalam\\S*(?: \\S+)?|salaam|hola|bonjour|bonsoir|salut|merhaba|selam|günaydın|good (?:morning|afternoon|evening|day)|selamat (?:pagi|siang|sore|malam|petang|tengah hari)|guten (?:morgen|tag|abend)|buen[oa]s(?: \\p{L}+)?|bom dia|boa (?:tarde|noite)|buon(?:giorno|asera)|ciao|goede(?:morgen|middag|navond)|xin chào|chào(?: \\p{L}+)?|привет|здравствуй\\p{L}*|доброе утро|добрый день', '你好|您好|嗨|早上好|晚上好|早安|晚安|哈喽|こんにちは|おはよう|こんばんは|안녕|สวัสดี|مرحبا|أهلا|سلام|السلام عليكم|नमस्ते|নমস্কার|হ্যালো|হাই');
export const NEAR = rule('near me|near here|nearby|close by|around here|terdekat|dekat sini|sekitar sini|berdekatan|près d[’\']ici|près de moi|in der nähe|cerca(?: de aquí)?|por aquí|perto|vicino|in de buurt|yakın(?:ım)?da|gần đây|gần tôi|рядом|поблизости|mosques?|masjid|mosquée|moschee|mezquita|mesquita|moschea|moskee|camii?|restaurants?|restoran|rumah makan|restaurantes?|ristorant[ei]|lokanta', '附近|清真寺|餐厅|餐廳|饭店|飯店|近く|モスク|レストラン|근처|모스크|식당|ใกล้|มัสยิด|ร้านอาหาร|мечет|ресторан|قريب|مسجد|مطعم|قریب|ریستوران|نزدیک|رستوران|पास में|मस्जिद|रेस्तराँ|কাছে|মসজিদ|রেস্তোরাঁ|nhà hàng');

/** What is left of "what does halal mean?" without "halal": only words like these. */
export const ONLY_ASKING = new RegExp(`^(?:\\s|[?!.,。？！、“”«»„"'’]|${latin('what|whats|s|which|is|are|does|do|mean|means|meaning|definition|the|a|an|of|food|foods|things?|to|eat|allowed|not|and|or|in|islam|muslims?|can|we|i|you|explain|difference|between|why|apa|itu|yang|artinya|arti|maksud|maksudnya|makanan|saja|sahaja|boleh|dan|beda|bedanya|adakah|ialah|ne|nedir|demek|hangi|yiyecek\\p{L}*|ve|quoi|que|qu|est|ce|c|veut|dire|signifie|aliments?|sont|quels?|la|le|les|et|was|heißt|bedeutet|ist|bedeuten|essen|welches|und|qué|significa|es|comida|son|quiere|decir|y|o|é|são|quer|dizer|e|cosa|che|vuol|cibo|è|wat|betekent|eten|en|что|такое|значит|это|еда|какая|и|là|gì|nghĩa|thức|ăn|món|nào|và')}|什么|什麼|是|意思|哪些|食物|东西|東西|啥|叫|的|呢|吗|嗎|和|有|区别|區別|不能|能|可以|吃|とは|って|何|なに|の|意味|は|ですか|食べ物|どんな|と|違い|です|か|이란|란|뭐|무엇|야|예요|인가요|이|가|은|는|음식|뜻|의미|과|와|차이|ما|هو|هي|معنى|الطعام|ماذا|يعني|و|کیا|ہے|مطلب|کا|کھانا|کون|سا|اور|چیست|یعنی|چه|است|غذای|क्या|है|मतलब|का|खाना|कौन|सा|और|কী|মানে|খাবার|কি|কোন|ও|คืออะไร|แปลว่าอะไร|อาหาร|คือ|อะไร|และ)*$`, 'iu');
