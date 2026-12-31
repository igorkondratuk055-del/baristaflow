import { useState } from 'react';
import { addDays } from '../lib/dates.js';
import { example, langCurrency, currencyOf, setCurrency } from '../lib/currency.js';
import { L, t } from '../lib/i18n.js';
import { DEFAULT_TERMS, isHourly, pickSchedule } from '../lib/payroll.js';
import { cleanTerms, CurrencyField, draftTerms, MODES, PATTERNS, RateFields, SchedulePreview, TermsFields } from './TermsForm.jsx';
import { Field, PhoneField } from './ui.jsx';

// Для нової роботи вистачає трьох варіантів. Решта режимів є в налаштуваннях.
const QUICK = [{ id: 'none', label: L('Без бонусу') }, { id: 'single', label: L('Один %') }, { id: 'ladder', label: L('Кілька рівнів') }];

const blankTerms = (currency) => {
  const scale = (n) => example(n, currencyOf(currency));
  return draftTerms({ ...DEFAULT_TERMS, bonusTiers: DEFAULT_TERMS.bonusTiers.map((x) => ({ ...x, min: scale(x.min) })), tierThreshold: scale(DEFAULT_TERMS.tierThreshold) });
};

// Усе про роботу в одному вікні: на старті, під час переходу і для ще однієї кав'ярні.
// settings є лише під час переходу, тоді ставка й бонус уже заповнені старими значеннями.
// askPerson: ім'я й телефон, якщо людина їх ще не назвала під час реєстрації.
export default function JobForm({ settings, today, askPerson, submitLabel, onSave }) {
  const moving = Boolean(settings);
  const plan = pickSchedule(settings);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shop, setShop] = useState('');
  const [currency, pickCurrency] = useState(() => settings?.currency || (moving ? 'UAH' : langCurrency()));
  const [terms, setTerms] = useState(() => (moving ? draftTerms(settings) : { ...blankTerms(currency), baseRate: '', bonusMode: 'none' }));
  const [pattern, setPattern] = useState(`${plan.on}/${plan.off}`);
  const [start, setStart] = useState(today);
  const [last, setLast] = useState(null); // null: працював до самого переходу
  const set = (patch) => setTerms((prev) => ({ ...prev, ...patch }));
  const [on, off] = pattern.split('/').map(Number);
  const modes = QUICK.some((m) => m.id === terms.bonusMode) ? QUICK : [...QUICK, MODES.find((m) => m.id === terms.bonusMode)].filter(Boolean);
  const patterns = PATTERNS.includes(pattern) ? PATTERNS : [pattern, ...PATTERNS];
  const dayBefore = start ? addDays(start, -1) : '';
  setCurrency(currency); // підписи й приклади одразу у вибраній валюті

  const changeCurrency = (next) => {
    pickCurrency(next);
    if (terms.bonusMode === 'none') set({ bonusTiers: blankTerms(next).bonusTiers }); // рівні ще не відкривали
  };
  const submit = (e) => {
    e.preventDefault();
    onSave({ ...(askPerson && { person: { userName: name.trim(), phone: phone.trim() } }), shop: shop.trim(), terms: cleanTerms(terms), currency, on, off, start, last: last && last < dayBefore ? last : null });
  };
  return (
    <form className="space-y-4" onSubmit={submit}>
      {askPerson && <Field label={t("Ім'я")}><input className="field" name="userName" required autoFocus maxLength={100} autoComplete="given-name" placeholder={t('Наприклад, Аня')} value={name} onChange={(e) => setName(e.target.value)} /></Field>}
      {askPerson && <PhoneField value={phone} onChange={(e) => setPhone(e.target.value)} />}
      <Field label={moving ? t("Назва нової кав'ярні") : t("Кав'ярня")}><input className="field" name="shop" required autoFocus={!askPerson} maxLength={120} value={shop} onChange={(e) => setShop(e.target.value)} /></Field>
      {!moving && <CurrencyField value={currency} onChange={changeCurrency} />}
      <RateFields t={terms} set={set} label={t('Ставка (₴ / зміна)')} placeholder={currency === 'UAH' && !isHourly(terms) ? t('Наприклад, 1000') : undefined} />
      <Field label={t('Графік')}><select className="field" value={pattern} onChange={(e) => setPattern(e.target.value)}>{patterns.map((p) => <option key={p}>{p}</option>)}</select></Field>
      <TermsFields t={terms} set={set} modes={modes} title={t('Бонус від каси')} />
      <Field label={moving ? t('Перша зміна на новому місці') : t('1-й робочий день')} hint={moving ? undefined : t('Перший із робочих днів поспіль.')}>
        <input type="date" name="start" required className="field" value={start} onChange={(e) => setStart(e.target.value)} />
      </Field>
      {start && <SchedulePreview start={start} on={on} off={off} />}
      {moving && (
        <Field label={t('Остання зміна на старому місці')} hint={t('Дні між роботами будуть вихідними. Старі зміни й зарплата за них не зміняться.')}>
          <input type="date" name="last" required max={dayBefore} className="field" value={last && last < dayBefore ? last : dayBefore} onChange={(e) => setLast(e.target.value)} />
        </Field>
      )}
      <button className="btn btn-primary min-h-12 w-full">{submitLabel}</button>
    </form>
  );
}
