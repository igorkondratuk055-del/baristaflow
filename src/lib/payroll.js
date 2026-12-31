import { addDays, diffDays, monthOf, monthRange } from './dates.js';
import { currencyOf, getCurrency } from './currency.js';
import { getLang, getLocale, L, t } from './i18n.js';

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Число з поля вводу: приймає "1 330", "12,5", порожнє дає 0, від'ємне обрізається.
export function toNumber(value) {
  const n = Number(String(value ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Сума у валюті вибраної кав'ярні або в названій.
export function price(amount, currency) {
  const { sign, before } = currency ? currencyOf(currency) : getCurrency();
  const n = round2(amount || 0);
  const whole = Number.isInteger(n);
  const text = new Intl.NumberFormat(getLocale(), {
    useGrouping: 'always',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n));
  return `${n < 0 ? '-' : ''}${before ? `${sign}${text}` : `${text} ${sign}`}`;
}

export const num = (n) => (getLang() === 'en' ? String(n) : String(n).replace('.', ','));
export const pct = (n) => `${num(n)}%`;

export const DEFAULT_TERMS = {
  payType: 'shift', // або 'hour': тоді baseRate це ставка за годину
  shiftHours: 8,
  baseRate: 1330,
  bonusMode: 'ladder',
  bonusTiers: [
    { min: 0, percent: 0 },
    { min: 30000, percent: 0.5 },
    { min: 40000, percent: 1 },
  ],
  singlePercent: 1,
  tierThreshold: 30000,
  tierLowPercent: 0,
  tierHighPercent: 0.5,
  bonusSplit: 1,
};
const TERM_KEYS = Object.keys(DEFAULT_TERMS);

export function pickTerms(source) {
  const terms = Object.fromEntries(TERM_KEYS.map((k) => [k, source?.[k] ?? DEFAULT_TERMS[k]]));
  const tiers = Array.isArray(terms.bonusTiers) ? terms.bonusTiers.filter((x) => x && typeof x === 'object') : [];
  return { ...terms, bonusTiers: tiers.length ? tiers : DEFAULT_TERMS.bonusTiers };
}
export function pickSchedule(source) {
  return {
    anchorDate: typeof source?.anchorDate === 'string' ? source.anchorDate : '',
    on: Number(source?.on ?? source?.scheduleOn) || 2,
    off: Number(source?.off ?? source?.scheduleOff) || 2,
  };
}

// --- Кілька кав'ярень ---
// Перша живе в профілі, інші в окремих документах. Поля людини завжди лише в профілі.
export const PERSONAL = ['userName', 'phone', 'age', 'email', 'theme', 'seasonOverride', 'lang', 'aiAdult'];
export const pickPersonal = (s) => Object.fromEntries(PERSONAL.filter((k) => s?.[k] !== undefined).map((k) => [k, s[k]]));
export const MAIN_JOB = '1';
export const EXTRA_JOBS = ['2', '3', '4', '5', '6'];

// Налаштування нової кав'ярні з бланка про роботу.
export function jobSettings({ shop, terms, currency, on, off, start }, today) {
  return {
    ...terms, coffeeShopName: shop, currency,
    anchorDate: start, scheduleOn: on, scheduleOff: off,
    workStartDate: start > today ? start : `${monthOf(today)}-01`,
  };
}

// Історія умов: останній запис, що почав діяти не пізніше цього дня.
function versionAt(history, key) {
  // Зіпсований запис у базі не має валити екран, зокрема адмінку, де відкривають чужі картки.
  const valid = Array.isArray(history) ? history.filter((v) => typeof v?.from === 'string') : [];
  if (!valid.length) return null;
  const sorted = valid.sort((a, b) => a.from.localeCompare(b.from));
  return sorted.filter((v) => v.from <= key).pop() || sorted[0];
}
export const termsAt = (settings, key) => pickTerms(versionAt(settings.payHistory, key) || settings);
export const scheduleAt = (settings, key) => pickSchedule(versionAt(settings.scheduleHistory, key) || settings);

const EPOCH = '2000-01-01';
// Додає нову версію з дати `from`. from = null означає «для всіх змін».
function withVersion(history, current, next, from) {
  if (!from) return [];
  const base = Array.isArray(history) && history.length ? history : [{ from: EPOCH, ...current }];
  return [...base.filter((v) => v.from < from), { from, ...next }];
}
export function changeTerms(settings, next, from) {
  const terms = pickTerms(next);
  return { ...terms, payHistory: withVersion(settings.payHistory, pickTerms(settings), terms, from) };
}
export function changeSchedule(settings, next, from) {
  const s = pickSchedule(next);
  return {
    anchorDate: s.anchorDate,
    scheduleOn: s.on,
    scheduleOff: s.off,
    scheduleHistory: withVersion(settings.scheduleHistory, pickSchedule(settings), s, from),
  };
}

// Перехід в іншу кав'ярню одним записом. Усе до дати start рахується за старими умовами.
// last: остання зміна на старому місці, якщо між роботами була перерва.
export function changeJob(settings, { shop, terms, on, off, start, last }) {
  const gap = last && addDays(last, 1) < start
    ? changeSchedule(settings, { anchorDate: '', on, off }, addDays(last, 1)) // без дати відліку змін немає
    : null;
  return {
    coffeeShopName: shop,
    ...changeTerms(settings, terms, start),
    ...changeSchedule(gap ? { ...settings, ...gap } : settings, { anchorDate: start, on, off }, start),
  };
}

// Ставка за одну зміну: сама ставка або години, помножені на ставку за годину.
export const isHourly = (terms) => terms.payType === 'hour';
export const shiftHours = (terms, hours) => (isHourly(terms) ? Number(hours) || Number(terms.shiftHours) || 0 : 0);
export const shiftPay = (terms, hours) => (isHourly(terms) ? round2((Number(terms.baseRate) || 0) * shiftHours(terms, hours)) : Number(terms.baseRate) || 0);

// Більше тут не працює: з завтрашнього дня змін немає, усе записане лишається.
export const closeJob = (settings, today) => ({
  ...changeSchedule(settings, { ...pickSchedule(settings), anchorDate: '' }, addDays(today, 1)),
  archived: true,
});

// Минулі зміни без запису, найновіші перші. Сьогоднішня з'являється після закриття.
export function unrecorded(settings, shifts, today, time) {
  if (settings.archived) return [];
  return Array.from({ length: 14 }, (_, i) => addDays(today, -i))
    .filter((key) => key !== today || time >= (settings.closeTime || CLOSE_TIME))
    .filter((key) => {
      const d = dayInfo(key, settings, shifts);
      return d.isWorking && !d.recorded && !d.beforeStart && termsAt(settings, key).bonusMode !== 'none';
    });
}
export const CLOSE_TIME = '21:00';

function ladderOf(terms) {
  if (terms.bonusMode === 'tiered') {
    return [
      { min: 0, percent: Number(terms.tierLowPercent) || 0 },
      { min: Number(terms.tierThreshold) || 0, percent: Number(terms.tierHighPercent) || 0 },
    ];
  }
  const tiers = Array.isArray(terms.bonusTiers) && terms.bonusTiers.length ? terms.bonusTiers : DEFAULT_TERMS.bonusTiers;
  return tiers
    .map((t) => ({ min: Number(t.min) || 0, percent: Number(t.percent) || 0 }))
    .sort((a, b) => a.min - b.min);
}

export function calcBonus(revenue, terms) {
  const rev = Number(revenue) || 0;
  const split = Math.max(1, Number(terms.bonusSplit) || 1);
  if (rev <= 0 || terms.bonusMode === 'none') return { percent: 0, bonus: 0 };
  if (terms.bonusMode === 'single') {
    const percent = Number(terms.singlePercent) || 0;
    return { percent, bonus: round2((rev * percent) / 100 / split) };
  }
  if (terms.bonusMode === 'overThreshold') {
    const threshold = Number(terms.tierThreshold) || 0;
    const percent = Number(terms.tierHighPercent) || 0;
    if (rev <= threshold) return { percent: 0, bonus: 0 };
    return { percent, bonus: round2(((rev - threshold) * percent) / 100 / split) };
  }
  let percent = 0;
  for (const tier of ladderOf(terms)) if (rev >= tier.min) percent = tier.percent;
  return { percent, bonus: round2((rev * percent) / 100 / split) };
}

// Найменша каса за зміну, що дає бажаний бонус. null, якщо за цими умовами неможливо.
export function revenueForBonus(target, terms) {
  if (target <= 0) return 0;
  const gross = target * Math.max(1, Number(terms.bonusSplit) || 1);
  if (terms.bonusMode === 'none') return null;
  if (terms.bonusMode === 'single' || terms.bonusMode === 'overThreshold') {
    const single = terms.bonusMode === 'single';
    const p = Number(single ? terms.singlePercent : terms.tierHighPercent) || 0;
    return p > 0 ? (single ? 0 : Number(terms.tierThreshold) || 0) + (gross * 100) / p : null;
  }
  const ladder = ladderOf(terms);
  for (let i = 0; i < ladder.length; i++) {
    if (ladder[i].percent <= 0) continue;
    const need = Math.max(ladder[i].min, (gross * 100) / ladder[i].percent);
    if (need < (ladder[i + 1]?.min ?? Infinity)) return need;
  }
  return null;
}

// Скільки каси бракує до наступного рівня відсотка.
export function nextTier(revenue, terms) {
  if (terms.bonusMode !== 'ladder' && terms.bonusMode !== 'tiered') return null;
  const current = calcBonus(revenue, terms).percent;
  const next = ladderOf(terms).find((t) => t.min > revenue && t.percent > current);
  return next ? { ...next, left: next.min - revenue } : null;
}

export function worksByPattern(key, schedule) {
  if (!schedule.anchorDate) return false;
  const cycle = schedule.on + schedule.off;
  const mod = ((diffDays(schedule.anchorDate, key) % cycle) + cycle) % cycle;
  return mod < schedule.on;
}

export function dayInfo(key, settings, shifts) {
  const shift = shifts[key] || null;
  const type = shift?.type || (worksByPattern(key, scheduleAt(settings, key)) ? 'work' : 'off');
  const isWorking = type !== 'off';
  const terms = termsAt(settings, key);
  const hasCustomRate = shift?.customRate !== undefined && shift?.customRate !== null && shift?.customRate !== '';
  const rate = isWorking ? Number(hasCustomRate ? shift.customRate : shiftPay(terms, shift?.hours)) || 0 : 0;
  const revenue = isWorking ? Number(shift?.revenue) || 0 : 0;
  const { percent, bonus } = calcBonus(revenue, terms);
  return {
    key,
    type,
    isWorking,
    recorded: Boolean(shift),
    revenue,
    tips: isWorking ? Number(shift?.tips) || 0 : 0,
    rate,
    hours: isWorking ? shiftHours(terms, shift?.hours) : 0,
    percent,
    bonus,
    total: round2(rate + bonus), // чайові до зарплати не входять
    note: shift?.note || '',
    beforeStart: Boolean(settings.workStartDate) && key < settings.workStartDate,
  };
}

export function summarize(from, to, settings, shifts, today) {
  const sum = { earned: 0, base: 0, bonus: 0, revenue: 0, tips: 0, hours: 0, worked: [], planned: [], missing: [] };
  for (let key = from; key <= to; key = addDays(key, 1)) {
    const d = dayInfo(key, settings, shifts);
    if (!d.isWorking || d.beforeStart) continue;
    if (key > today && d.revenue === 0 && d.tips === 0) {
      sum.planned.push(d);
      continue;
    }
    sum.worked.push(d);
    sum.base += d.rate;
    sum.bonus += d.bonus;
    sum.revenue += d.revenue;
    sum.tips += d.tips;
    sum.hours += d.hours;
    if (d.revenue === 0) sum.missing.push(d);
  }
  for (const k of ['base', 'bonus', 'revenue', 'tips', 'hours']) sum[k] = round2(sum[k]);
  sum.earned = round2(sum.base + sum.bonus);
  return sum;
}
export const summarizeMonth = (month, settings, shifts, today) =>
  summarize(...monthRange(month), settings, shifts, today);

// Прогноз: зароблене + ставки майбутніх змін + середній бонус за вже записаними касами.
export function forecast(sum) {
  const withRevenue = sum.worked.length - sum.missing.length;
  const avgBonus = withRevenue ? sum.bonus / withRevenue : 0;
  const future = sum.planned.reduce((s, d) => s + d.rate, 0);
  return round2(sum.earned + future + avgBonus * sum.planned.length);
}

// Середня каса за змінами, де вона записана.
export function avgRevenue(sum) {
  const n = sum.worked.length - sum.missing.length;
  return n > 0 ? Math.round(sum.revenue / n) : 0;
}

// Яка каса потрібна в кожну з решти змін, щоб вийти на ціль.
export function goalPlan(goal, sum, terms) {
  const future = sum.planned.reduce((s, d) => s + d.rate, 0);
  const left = round2(goal - sum.earned);
  if (left <= 0) return { status: 'done', left: 0 };
  const n = sum.planned.length;
  const gap = round2(left - future);
  if (gap <= 0) return { status: 'byRate', left, shifts: n };
  if (n === 0) return { status: 'noShifts', left, shifts: 0 };
  const revenue = revenueForBonus(gap / n, terms);
  const step = getCurrency().ex < 1 ? 10 : 100;
  return revenue === null
    ? { status: 'impossible', left, shifts: n, gap }
    : { status: 'revenue', left, shifts: n, revenue: Math.ceil(revenue / step) * step, unreal: avgRevenue(sum) > 0 && revenue > avgRevenue(sum) * 1.5 };
}

// Розрахунок із роботодавцем: нараховано + премії − штрафи − виплачено.
export function settle(earned, payouts, month) {
  const list = payouts.filter((p) => p.month === month);
  const by = (kind) => list.filter((p) => p.kind === kind).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const bonus = by('bonus');
  const fines = by('fine');
  const paid = round2(by('advance') + by('salary'));
  const due = round2(earned + bonus - fines);
  return { list, bonus, fines, paid, due, left: round2(due - paid) };
}

export const PAYOUT_KINDS = { advance: L('Аванс'), salary: L('Зарплата'), bonus: L('Премія'), fine: L('Штраф або нестача') };

export function payslip(month, label, settings, sum, s) {
  const lines = [
    t('Розрахунок: {0}, {1}', settings.userName || t('бариста'), label),
    t('Змін: {0}', sum.worked.length),
    ...(sum.hours ? [t('Годин: {0}', num(sum.hours))] : []),
    t('Ставка: {0}', price(sum.base)),
    t('Каса: {0}', price(sum.revenue)),
    t('Відсоток від каси: {0}', price(sum.bonus)),
  ];
  if (s.bonus) lines.push(t('Премії: {0}', price(s.bonus)));
  if (s.fines) lines.push(t('Штрафи й нестачі: −{0}', price(s.fines)));
  lines.push(t('До виплати всього: {0}', price(s.due)));
  if (s.paid) lines.push(t('Уже виплачено: {0}', price(s.paid)), t('Залишилось: {0}', price(s.left)));
  lines.push('', ...sum.worked.map((d) =>
    `${d.key.slice(8)}.${monthOf(d.key).slice(5)}: ${t('каса {0}', price(d.revenue))}, ${price(d.rate)} + ${price(d.bonus)} = ${price(d.total)}`));
  return lines.join('\n');
}

export function toCsv(rows) {
  const cell = (v) => {
    let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
    // Захист від формул, які Excel виконав би при відкритті файлу.
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}
