import { addDays, dayLabel, diffDays, monthLabel, monthOf, shiftMonth, shiftsWord, weekdayFull } from './dates.js';
import { avgRevenue, calcBonus, dayInfo, forecast, goalPlan, nextTier, settle, summarizeMonth, termsAt, toNumber, uah } from './payroll.js';

export const SUGGESTIONS = [
  'Як зробити матча лате?',
  'Еспресо кислить, що робити?',
  'Придумай зимовий напій для меню',
  'Скільки я вже маю за цей місяць?',
  'Яка каса потрібна, щоб вийти на 30 000 ₴?',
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

const pct = (n) => `${String(n).replace('.', ',')}%`;

export function termsText(t) {
  const share = t.bonusSplit > 1 ? ` Відсоток ділиться на ${t.bonusSplit} барист.` : '';
  const head = `Ставка ${uah(t.baseRate)} за зміну. `;
  switch (t.bonusMode) {
    case 'none': return `${head}Відсотка від каси немає.`;
    case 'single': return `${head}Відсоток від каси: ${pct(t.singlePercent)}.${share}`;
    case 'overThreshold': return `${head}${pct(t.tierHighPercent)} із суми понад ${uah(t.tierThreshold)}.${share}`;
    case 'tiered': return `${head}${pct(t.tierLowPercent)} до ${uah(t.tierThreshold)}, далі ${pct(t.tierHighPercent)} з усієї каси.${share}`;
    default: return `${head}Шкала: ${t.bonusTiers.map((x) => `від ${uah(x.min)} ${pct(x.percent)}`).join(', ')}.${share}`;
  }
}

// ---------- Запасні відповіді, коли ШІ недоступний ----------
const RECIPES = [
  [/матч/, `Матча лате, 300 мл:
1. Просійте 3 г матчі в суху чашу.
2. Додайте 50 мл води 70–80 °C. Окріп дає гіркоту.
3. Збийте вінчиком рухами «W» 20–30 секунд, до дрібної піни без грудок.
4. Збийте 220 мл молока до 55–60 °C і влийте в матчу.
Холодна: та сама матча, склянка льоду, 180 мл холодного молока, матчу лийте зверху.`],
  [/раф/, `Раф, 300 мл: еспресо 36 г, 200 мл вершків 10–11%, 10 г ванільного цукру. Усе разом в один пітчер і збийте парою до 60–65 °C, до однорідної густої текстури без великої піни.`],
  [/капучин|капучін/, `Капучино, 200 мл: еспресо 36 г і 140 мл холодного молока. Збийте з пінкою 1,5–2 см до 55–62 °C, розкрутіть у пітчері й одразу влийте.`],
  [/флет/, `Флет вайт, 180 мл: подвійний еспресо 36 г і 130 мл молока з тонкою пінкою до 0,5 см, 55–60 °C. Смак кави має бути виразніший, ніж у капучино.`],
  [/колд.?брю|cold.?brew/, `Колд-брю: 100 г кави грубого помелу на 800 мл холодної води, 12–18 годин у холодильнику, процідити. Це концентрат: подавайте 1:1 з водою або молоком, з льодом. Зберігайте до 3 днів у холоді.`],
  [/тонік/, `Еспресо-тонік: склянка льоду, 150 мл холодного тоніка, зверху повільно 36 г еспресо. Лийте по ложці або льоду, інакше сильно піниться.`],
  [/бамбл/, `Бамбл: лід, 15 мл карамельного сиропу, 150 мл апельсинового соку, зверху повільно 36 г еспресо, щоб лишилися шари.`],
  [/какао|гарячий шоколад/, `Какао, 300 мл: 15 г какао і 10–15 г цукру розмішайте з 40 мл гарячої води до пасти, потім додайте 230 мл молока, збитого до 60 °C.`],
  [/американо/, `Американо, 200 мл: 160 мл води 85–90 °C, зверху еспресо 36 г. Якщо лити каву у воду, крема лишиться.`],
  [/мокко|мока/, `Мокко, 300 мл: 20 г шоколаду або соусу розмішайте з 36 г гарячого еспресо, додайте 220 мл молока, збитого до 60 °C.`],
  [/латте(?!.?арт)|лате(?!.?арт)/, `Лате, 300 мл: еспресо 36 г і 230 мл молока з пінкою близько 1 см, 55–62 °C. Айс-лате: лід, 180 мл холодного молока, зверху еспресо.`],
];
const COFFEE = [
  [/кисл|недоекстр|водянист|швидко (тече|ллє)/, `Еспресо кислить або тече надто швидко. Це недоекстракція. Змінюйте щось одне за раз:
1. Помел дрібніше на один крок.
2. Вихід більший: замість 1:2 спробуйте 1:2,2.
3. Перевірте температуру, зазвичай 92–94 °C. Для світлої обсмажки вище.
Орієнтир: 18 г кави, 36 г напою за 25–30 секунд.`],
  [/гірч|гірк|переекстр|повільно (тече|ллє)|капає/, `Еспресо гірчить або ледве капає. Це переекстракція:
1. Помел грубіше на один крок.
2. Вихід менший: зупиняйте ближче до 1:2.
3. Знизьте температуру на 1–2 °C.
4. Промийте групу й перевірте чистоту кошика, старі олії теж дають гіркоту.`],
  [/канал|бризк|нерівн/, `Бризки й нерівний потік свідчать про каналювання. Розбийте грудки, розподіліть каву рівно, темперуйте строго горизонтально. Кошик має бути сухим, а доза відповідати його розміру.`],
  [/молок|пін|латте.?арт|спін|флет/, `Молоко: холодне, 4–6 °C, холодний пітчер. Повітря додавайте лише перші 2–4 секунди, далі крутіть вир. Зупиняйтеся на 55–62 °C, коли пітчер уже гаряче тримати. Вище 65–70 °C солодкість зникає. Для латте пінка близько 1 см, для капучино 1,5–2 см. Рослинне молоко краще гріти до 55–60 °C.`],
  [/помел|млин|налаштува.*(ран|кав)|дозув/, `Ранкове налаштування помелу: зважте дозу (часто 18 г), пропустіть 1–2 дози після зміни помелу, зробіть шот і виміряйте вихід та час. Ціль для старту: 1:2 за 25–30 секунд. Швидше: дрібніше. Повільніше: грубіше. Потім вирішуйте за смаком. Перевіряйте ще раз, коли змінюється погода або відкрили нову пачку.`],
  [/чист|кафіз|закри(ти|ття) зміни|промив|чек.?лист/, `Закриття зміни:
1. Зворотна промивка груп із засобом, потім чистою водою.
2. Кошики й холдери замочити, сітки протерти.
3. Паровики: продути, протерти, перевірити отвори.
4. Млин: прибрати залишки, бункер протерти насухо.
5. Холодильник: дати на молоці, маркування.
6. Порахувати касу у вкладці «Каса» й записати її у зміну.`],
  [/фільтр|v60|аеропрес|пуровер|батч/, `Фільтр: 60 г кави на літр води, 92–96 °C. Для V60: 15 г кави на 250 г води, блум 30–45 секунд, загалом 2:30–3:30. Кисло: дрібніше або довше. Гірко чи в'яже: грубіше.`],
  [/скільки.*(коф|кав).*(пач|кілограм|кг)|з (кіло|1 ?кг|кг)/, `З 1 кг кави виходить близько 55 порцій по 18 г. Якщо відняти 3–5% на налаштування й втрати, рахуйте 52–53 подвійні еспресо.`],
  [/конфлікт|скарж|незадовол|гість|клієнт/, `Гість незадоволений: вислухайте, коротко вибачтеся й запропонуйте переробити напій. Не сперечайтеся про смак, краще спитайте, що саме не так: кисло, гірко, холодно. Якщо просять повернути гроші, дійте за правилами закладу й запишіть випадок у нотатку до зміни.`],
];

function moneyIn(text) {
  const m = text.match(/(\d[\d\s]*(?:[.,]\d+)?)\s*(тис|к(?![а-яіїєґ])|k)?/i);
  if (!m) return 0;
  return toNumber(m[1]) * (m[2] ? 1000 : 1);
}

function goalText(goal, c) {
  const plan = goalPlan(goal, c.sum, c.terms);
  if (plan.status === 'done') return `Ціль ${uah(goal)} уже виконана: зароблено ${uah(c.sum.earned)}.`;
  const head = `До ${uah(goal)} бракує ${uah(plan.left)}. `;
  if (plan.status === 'noShifts') return `${head}Запланованих змін цього місяця більше немає, тож допоможе лише заміна.`;
  if (plan.status === 'byRate') return `${head}Вистачить самої ставки за ${shiftsWord(plan.shifts)}, що лишилися.`;
  if (plan.status === 'impossible') return `${head}Лишилося ${shiftsWord(plan.shifts)}, але за вашими умовами каса цього не закриє. Ще ${uah(plan.gap)} можна добрати замінами.`;
  const avg = avgRevenue(c.sum);
  return `${head}Лишилося ${shiftsWord(plan.shifts)}, у кожну потрібна каса близько ${uah(plan.revenue)}.${avg ? ` Зараз ваша середня каса ${uah(avg)}.` : ''}${plan.unreal ? ` Самою касою це навряд чи закрити. Одна заміна додасть близько ${uah(c.terms.baseRate + calcBonus(avg, c.terms).bonus)}.` : ''}`;
}

const owed = (label, m) =>
  `${label}: до виплати ${uah(m.due)}, уже виплачено ${uah(m.paid)}, ${m.left >= 0 ? `залишилось ${uah(m.left)}` : `переплата ${uah(-m.left)}`}.`;

const plain = (text) => text.toLowerCase().replace(/[’ʼ`]/g, "'");

// Точний розрахунок за записами баристи або null, якщо питання не про гроші й графік.
function moneyAnswer(text, c) {
  const q = plain(text);
  const amount = moneyIn(q);

  if (/вийти на|щоб (отримати|заробити|мати|було)|ціль|бракує|потрібна каса/.test(q)) {
    const goal = amount >= 1000 ? amount : c.goal;
    return goal ? goalText(goal, c) : 'Напишіть суму, наприклад: «Яка каса потрібна, щоб вийти на 30 000?». Постійну ціль можна зберегти в меню.';
  }
  if (/винн|виплат|аванс|залиш|борг/.test(q)) {
    return [
      c.prevMoney.due || c.prevMoney.paid ? owed(monthLabel(c.prevMonth), c.prevMoney) : '',
      owed(monthLabel(c.month), c.money),
      'Аванси, зарплату, премії та штрафи записуйте у вкладці «Зарплата».',
    ].filter(Boolean).join('\n');
  }
  if (/кас[аиіуо]/.test(q) && amount >= 1000) {
    const { percent, bonus } = calcBonus(amount, c.terms);
    const next = nextTier(amount, c.terms);
    return `З каси ${uah(amount)}: ставка ${uah(c.terms.baseRate)} + ${uah(bonus)} (${pct(percent)}) = ${uah(c.terms.baseRate + bonus)} за зміну.${next ? ` До ${pct(next.percent)} бракує ${uah(next.left)}.` : ''}`;
  }
  if (/вихідн|відпочи/.test(q)) {
    const days = c.upcoming.filter((d) => !d.isWorking).slice(0, 4);
    return days.length ? `Найближчі вихідні: ${days.map((d) => `${dayLabel(d.key)} (${weekdayFull(d.key)})`).join(', ')}.` : 'У найближчі три тижні вихідних немає.';
  }
  if (/графік|зміна|зміни|працюю|робоч/.test(q) && !/скільки/.test(q)) {
    const days = c.upcoming.filter((d) => d.isWorking).slice(0, 5);
    if (!days.length) return 'У найближчі три тижні змін немає. Перевірте графік.';
    const inDays = diffDays(c.today, days[0].key);
    return `${inDays === 0 ? 'Сьогодні у вас зміна.' : `Наступна зміна ${dayLabel(days[0].key)}.`} Найближчі: ${days.map((d) => dayLabel(d.key)).join(', ')}.`;
  }
  if (/прогноз|буде (за|в|у)|вийде за/.test(q)) {
    return `Прогноз на ${monthLabel(c.month).toLowerCase()}: близько ${uah(Math.round(c.forecast))}. Це ${uah(c.sum.earned)} уже зароблених плюс ${shiftsWord(c.sum.planned.length)} попереду із середнім бонусом.`;
  }
  if (/минул/.test(q)) {
    return `${monthLabel(c.prevMonth)}: ${uah(c.prev.earned)} за ${shiftsWord(c.prev.worked.length)}, чайові ${uah(c.prev.tips)}.`;
  }
  if (/чайов/.test(q)) return `Чайові цього місяця: ${uah(c.sum.tips)}. У зарплату вони не входять.`;
  if (/умов|ставк|відсот|як рах|чому.*(зарплат|стільки|менше)/.test(q)) return `${termsText(c.terms)}\nЦього місяця: ${uah(c.sum.base)} ставки + ${uah(c.sum.bonus)} від каси = ${uah(c.sum.earned)}.`;
  if (/зароб|зарплат|(^|\s)зп|скільки.*(маю|отрим|вийшло|грош)/.test(q)) {
    const miss = c.sum.missing.length ? `\nУ ${shiftsWord(c.sum.missing.length)} не записана каса, тож бонус може бути більшим.` : '';
    return `${monthLabel(c.month)}: ${uah(c.sum.earned)} за ${shiftsWord(c.sum.worked.length)}.\nСтавка ${uah(c.sum.base)}, від каси ${uah(c.sum.bonus)}. Чайові окремо: ${uah(c.sum.tips)}.\nПрогноз на місяць: ${uah(Math.round(c.forecast))}.${miss}`;
  }
  return null;
}

function coffeeAnswer(text) {
  const q = plain(text);
  const fix = COFFEE.find(([re]) => re.test(q));
  const recipe = RECIPES.find(([re]) => re.test(q));
  // «Як зробити матчу з молоком» це рецепт, а «збити молоко для лате» ні.
  if (recipe && !(fix && /кисл|гірч|гірк|зби|спін|арт/.test(q))) return recipe[1];
  return fix?.[1] || null;
}

export function localAnswer(text, c) {
  const money = /зарплат|зароб|вихідн|винн|каса|каси|касу/.test(plain(text));
  return (money ? moneyAnswer(text, c) || coffeeAnswer(text) : coffeeAnswer(text) || moneyAnswer(text, c))
    || 'На це без ШІ відповісти не можу. Спробуйте трохи пізніше або спитайте про зарплату, графік, рецепт напою, помел чи молоко.';
}

// Цифри йдуть до ШІ лише тоді, коли розмова про гроші чи графік. Ім'я й контакти не йдуть ніколи.
export function moneyFacts(history, c) {
  const asked = history.filter((m) => m.role === 'user').map((m) => m.text);
  const about = asked.some((t) => /зарплат|зароб|грош|грив|грн|₴|кас[аиіуо](\s|$|[?.,!])|чайов|аванс|премі|штраф|винн|виплат|вихідн|графік|моя зміна|мої зміни|ставк|ціль|прогноз/.test(plain(t)) || moneyAnswer(t, c));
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
