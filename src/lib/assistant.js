import { addDays, dayLabel, monthLabel, monthOf, shiftMonth, shiftsWord, weekdayFull } from './dates.js';
import { getLang, L, t } from './i18n.js';
import { avgRevenue, calcBonus, dayInfo, forecast, goalPlan, nextTier, pct, settle, summarizeMonth, termsAt, toNumber, uah } from './payroll.js';

export const SUGGESTIONS = [
  L('Як зробити матча лате?'),
  L('Еспресо кислить, що робити?'),
  L('Придумай зимовий напій для меню'),
  L('Скільки я вже маю за цей місяць?'),
  L('Яка каса потрібна, щоб вийти на 30 000 ₴?'),
];

// Лише власні цифри баристи. Імені, пошти, телефону й назви закладу тут немає.
export function buildContext({ settings, shifts, payouts, today }) {
  const month = monthOf(today);
  const sum = summarizeMonth(month, settings, shifts, today);
  const prevMonth = shiftMonth(month, -1);
  const prev = summarizeMonth(prevMonth, settings, shifts, today);
  const upcoming = Array.from({ length: 21 }, (_, i) => dayInfo(addDays(today, i), settings, shifts));
  return {
    today, month, sum, prevMonth, prev, upcoming,
    terms: termsAt(settings, today),
    goal: Number(settings.monthlyGoal) || 0,
    forecast: forecast(sum),
    money: settle(sum.earned, payouts, month),
    prevMoney: settle(prev.earned, payouts, prevMonth),
  };
}

export function termsText(x) {
  const share = x.bonusSplit > 1 ? ` ${t('Бонус ділиться на барист: {0}.', x.bonusSplit)}` : '';
  const head = `${t('Ставка {0} за зміну.', uah(x.baseRate))} `;
  switch (x.bonusMode) {
    case 'none': return `${head}${t('Відсотка від каси немає.')}`;
    case 'single': return `${head}${t('Відсоток від каси: {0}.', pct(x.singlePercent))}${share}`;
    case 'overThreshold': return `${head}${t('{0} із суми понад {1}.', pct(x.tierHighPercent), uah(x.tierThreshold))}${share}`;
    case 'tiered': return `${head}${t('{0} до {1}, далі {2} з усієї каси.', pct(x.tierLowPercent), uah(x.tierThreshold), pct(x.tierHighPercent))}${share}`;
    default: return `${head}${t('Шкала: {0}.', x.bonusTiers.map((y) => t('від {0} {1}', uah(y.min), pct(y.percent))).join(', '))}${share}`;
  }
}

