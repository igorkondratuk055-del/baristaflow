import { addDays, monthOf, shiftMonth } from './dates.js';
import { currencyOf, example, langCurrency } from './currency.js';
import { t } from './i18n.js';
import { DEFAULT_TERMS, worksByPattern } from './payroll.js';

// Вигадані записи для тих, хто ще без акаунта. Нічого з цього не потрапляє в базу.
export function demoData(today) {
  const month = monthOf(today);
  const first = `${shiftMonth(month, -5)}-01`;
  const currency = langCurrency();
  const ex = (n) => example(n, currencyOf(currency));
  const settings = {
    ...DEFAULT_TERMS, currency, baseRate: ex(1330), bonusTiers: DEFAULT_TERMS.bonusTiers.map((x) => ({ ...x, min: ex(x.min) })), userName: t('Приклад'), coffeeShopName: t("Кав'ярня з прикладу"),
    anchorDate: first, scheduleOn: 2, scheduleOff: 2, workStartDate: first, monthlyGoal: ex(25000),
  };
  const plan = { anchorDate: first, on: 2, off: 2 };
  const shifts = {};
  let n = 0;
  for (let day = first; day < today; day = addDays(day, 1)) {
    if (!worksByPattern(day, plan)) continue;
    n += 1;
    shifts[day] = { type: 'work', revenue: ex(27000 + ((n * 7919) % 21) * 1000), tips: ex(100 + ((n * 37) % 9) * 50), note: '', customRate: '' };
  }
  const payouts = [];
  for (let i = -5; i <= 0; i += 1) {
    const m = shiftMonth(month, i);
    const date = `${m}-15`;
    if (date < today) payouts.push({ id: m, month: m, date, amount: ex(7000), kind: 'advance', note: '', by: 'self' });
  }
  const book = { id: '1', settings, shifts, payouts };
  return { status: 'ready', ...book, books: [book] };
}
// На початку місяця поточний ще порожній, тож показуємо попередній.
export const demoMonth = (today) => (today.slice(8) < '08' ? shiftMonth(monthOf(today), -1) : monthOf(today));
