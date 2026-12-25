// Розбір довільного тексту рецепта на продукти й кроки для мами та дитини.
// Нічого не знає про сторінку: лише текст на вході й дані на виході (window.KQParser).
'use strict';
(() => {
// Знайомі продукти: [ключові слова, малюнок, алергени]
const KW = [
  [/яй?ц|яєч|huevo|(^|[^\p{L}])(eggs?|eier?)([^\p{L}]|$)|eigelb|eiweiß|egg yolk/u, "ic_egg", ["egg"]],
  [/вершков\S* сир|крем-сир|сир крем|маскарпоне|філадельф|cream cheese|queso crema|queso untable|frischkäse|mascarpone|philadelphia/u, "ic_cream_cheese", ["milk"]],
  [/кисломолоч|творог|рікот|сирк|cottage cheese|ricotta|requesón|quark|hüttenkäse/u, "ic_cottage", ["milk"]],
  [/бринз|фет[аиіу]|feta|тертий сир|сир тверд|моцарел|пармез|чедер|голланд|grated cheese|mozzarella|parmesan|parmesano|cheddar|queso rallado|reibekäse|geriebene\S* käse|gouda/u, "ic_grated", ["milk"]],
  [/молок|milk|leche|milch/u, "ic_milk", ["milk"]],
  [/йогурт|кефір|сметан|вершк|ряжан|yogh?urt|yogur|kefir|kéfir|cream|nata|sahne|schmand/u, "ic_yogurt", ["milk"]],
  [/масл\S* вершк|вершков\S* масл|масло(?!\p{L})|butter|mantequilla/u, null, ["milk"]],
  [/банан|banan|plátano/u, "ic_banana", []],
  [/лаваш|тортиль|піта|tortilla|wrap|pita|fladenbrot/u, "ic_lavash", ["gluten"]],
  [/хліб|тост|батон|булк|багет|bread|toast|baguette|tostada|(^|[^\p{L}])(pan)([^\p{L}]|$)|brot|brötchen/u, "ic_bread", ["gluten"]],
  [/вівсян|пластівц|гранол|мюслі|oats|oatmeal|granola|muesli|müsli|avena|copos|hafer|flocken/u, "ic_oats", ["gluten"]],
  [/борошн|мук[аиуі]|макарон|спагет|печив|манк|тіст|сухар|панірув|крекер|лапш|flour|pasta|spaghetti|biscuit|cookie|semolina|dough|breadcrumb|cracker|noodle|harina|espagueti|galleta|sémola|(^|[^\p{L}])(masa)([^\p{L}]|$)|pan rallado|fideo|mehl|nudel|keks|grieß|teig|paniermehl/u, null, ["gluten"]],
  [/огір|cucumber|pepino|gurke/u, "ic_cucumber", []],
  [/кетчуп|томатн\S* (соус|паст)|ketchup|tomato sauce|tomato paste|tomate frito|salsa de tomate|tomatensoße|tomatensauce|tomatenmark/u, "ic_ketchup", []],
  [/помідор|томат|черрі|tomato|tomate|cherry/u, "ic_tomato", []],
  [/солодк\S* перц|перець солодк|болгарськ|паприк|bell pepper|sweet pepper|pimiento|paprika/u, "ic_pepper", []],
  [/полуниц|суниц|strawberr|fresa|erdbeer/u, "ic_strawberry", ["berries"]],
  [/малин|чорниц|ягід|ягод|смородин|лохин|ожин|вишн|raspberr|blueberr|blackberr|berries|cherries|frambuesa|arándano|frutos rojos|cereza|(^|[^\p{L}])(moras?)([^\p{L}]|$)|himbeer|heidelbeer|blaubeer|beere|kirsch/u, "ic_strawberry", ["berries"]],
  [/виноград|grape|(^|[^\p{L}])(uvas?)([^\p{L}]|$)|traube/u, "ic_grapes", []],
  [/(^|[^\p{L}])мед(у|ом)?([^\p{L}]|$)|honey|(^|[^\p{L}])(miel)([^\p{L}]|$)|honig/u, "ic_honey", ["honey"]],
  [/шинк|ковбас|сосиск|бекон|ham|sausage|bacon|jamón|salchicha|chorizo|beicon|schinken|wurst|würstchen|speck/u, "ic_ham", []],
  [/кукурудз|sweetcorn|(^|[^\p{L}])(corn|maíz|mais)([^\p{L}]|$)/u, "ic_corn", []],
  [/(^|[^\p{L}])(сіль|солі)|(^|[^\p{L}])(salt|sal|salz)([^\p{L}]|$)/u, "ic_salt", []],
  [/авокадо|avocado|aguacate/u, "ic_avocado", []],
  [/яблу|apple|manzana|apfel|äpfel/u, "ic_apple", []],
  [/мандарин|апельсин|лимон|лайм|грейпфрут|tangerine|mandarin|orange|lemon|lime|grapefruit|naranja|limón|(^|[^\p{L}])(lima)([^\p{L}]|$)|pomelo|zitrone|limette/u, "ic_orange", ["citrus"]],
  [/морк|carrot|zanahoria|karotte|möhre/u, "ic_carrot", []],
  [/хумус|hummus/u, "ic_hummus", ["sesame"]],
  [/кунжут|тахін|sesame|tahini|sésamo|sesam|tahin/u, null, ["sesame"]],
  [/арахіс|peanut|cacahuete|maní|erdnuss/u, "ic_peanut_butter", ["peanut"]],
  [/горіх|мигдал|фундук|кеш.?ю|пекан|фісташ|almond|hazelnut|cashew|pecan|pistachio|walnut|(^|[^\p{L}])(nuts?)([^\p{L}]|$)|nuez|nueces|almendra|avellana|anacardo|pistacho|(?<!erd)nuss|(?<!erd)nüsse|mandel|pistazie/u, null, ["nuts"]],
  [/кокос|coconut|(^|[^\p{L}])(coco)([^\p{L}]|$)|kokos/u, "ic_coconut", ["nuts"]],
  [/родзин|ізюм|raisin|pasas|rosine/u, "ic_raisins", []],
  [/(^|[^\p{L}])сир|cheese|queso|käse/u, "ic_cheese", ["milk"]],
];
// Що робить дорослий: ніж, гаряче, техніка, сіль і мед
const MOM = /окріп|деко|вогн|вогонь|ножиц|кип’ят|\bcut\b|scissors|tray|fire|flame|flam|tijeras|blech|schere|feuer|(^|[^\p{L}])(на|по|роз|від|об)?ріж|нарізан|ножем|ніж(?!н)|натр|терк|духовк|запік|запеч|випік|смаж|сковор|пательн|(^|[^\p{L}])вар|кип|окроп|гаряч|плит|розігр|нагр|мікрохвил|блендер|міксер|гриль|тостер|температур|°|градус|друшляк|відцід|розпуст|(^|[^\p{L}])(сіль|солі|посол)|перц(ем|ю)? (чорн|мелен)|(^|[^\p{L}])мед|knife|chop|slice|dice|grate|oven|bake|fry|frying|pan\b|boil|simmer|hot\b|heat|stove|microwave|blend|mixer|toaster|grill|drain|melt|cuchillo|cort[ae]|pica|ralla|horno|hornea|fríe|fre[ií]r|sartén|hierv|herv|cuece|caliente|calienta|fuego|microondas|batidora|licuadora|tostadora|plancha|escurr|derrit|messer|schneid|reib|ofen|back|brat|pfanne|koch|sied|heiß|herd|erhitz|erwärm|mikrowelle|mixer|pürier|toaster|abgieß|schmelz|(^|[^\p{L}])(salt|sal|salz|honey|miel|honig|pepper|pimienta|pfeffer)([^\p{L}]|$)/u;
// Дії, які весело рахувати тапами
const TAP = /перемішай|розімни|розміша|збий|струси|потруси|вимісь|розтовчи|stir|mash|whisk|shake|knead|mix\b|mezcla|remueve|aplasta|bate|agita|amasa|rühr|zerdrück|schüttel|knet|misch/;
// Із них — саме мішання (підпис «Мішай!» на кнопці)
const STIR = /перемішай|розміша|stir|mix\b|mezcla|remueve|rühr|misch/;
// Ознаки рядка з продуктом: кількість або одиниця виміру
const UNIT = /\d|(^|[^\p{L}])(г|гр|кг|мл|л|ст|ч|ложк\S*|склян\S*|шт|щіпк\S*|зубч\S*|пучок|жмен\S*|упаков\S*|скибк\S*|банк\S*|пачк\S*|tbsp|tsp|cups?|oz|lb|pinch|cloves?|handful|cans?|slices?|tablespoons?|teaspoons?|cda|cdta|cucharad\S*|cuchar\S*|tazas?|pizca|dientes?|puñado|latas?|rebanadas?|el|tl|essl\S*|teel\S*|tassen?|prise|zehen?|bund|handvoll|dosen?|packung|scheiben?)([^\p{L}]|$)|за смаком|за бажанням|to taste|optional|opcional|al gusto|nach geschmack|nach belieben/u;
// Необов'язковий продукт
const OPT = /за бажанням|опціональн|не обов|необов|для подачі|для прикрас|можна без|\(?опц|optional|to serve|for serving|to garnish|opcional|para decorar|para servir|nach belieben|nach wunsch|zum garnieren|zum servieren/;

function kidify(s) {   // «Додайте» -> «Додай», «Покладіть» -> «Поклади», «Наріжте» -> «Наріж» (лише українські тексти)
  if (!/[а-яіїєґ]/i.test(s)) return s;
  return s.replace(/(\p{L}{2,})йте(?!\p{L})/gu, '$1й').replace(/(\p{L}{2,})іть(?!\p{L})/gu, '$1и')
    .replace(/(\p{L}{2,}[бвгґджзклмнпрстфхцчшщь])те(?!\p{L})/gu, '$1');
}
// Малюнок і алергени для назви продукту
function ingInfo(text) {
  const t = text.toLowerCase(); let img = null; const al = new Set();
  KW.forEach(([re, ic, a]) => { if (re.test(t)) { if (!img && ic) img = ic; a.forEach(x => al.add(x)); } });
  return {img, al: [...al]};
}
// Основа назви продукту, за якою його шукаємо в тексті кроку
const stem = label => { const w = label.toLowerCase().replace(/^[\d\s.,/½¼-]+/, '').match(/\p{L}{3,}/u); return w ? w[0].slice(0, Math.max(4, w[0].length - 2)) : ''; };

// Текст рецепта -> {title, ingr, steps}
function parseRecipe(raw) {
  const lines = raw.replace(/\r/g, '').split('\n').map(s => s.trim()).filter(Boolean);
  const ING_H = /^(інгредієнти|склад|продукти|що потрібно|вам знадобиться|знадобиться|нам знадобиться|для тіста|для начинки|для крему|ingredients|you will need|you need|ingredientes|necesitas|lo que necesitas|zutaten|du brauchst|ihr braucht|sie brauchen)\s*:?\s*$/i;
  const STEP_H = /^(приготування|спосіб приготування|як готувати|кроки|інструкція|процес|рецепт приготування|method|directions|instructions|steps|preparation|preparación|elaboración|pasos|instrucciones|modo de preparación|zubereitung|anleitung|schritte|so geht's|so geht es)\s*:?\s*$/i;
  const hasHeads = lines.some(l => ING_H.test(l)) || lines.some(l => STEP_H.test(l));
  let title = '', mode = null; const ingL = [], stepL = [];
  lines.forEach((l, n) => {
    if (ING_H.test(l)) { mode = 'i'; return; }
    if (STEP_H.test(l)) { mode = 's'; return; }
    const clean = l.replace(/^[-•*·–—]\s*/, '');
    const numbered = /^(\d+[.)]|(крок|step|paso|schritt)\s*\d+)/i.test(l);
    const looksIng = !numbered && clean.length < 70 && (UNIT.test(clean.toLowerCase()) || /^[-•*·–]/.test(l)) && !/[.!?]$/.test(clean);
    if (!title && n === 0 && !looksIng && !numbered && l.length < 70 && !/[.!]$/.test(l)) { title = l.replace(/[:]$/, ''); return; }
    let m = mode;
    if (!hasHeads) m = looksIng ? 'i' : 's';
    else if (!m) m = looksIng ? 'i' : 's';
    else if (m === 'i' && numbered && !looksIng) m = 's';
    (m === 'i' ? ingL : stepL).push(clean);
  });
  const ingr = ingL.map(l => { const opt = OPT.test(l.toLowerCase()); const label = l.replace(/\(?\s*(за бажанням|опціонально|необов.язково|для подачі|optional|to serve|opcional|para servir|nach belieben)\s*\)?/gi, '').replace(/\s{2,}/g, ' ').trim();
    const inf = ingInfo(label); return {label, img: inf.img, al: inf.al, opt, n: 0, a: null}; });
  const steps = [];
  stepL.forEach(p => {
    p = p.replace(/^(\d+[.)]\s*|(крок|step|paso|schritt)\s*\d+\s*[:.)-]?\s*)/i, '');
    p.split(/(?<=[.!?])\s+(?=[А-ЯІЇЄҐA-ZÁÉÍÓÚÑÄÖÜ¡¿])/u).forEach(sen => {
      sen = sen.trim(); if (sen.length < 3) return;
      const low = sen.toLowerCase(), mom = true; // Дитячі дії обирає дорослий після перевірки.
      // алерген, згаданий лише в кроці («прикрасьте ягодами»), теж стає продуктом, щоб фільтр його бачив
      KW.forEach(([re, ic, al]) => { if (!al.length) return; const m = low.match(re);
        if (!m || ingr.some(g => re.test(g.label.toLowerCase()))) return;
        const w = (low.slice(m.index).match(/\p{L}[\p{L}'’-]*/u) || [''])[0];
        ingr.push({label: w, img: ic, al: [...al], opt: OPT.test(low), n: 0, a: null}); });
      const text = mom ? sen : kidify(sen);
      steps.push(Object.assign({text, mom, img: null}, stepLinks(text, mom, ingr)));
    });
  });
  return {title, ingr, steps};
}

// Зв'язки кроку з продуктами: малюнки, лічильник тапів і продукт, без якого крок зникає
// (якщо в кроці згадано лише необов'язкові продукти).
function stepLinks(text, mom, ingr) {
  const low = text.toLowerCase();
  const used = ingr.map((g, j) => [g, j]).filter(([g]) => { const s = stem(g.label); return s && low.includes(s); });
  return {
    need: used.length && used.every(([g]) => g.opt) ? used[0][1] : null,
    icons: used.map(([g]) => g.img).filter(Boolean).slice(0, 3),
    tap: !mom && TAP.test(low) ? 10 : 0,
  };
}

// Що лишається після готування: 'peel' (шкірка), 'shell' (шкаралупа) або null
function leftovers(ingr) {
  const t = ingr.map(g => g.label.toLowerCase()).join(' ');
  if (/банан|мандарин|апельсин|banan|plátano|mandarin|naranja|orange|tangerine/.test(t)) return 'peel';
  if (/яй?ц|яєч|huevo|(^|[^\p{L}])(eggs?|eier?)([^\p{L}]|$)/u.test(t)) return 'shell';
  return null;
}

window.KQParser = {isStir: text => STIR.test(text.toLowerCase()), danger: text => MOM.test(text.toLowerCase()), parseRecipe, ingInfo, stepLinks, leftovers};
})();