// ---------- Запасні відповіді, коли ШІ недоступний ----------
const RECIPES = [
  [/матч|matcha/, L(`Матча лате, 300 мл:
1. Просійте 3 г матчі в суху чашу.
2. Додайте 50 мл води 70–80 °C. Окріп дає гіркоту.
3. Збийте вінчиком рухами «W» 20–30 секунд, до дрібної піни без грудок.
4. Збийте 220 мл молока до 55–60 °C і влийте в матчу.
Холодна: та сама матча, склянка льоду, 180 мл холодного молока, матчу лийте зверху.`)],
  [/раф|\braf\b/, L(`Раф, 300 мл: еспресо 36 г, 200 мл вершків 10–11%, 10 г ванільного цукру. Усе разом в один пітчер і збийте парою до 60–65 °C, до однорідної густої текстури без великої піни.`)],
  [/капучин|капучін|cappuc/, L(`Капучино, 200 мл: еспресо 36 г і 140 мл холодного молока. Збийте з пінкою 1,5–2 см до 55–62 °C, розкрутіть у пітчері й одразу влийте.`)],
  [/флет|flat white/, L(`Флет вайт, 180 мл: подвійний еспресо 36 г і 130 мл молока з тонкою пінкою до 0,5 см, 55–60 °C. Смак кави має бути виразніший, ніж у капучино.`)],
  [/колд.?брю|cold.?brew/, L(`Колд-брю: 100 г кави грубого помелу на 800 мл холодної води, 12–18 годин у холодильнику, процідити. Це концентрат: подавайте 1:1 з водою або молоком, з льодом. Зберігайте до 3 днів у холоді.`)],
  [/тонік|tonic/, L(`Еспресо-тонік: склянка льоду, 150 мл холодного тоніка, зверху повільно 36 г еспресо. Лийте по ложці або льоду, інакше сильно піниться.`)],
  [/бамбл|bumble/, L(`Бамбл: лід, 15 мл карамельного сиропу, 150 мл апельсинового соку, зверху повільно 36 г еспресо, щоб лишилися шари.`)],
  [/какао|гарячий шоколад|cocoa|hot chocolate/, L(`Какао, 300 мл: 15 г какао і 10–15 г цукру розмішайте з 40 мл гарячої води до пасти, потім додайте 230 мл молока, збитого до 60 °C.`)],
  [/американо|americano/, L(`Американо, 200 мл: 160 мл води 85–90 °C, зверху еспресо 36 г. Якщо лити каву у воду, крема лишиться.`)],
  [/мокко|мока|mocha/, L(`Мокко, 300 мл: 20 г шоколаду або соусу розмішайте з 36 г гарячого еспресо, додайте 220 мл молока, збитого до 60 °C.`)],
  [/латте(?!.?арт)|лате(?!.?арт)|latte(?!.?art)/, L(`Лате, 300 мл: еспресо 36 г і 230 мл молока з пінкою близько 1 см, 55–62 °C. Айс-лате: лід, 180 мл холодного молока, зверху еспресо.`)],
];
const COFFEE = [
  [/sour|acidic|кисл|недоекстр|водянист|швидко (тече|ллє)/, L(`Еспресо кислить або тече надто швидко. Це недоекстракція. Змінюйте щось одне за раз:
1. Помел дрібніше на один крок.
2. Вихід більший: замість 1:2 спробуйте 1:2,2.
3. Перевірте температуру, зазвичай 92–94 °C. Для світлої обсмажки вище.
Орієнтир: 18 г кави, 36 г напою за 25–30 секунд.`)],
  [/bitter|гірч|гірк|переекстр|повільно (тече|ллє)|капає/, L(`Еспресо гірчить або ледве капає. Це переекстракція:
1. Помел грубіше на один крок.
2. Вихід менший: зупиняйте ближче до 1:2.
3. Знизьте температуру на 1–2 °C.
4. Промийте групу й перевірте чистоту кошика, старі олії теж дають гіркоту.`)],
  [/channel|spray|канал|бризк|нерівн/, L(`Бризки й нерівний потік свідчать про каналювання. Розбийте грудки, розподіліть каву рівно, темперуйте строго горизонтально. Кошик має бути сухим, а доза відповідати його розміру.`)],
  [/steam|milk|froth|молок|пін|латте.?арт|спін|флет/, L(`Молоко: холодне, 4–6 °C, холодний пітчер. Повітря додавайте лише перші 2–4 секунди, далі крутіть вир. Зупиняйтеся на 55–62 °C, коли пітчер уже гаряче тримати. Вище 65–70 °C солодкість зникає. Для латте пінка близько 1 см, для капучино 1,5–2 см. Рослинне молоко краще гріти до 55–60 °C.`)],
  [/grind|dial|помел|млин|налаштува.*(ран|кав)|дозув/, L(`Ранкове налаштування помелу: зважте дозу (часто 18 г), пропустіть 1–2 дози після зміни помелу, зробіть шот і виміряйте вихід та час. Ціль для старту: 1:2 за 25–30 секунд. Швидше: дрібніше. Повільніше: грубіше. Потім вирішуйте за смаком. Перевіряйте ще раз, коли змінюється погода або відкрили нову пачку.`)],
  [/clean|closing|чист|кафіз|закри(ти|ття) зміни|промив|чек.?лист/, L(`Закриття зміни:
1. Зворотна промивка груп із засобом, потім чистою водою.
2. Кошики й холдери замочити, сітки протерти.
3. Паровики: продути, протерти, перевірити отвори.
4. Млин: прибрати залишки, бункер протерти насухо.
5. Холодильник: дати на молоці, маркування.
6. Порахувати касу у вкладці «Каса» й записати її у зміну.`)],
  [/filter|pour.?over|aeropress|фільтр|v60|аеропрес|пуровер|батч/, L(`Фільтр: 60 г кави на літр води, 92–96 °C. Для V60: 15 г кави на 250 г води, блум 30–45 секунд, загалом 2:30–3:30. Кисло: дрібніше або довше. Гірко чи в'яже: грубіше.`)],
  [/скільки.*(коф|кав).*(пач|кілограм|кг)|з (кіло|1 ?кг|кг)/, L(`З 1 кг кави виходить близько 55 порцій по 18 г. Якщо відняти 3–5% на налаштування й втрати, рахуйте 52–53 подвійні еспресо.`)],
  [/complain|unhappy|customer|guest|конфлікт|скарж|незадовол|гість|клієнт/, L(`Гість незадоволений: вислухайте, коротко вибачтеся й запропонуйте переробити напій. Не сперечайтеся про смак, краще спитайте, що саме не так: кисло, гірко, холодно. Якщо просять повернути гроші, дійте за правилами закладу й запишіть випадок у нотатку до зміни.`)],
];

