import { useState } from 'react';
import { addDays } from '../lib/dates.js';
import { L, t } from '../lib/i18n.js';
import { pickSchedule } from '../lib/payroll.js';
import { cleanTerms, draftTerms, MODES, PATTERNS, SchedulePreview, TermsFields } from './TermsForm.jsx';
import { Field, MoneyInput } from './ui.jsx';

// Для нової роботи вистачає трьох варіантів. Решта режимів є в налаштуваннях.
const QUICK = [{ id: 'none', label: L('Без бонусу') }, { id: 'single', label: L('Один %') }, { id: 'ladder', label: L('Кілька рівнів') }];

// Перехід в іншу кав'ярню в одному вікні. Ставка, бонус і графік уже заповнені старими значеннями.
export default function JobForm({ settings, today, onSave }) {
  const plan = pickSchedule(settings);
  const [shop, setShop] = useState('');
  const [terms, setTerms] = useState(() => draftTerms(settings));
  const [pattern, setPattern] = useState(`${plan.on}/${plan.off}`);
  const [start, setStart] = useState(today);
  const [last, setLast] = useState(null); // null: працював до самого переходу
  const set = (patch) => setTerms((prev) => ({ ...prev, ...patch }));
  const [on, off] = pattern.split('/').map(Number);
  const modes = QUICK.some((m) => m.id === terms.bonusMode) ? QUICK : [...QUICK, MODES.find((m) => m.id === terms.bonusMode)].filter(Boolean);
  const patterns = PATTERNS.includes(pattern) ? PATTERNS : [pattern, ...PATTERNS];
  const dayBefore = start ? addDays(start, -1) : '';

  const submit = (e) => {
    e.preventDefault();
    onSave({ shop: shop.trim(), terms: cleanTerms(terms), on, off, start, last: last && last < dayBefore ? last : null });
  };
  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field label={t("Назва нової кав'ярні")}><input className="field" name="shop" required autoFocus maxLength={120} value={shop} onChange={(e) => setShop(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Ставка (₴ / зміна)')}><MoneyInput name="rate" required value={terms.baseRate} onChange={(baseRate) => set({ baseRate })} /></Field>
        <Field label={t('Графік')}><select className="field" value={pattern} onChange={(e) => setPattern(e.target.value)}>{patterns.map((p) => <option key={p}>{p}</option>)}</select></Field>
      </div>
      <TermsFields t={terms} set={set} modes={modes} title={t('Бонус від каси')} />
      <Field label={t('Перша зміна на новому місці')}>
        <input type="date" name="start" required className="field" value={start} onChange={(e) => setStart(e.target.value)} />
      </Field>
      {start && <SchedulePreview start={start} on={on} off={off} />}
      <Field label={t('Остання зміна на старому місці')} hint={t('Дні між роботами будуть вихідними. Старі зміни й зарплата за них не зміняться.')}>
        <input type="date" name="last" required max={dayBefore} className="field" value={last && last < dayBefore ? last : dayBefore} onChange={(e) => setLast(e.target.value)} />
      </Field>
      <button className="btn btn-primary min-h-12 w-full">{t('Перейти на нову кавʼярню')}</button>
    </form>
  );
}