function moneyIn(text) {
  const m = text.match(/(\d[\d\s]*(?:[.,]\d+)?)\s*(тис|к(?![а-яіїєґ])|k(?![a-z]))?/i);
  if (!m) return 0;
  return toNumber(m[1]) * (m[2] ? 1000 : 1);
}

function goalText(goal, c) {
  const plan = goalPlan(goal, c.sum, c.terms);
  if (plan.status === 'done') return t('Ціль {0} уже виконана: зароблено {1}.', uah(goal), uah(c.sum.earned));
  const parts = [t('До {0} бракує {1}.', uah(goal), uah(plan.left))];
  if (plan.status === 'noShifts') parts.push(t('Запланованих змін цього місяця більше немає, тож допоможе лише заміна.'));
  else if (plan.status === 'byRate') parts.push(t('Вистачить ставки за зміни, що лишилися: {0}.', shiftsWord(plan.shifts)));
  else if (plan.status === 'impossible') parts.push(t('Лишилося: {0}, але за вашими умовами каса цього не закриє. Ще {1} можна добрати замінами.', shiftsWord(plan.shifts), uah(plan.gap)));
  else {
    const avg = avgRevenue(c.sum);
    parts.push(t('Потрібна каса близько {0} за зміну. Лишилося: {1}.', uah(plan.revenue), shiftsWord(plan.shifts)));
    if (avg) parts.push(t('Зараз ваша середня каса {0}.', uah(avg)));
    if (plan.unreal) parts.push(t('Самою касою це навряд чи закрити. Одна заміна додасть близько {0}.', uah(c.terms.baseRate + calcBonus(avg, c.terms).bonus)));
  }
  return parts.join(' ');
}

const owed = (label, m) => `${label}: ${t('до виплати {0}, уже виплачено {1}, {2}.', uah(m.due), uah(m.paid), m.left >= 0 ? t('залишилось {0}', uah(m.left)) : t('переплата {0}', uah(-m.left)))}`;

// Правила нижче знають українську й англійську. Для решти мов додаємо до запитання українське слово-відповідник.
const WORDS = {
  pl: [[/wyjść na|osiągnąć|\bcel\b/, 'вийти на'], [/zarob|zarab|wypłat|pensj/, 'зарплата'], [/zaliczk|dług|zostało do|wypłacon/, 'аванс'], [/utarg/, 'каса'], [/woln[eya]|odpocz/, 'вихідні'], [/grafik|najbliższ\w* zmian|pracuję/, 'графік'], [/napiw/, 'чайові'], [/prognoz/, 'прогноз'], [/poprzedni|zeszł/, 'минулий'], [/stawk/, 'ставка'], [/\bile\b/, 'скільки'], [/kwaśn/, 'кисле'], [/gorzk/, 'гірке'], [/miele|młyn/, 'помел'], [/mlek|piank/, 'молоко'], [/czyszcz|zamknięci|sprząta/, 'чистка'], [/gość|gości|klient/, 'гість'], [/filtr|przelew/, 'фільтр'], [/mokk|mokka/, 'мокко']],
  de: [[/\bziel\b|zu erreichen|auf .*komm/, 'вийти на'], [/verdien|\blohn|gehalt/, 'зарплата'], [/vorschuss|schuld|auszahl/, 'аванс'], [/umsatz/, 'каса'], [/\bfrei|freie/, 'вихідні'], [/\bplan\b|(nächste|meine)\w* schicht|arbeite ich/, 'графік'], [/trinkgeld/, 'чайові'], [/prognose/, 'прогноз'], [/letzten? monat|vorigen/, 'минулий'], [/grundlohn/, 'ставка'], [/wie viel/, 'скільки'], [/sauer/, 'кисле'], [/bitter/, 'гірке'], [/mahl|mühle/, 'помел'], [/milch|schaum/, 'молоко'], [/reinig|schichtende|putz/, 'чистка'], [/gast|gäste|kunde/, 'гість'], [/kakao/, 'какао'], [/mokka/, 'мокко']],
  cs: [[/\bcíl|dostal|dosáhn/, 'вийти на'], [/vyděl|výplat|\bplat/, 'зарплата'], [/záloh|dluh|vyplacen/, 'аванс'], [/tržb/, 'каса'], [/voln[oa]/, 'вихідні'], [/rozvrh|(další|příští|moje|nejbližší) směn|pracuji/, 'графік'], [/spropit/, 'чайові'], [/prognóz/, 'прогноз'], [/minul/, 'минулий'], [/sazb/, 'ставка'], [/kolik/, 'скільки'], [/kysel/, 'кисле'], [/hořk/, 'гірке'], [/mlet|mlýn/, 'помел'], [/mlék|pěn/, 'молоко'], [/čišt|čist|zavír|úklid/, 'чистка'], [/\bhost|zákazn/, 'гість'], [/filtr/, 'фільтр'], [/kakao/, 'какао']],
  es: [[/objetivo|llegar a/, 'вийти на'], [/ganad|gano|sueldo|salario/, 'зарплата'], [/anticipo|me deben|pagad/, 'аванс'], [/\bcaja\b/, 'каса'], [/días? libres?|descans/, 'вихідні'], [/horario|(próximo|siguiente|mi)s? turno|cuándo trabajo/, 'графік'], [/propina/, 'чайові'], [/previsi/, 'прогноз'], [/mes pasado|anterior/, 'минулий'], [/tarifa/, 'ставка'], [/cuánto/, 'скільки'], [/ácid/, 'кисле'], [/amarg/, 'гірке'], [/molienda|molino|moler/, 'помел'], [/leche|espuma/, 'молоко'], [/limpi|cierre|cerrar/, 'чистка'], [/cliente/, 'гість'], [/filtro/, 'фільтр'], [/cacao/, 'какао'], [/\bmoca/, 'мокко']],
  it: [[/obiettivo|arrivare a/, 'вийти на'], [/guadagn|stipendio/, 'зарплата'], [/anticip|mi devono|pagat/, 'аванс'], [/incass/, 'каса'], [/giorni? liber|ripos/, 'вихідні'], [/orario|(prossim[oi]|mi[eo]i?) turn|quando lavoro/, 'графік'], [/\bmanc[ei]\b/, 'чайові'], [/prevision/, 'прогноз'], [/mese scorso|passato/, 'минулий'], [/\bpaga\b/, 'ставка'], [/quanto/, 'скільки'], [/acid/, 'кисле'], [/amar[oa]/, 'гірке'], [/macin/, 'помел'], [/\blatte (freddo|montat)|montare|schiuma/, 'молоко'], [/puli|chiusura|chiudere/, 'чистка'], [/client/, 'гість'], [/filtro/, 'фільтр'], [/cacao/, 'какао']],
};
const plain = (text) => {
  const q = text.toLowerCase().replace(/[’ʼ`]/g, "'");
  return [q, ...(WORDS[getLang()] || []).filter(([re]) => re.test(q)).map(([, word]) => word)].join(' ');
};

// Точний розрахунок за записами баристи або null, якщо питання не про гроші й графік.
function moneyAnswer(text, c) {
  const q = plain(text);
  const amount = moneyIn(q);
  if (/вийти на|щоб (отримати|заробити|мати|було)|ціль|бракує|потрібна каса|to (reach|earn|get to)|goal/.test(q)) {
    const goal = amount >= 1000 ? amount : c.goal;
    return goal ? goalText(goal, c) : t('Напишіть суму, наприклад: «Яка каса потрібна, щоб вийти на 30 000?». Постійну ціль можна зберегти в налаштуваннях.');
  }
  if (/винн|виплат|аванс|залиш|борг|owe|payout|advance/.test(q)) {
    return [
      c.prevMoney.due || c.prevMoney.paid ? owed(monthLabel(c.prevMonth), c.prevMoney) : '',
      owed(monthLabel(c.month), c.money),
      t('Аванси, зарплату, премії та штрафи записуйте у вкладці «Статистика».'),
    ].filter(Boolean).join('\n');
  }
  if (/кас[аиіуо]|revenue|sales/.test(q) && amount >= 1000) {
    const { percent, bonus } = calcBonus(amount, c.terms);
    const next = nextTier(amount, c.terms);
    return `${t('З каси {0}: ставка {1} + {2} ({3}) = {4} за зміну.', uah(amount), uah(c.terms.baseRate), uah(bonus), pct(percent), uah(c.terms.baseRate + bonus))}${next ? ` ${t('До {0} бракує {1} каси.', pct(next.percent), uah(next.left))}` : ''}`;
  }
  if (/вихідн|відпочи|days? off/.test(q)) {
    const days = c.upcoming.filter((d) => !d.isWorking).slice(0, 4);
    return days.length ? t('Найближчі вихідні: {0}.', days.map((d) => `${dayLabel(d.key)} (${weekdayFull(d.key)})`).join(', ')) : t('У найближчі три тижні вихідних немає.');
  }
  if (/графік|зміна|зміни|працюю|робоч|schedule|next shift/.test(q) && !/скільки/.test(q)) {
    const days = c.upcoming.filter((d) => d.isWorking).slice(0, 5);
    return days.length ? t('Найближчі зміни: {0}.', days.map((d) => dayLabel(d.key)).join(', ')) : t('У найближчі три тижні змін немає. Перевірте графік.');
  }
  if (/прогноз|буде (за|в|у)|вийде за|forecast/.test(q)) return t('Прогноз на {0}: близько {1}. Уже зароблено {2}, попереду {3}.', monthLabel(c.month), uah(Math.round(c.forecast)), uah(c.sum.earned), shiftsWord(c.sum.planned.length));
  if (/минул|last month/.test(q)) return t('{0}: {1} за {2}, чайові {3}.', monthLabel(c.prevMonth), uah(c.prev.earned), shiftsWord(c.prev.worked.length), uah(c.prev.tips));
  if (/чайов|\btips\b/.test(q)) return t('Чайові цього місяця: {0}. У зарплату вони не входять.', uah(c.sum.tips));
  if (/умов|ставк|відсот|як рах|чому.*(зарплат|стільки|менше)|my rate/.test(q)) return `${termsText(c.terms)}\n${t('Цього місяця: {0} ставки + {1} від каси = {2}.', uah(c.sum.base), uah(c.sum.bonus), uah(c.sum.earned))}`;
  if (/зароб|зарплат|(^|\s)зп|скільки.*(маю|отрим|вийшло|грош)|earn|salary|made this month/.test(q)) {
    return [
      t('{0}: {1} за {2}.', monthLabel(c.month), uah(c.sum.earned), shiftsWord(c.sum.worked.length)),
      t('Ставка {0}, від каси {1}. Чайові окремо: {2}.', uah(c.sum.base), uah(c.sum.bonus), uah(c.sum.tips)),
      t('Прогноз на місяць: {0}.', uah(Math.round(c.forecast))),
      c.sum.missing.length ? t('Каса не записана: {0}. Бонус може бути більшим.', shiftsWord(c.sum.missing.length)) : '',
    ].filter(Boolean).join('\n');
  }
  return null;
}

function coffeeAnswer(text) {
  const q = plain(text);
  const fix = COFFEE.find(([re]) => re.test(q));
  const recipe = RECIPES.find(([re]) => re.test(q));
  // «Як зробити матчу з молоком» це рецепт, а «збити молоко для лате» ні.
  if (recipe && !(fix && /sour|bitter|steam|froth|art|кисл|гірч|гірк|зби|спін|арт/.test(q))) return t(recipe[1]);
  return fix ? t(fix[1]) : null;
}

export function localAnswer(text, c) {
  const money = /зарплат|зароб|вихідн|винн|каса|каси|касу|salary|earn|revenue|days? off/.test(plain(text));
  return (money ? moneyAnswer(text, c) || coffeeAnswer(text) : coffeeAnswer(text) || moneyAnswer(text, c))
    || t('На це без ШІ відповісти не можу. Спробуйте трохи пізніше або спитайте про зарплату, графік, рецепт напою, помел чи молоко.');
}

// Цифри йдуть до ШІ лише тоді, коли розмова про гроші чи графік. Ім'я й контакти не йдуть ніколи.
export function moneyFacts(history, c) {
  const asked = history.filter((m) => m.role === 'user').map((m) => m.text);
  const about = asked.some((t) => /зарплат|зароб|грош|грив|грн|₴|кас[аиіуо](\s|$|[?.,!])|чайов|аванс|премі|штраф|винн|виплат|вихідн|графік|моя зміна|мої зміни|ставк|ціль|прогноз|salary|earn|money|\btips\b|revenue|schedule|my shift|days? off|payout/.test(plain(t)) || moneyAnswer(t, c));
  if (!about) return '';
  const day = (d) => `${d.key}: ${d.isWorking ? 'зміна' : 'вихідний'}`;
  const exact = moneyAnswer(asked.at(-1), c);
  return `Сьогодні ${c.today}. Суми в гривнях.
Умови: ${termsText(c.terms)}
${c.month}: зароблено ${c.sum.earned}, ставка ${c.sum.base}, від каси ${c.sum.bonus}, каса ${c.sum.revenue}, чайові ${c.sum.tips}, змін ${c.sum.worked.length}, без записаної каси ${c.sum.missing.length}, попереду змін ${c.sum.planned.length}, прогноз ${c.forecast}.
Виплати за ${c.month}: до виплати ${c.money.due}, виплачено ${c.money.paid}, залишок ${c.money.left}, штрафи ${c.money.fines}, премії ${c.money.bonus}.
${c.prevMonth}: зароблено ${c.prev.earned}, змін ${c.prev.worked.length}, залишок до виплати ${c.prevMoney.left}.
${c.goal ? `Ціль: ${c.goal}. ${goalText(c.goal, c)}` : 'Ціль не задана.'}
Зміни цього місяця: ${c.sum.worked.map((d) => `${d.key} каса ${d.revenue} зарплата ${d.total}`).join('; ') || 'немає'}.
Найближчі дні: ${c.upcoming.slice(0, 14).map(day).join('; ')}.${exact ? `\nТочний розрахунок застосунку на останнє запитання: ${exact}` : ''}`;
}
