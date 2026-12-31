import { useState } from 'react';
import { X } from 'lucide-react';
import { addDays, dayLabel, monthOf } from '../lib/dates.js';
import { L, t as tr } from '../lib/i18n.js';
import { CURRENCIES, currencyName, example, getCurrency, setCurrency } from '../lib/currency.js';
import { calcBonus, changeSchedule, changeTerms, isHourly, pickSchedule, pickTerms, shiftPay, toNumber, price } from '../lib/payroll.js';
import { Field, MoneyInput, Segmented } from './ui.jsx';

export const MODES = [
  { id: 'ladder', label: L('Шкала (драбинка)') },
  { id: 'none', label: L('Без % (тільки ставка)') },
  { id: 'single', label: L('Фіксований %') },
  { id: 'tiered', label: L('Два рівні') },
  { id: 'overThreshold', label: L('% понад поріг') },
];
const show = (n) => String(n ?? '').replace('.', ',');

// З якої дати діє зміна. Минулі зарплати не перераховуються без явного вибору.
function EffectiveFrom({ value, onChange, today }) {
  const monthStart = `${monthOf(today)}-01`;
  const preset = ['today', 'month', 'all'].includes(value.kind) ? value.kind : 'date';
  return (
    <div className="space-y-2">
      <Field label={tr('З якого дня діє')}>
        <select className="field" value={preset} onChange={(e) => onChange({ kind: e.target.value, date: value.date || today })}>
          <option value="today">{tr('Від сьогодні, {0}', dayLabel(today))}</option>
          <option value="month">{tr('Від початку місяця, {0}', dayLabel(monthStart))}</option>
          <option value="date">{tr('Від обраної дати')}</option>
          <option value="all">{tr('Для всіх змін, також минулих')}</option>
        </select>
      </Field>
      {preset === 'date' && (
        <input type="date" required aria-label={tr('Дата початку дії')} className="field" value={value.date} onChange={(e) => onChange({ kind: 'date', date: e.target.value })} />
      )}
      {preset === 'all' && <p className="text-xs text-warn">{tr('Перерахує зарплату за всі минулі місяці.')}</p>}
    </div>
  );
}
const resolveFrom = (v, today) =>
  v.kind === 'all' ? null : v.kind === 'month' ? `${monthOf(today)}-01` : v.kind === 'date' ? v.date : today;

// Поля вводу тримають рядки, щоб можна було писати «12,5». cleanTerms робить із них числа.
export function draftTerms(settings) {
  const p = pickTerms(settings);
  return {
    ...p,
    baseRate: show(p.baseRate), shiftHours: show(p.shiftHours), singlePercent: show(p.singlePercent), tierThreshold: show(p.tierThreshold),
    tierLowPercent: show(p.tierLowPercent), tierHighPercent: show(p.tierHighPercent), bonusSplit: String(p.bonusSplit),
    bonusTiers: (p.bonusTiers || []).map((x) => ({ min: show(x.min), percent: show(x.percent) })),
  };
}
export function cleanTerms(t) {
  const percent = (v) => Math.min(100, toNumber(v));
  const tiers = t.bonusTiers
    .filter((x) => x.min.trim() !== '' || x.percent.trim() !== '')
    .map((x) => ({ min: toNumber(x.min), percent: percent(x.percent) }))
    .sort((a, b) => a.min - b.min);
  return {
    payType: t.payType,
    baseRate: toNumber(t.baseRate),
    shiftHours: Math.min(24, toNumber(t.shiftHours)) || 8,
    bonusMode: t.bonusMode,
    singlePercent: percent(t.singlePercent),
    tierThreshold: toNumber(t.tierThreshold),
    tierLowPercent: percent(t.tierLowPercent),
    tierHighPercent: percent(t.tierHighPercent),
    bonusSplit: Number(t.bonusSplit) || 1,
    bonusTiers: tiers.length ? tiers : [{ min: 0, percent: 0 }],
  };
}

// За зміну чи за годину, і сама ставка.
export function RateFields({ t, set, label, children, ...input }) {
  const hourly = isHourly(t);
  return (
    <>
      <Segmented label={tr('Як вам платять')} value={t.payType} onChange={(payType) => set({ payType })} options={[{ id: 'shift', label: tr('За зміну') }, { id: 'hour', label: tr('За годину') }]} />
      <div className={`grid gap-3 ${hourly || children ? 'grid-cols-2' : ''}`}>
        <Field label={hourly ? tr('Ставка за годину, ₴') : label}><MoneyInput name="rate" value={t.baseRate} onChange={(v) => set({ baseRate: v })} required {...input} /></Field>
        {hourly && <Field label={tr('Годин у зміні')}><MoneyInput name="hours" value={t.shiftHours} onChange={(v) => set({ shiftHours: v })} required /></Field>}
        {children}
      </div>
      {hourly && <p className="text-xs text-dim">{tr('За зміну виходить {0}. Якщо працювали довше чи менше, впишіть години в самій зміні.', price(shiftPay(cleanTerms(t))))}</p>}
    </>
  );
}

export function CurrencyField({ value, onChange, hint }) {
  return (
    <Field label={tr('Валюта')} hint={hint}>
      <select className="field" name="currency" value={value} onChange={(e) => onChange(e.target.value)}>
        {CURRENCIES.map((c) => <option key={c.id} value={c.id}>{currencyName(c.id)}</option>)}
      </select>
    </Field>
  );
}

export function TermsFields({ t, set, title, modes = MODES }) {
  const setTier = (i, patch) => set({ bonusTiers: t.bonusTiers.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const clean = cleanTerms(t);
  return (
    <>
      <div>
        <p className="mb-2 text-sm font-medium">{title}</p>
        <div role="radiogroup" aria-label={title} className={`grid gap-2 ${modes.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {modes.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={t.bonusMode === m.id} onClick={() => set({ bonusMode: m.id })} className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-medium sm:text-sm ${t.bonusMode === m.id ? 'border-accent bg-accent/18 text-accent-ink' : 'border-line bg-sunken hover:border-accent'}`}>{tr(m.label)}</button>
          ))}
        </div>
      </div>

      {t.bonusMode === 'ladder' && (
        <div className="space-y-2 rounded-2xl border border-line bg-sunken p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">{tr('Рівні відсотка від каси:')}</span>
            <button type="button" className="btn btn-primary min-h-9 px-3 text-xs" disabled={t.bonusTiers.length >= 10} onClick={() => set({ bonusTiers: [...t.bonusTiers, { min: '', percent: '' }] })}>{tr('+ Додати рівень')}</button>
          </div>
          <div className="grid grid-cols-[1fr_1fr_2.75rem] gap-2 text-xs text-dim"><span>{tr('Від каси (₴)')}</span><span>{tr('Бонус (%)')}</span></div>
          {t.bonusTiers.map((tier, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_2.75rem] gap-2">
              <MoneyInput aria-label={tr('Рівень {0}, від каси', i + 1)} value={tier.min} onChange={(v) => setTier(i, { min: v })} />
              <MoneyInput aria-label={tr('Рівень {0}, відсоток', i + 1)} value={tier.percent} onChange={(v) => setTier(i, { percent: v })} />
              <button type="button" className="icon-btn border border-bad/30 text-bad" aria-label={tr('Видалити рівень {0}', i + 1)} disabled={t.bonusTiers.length < 2} onClick={() => set({ bonusTiers: t.bonusTiers.filter((_, j) => j !== i) })}><X className="size-4" /></button>
            </div>
          ))}
        </div>
      )}
      {t.bonusMode === 'single' && <Field label={tr('Відсоток від каси, %')}><MoneyInput value={t.singlePercent} onChange={(v) => set({ singlePercent: v })} /></Field>}
      {(t.bonusMode === 'tiered' || t.bonusMode === 'overThreshold') && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={tr('Поріг каси, ₴')}><MoneyInput value={t.tierThreshold} onChange={(v) => set({ tierThreshold: v })} /></Field>
          {t.bonusMode === 'tiered' && <Field label={tr('% до порогу')}><MoneyInput value={t.tierLowPercent} onChange={(v) => set({ tierLowPercent: v })} /></Field>}
          <Field label={t.bonusMode === 'tiered' ? tr('% від порогу і вище') : tr('% понад поріг')}><MoneyInput value={t.tierHighPercent} onChange={(v) => set({ tierHighPercent: v })} /></Field>
        </div>
      )}
      {t.bonusMode !== 'none' && (
        <>
          <Field label={tr('На скількох барист ділиться бонус')}>
            <select className="field" value={t.bonusSplit} onChange={(e) => set({ bonusSplit: e.target.value })}>
              <option value="1">{tr('Увесь мій')}</option><option value="2">{tr('На двох')}</option><option value="3">{tr('На трьох')}</option><option value="4">{tr('На чотирьох')}</option>
            </select>
          </Field>
          <div className="space-y-1 rounded-2xl border border-line bg-sunken p-4 text-sm">
            {[25000, 35000, 45000].map((x) => {
              const r = example(x);
              const b = calcBonus(r, clean).bonus;
              return <div key={r} className="flex justify-between gap-3"><span className="text-dim">{tr('Каса {0}', price(r))}</span><span>{tr('{0} за зміну', price(shiftPay(clean) + b))}</span></div>;
            })}
          </div>
        </>
      )}
    </>
  );
}

// startDate вмикає поле «Дата початку роботи» (сторінка налаштувань).
export function PayTermsForm({ settings, today, onSave, startDate }) {
  const [start, setStart] = useState(startDate || '');
  const [t, setT] = useState(() => draftTerms(settings));
  const [from, setFrom] = useState({ kind: 'today', date: today });
  const [currency, pickCurrency] = useState(() => getCurrency().id);
  if (startDate !== undefined) setCurrency(currency); // суми у формі одразу у вибраній валюті
  const set = (patch) => setT((prev) => ({ ...prev, ...patch }));

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave({ ...changeTerms(settings, cleanTerms(t), resolveFrom(from, today)), ...(startDate === undefined ? {} : { workStartDate: start, currency }) }); }}>
      <RateFields t={t} set={set} label={tr('Базова ставка за зміну, ₴')} />
      <div className="grid gap-4 sm:grid-cols-2">
        {startDate !== undefined && <CurrencyField value={currency} onChange={pickCurrency} hint={tr('Суми не перераховуються, міняється лише знак.')} />}
        {startDate !== undefined && <Field label={tr('Дата початку роботи')}><input type="date" className="field" value={start} onChange={(e) => setStart(e.target.value)} /></Field>}
      </div>
      <TermsFields t={t} set={set} title={tr('Режим бонусу від каси')} />
      <EffectiveFrom value={from} onChange={setFrom} today={today} />
      <button type="submit" className="btn btn-primary w-full">{tr('Зберегти налаштування')}</button>
    </form>
  );
}

export function SchedulePreview({ start, on, off }) {
  return (
    <div className="grid grid-cols-7 gap-1" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => {
        const works = i % (on + off) < on;
        return <span key={i} className={`rounded-lg py-2 text-center text-xs ${works ? 'bg-accent text-on-accent font-semibold' : 'bg-sunken text-dim'}`}>{Number(addDays(start, i).slice(8))}</span>;
      })}
    </div>
  );
}

export const PATTERNS = ['2/2', '3/3', '4/2', '5/2', '6/1', '1/1', '1/2', '1/3', '3/1', '7/7'];

export function ScheduleForm({ settings, today, onSave }) {
  const current = pickSchedule(settings);
  const [pattern, setPattern] = useState(`${current.on}/${current.off}`);
  const [anchor, setAnchor] = useState(today);
  const [from, setFrom] = useState({ kind: 'today', date: today });
  const [on, off] = pattern.split('/').map(Number);
  const options = PATTERNS.includes(pattern) ? PATTERNS : [pattern, ...PATTERNS];
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(changeSchedule(settings, { anchorDate: anchor, on, off }, resolveFrom(from, today))); }}>
      <Field label={tr('Скільки працюєте / відпочиваєте')}>
        <select className="field" value={pattern} onChange={(e) => setPattern(e.target.value)}>
          {options.map((p) => <option key={p} value={p}>{p.replace('/', tr(' через '))}</option>)}
        </select>
      </Field>
      <Field label={tr('Перший робочий день у циклі')} hint={tr('Будь-який день, з якого починається ваша серія змін.')}>
        <input type="date" required className="field" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
      </Field>
      {anchor && <SchedulePreview start={anchor} on={on} off={off} />}
      <EffectiveFrom value={from} onChange={setFrom} today={today} />
      <button type="submit" className="btn btn-primary w-full">{tr('Застосувати графік')}</button>
    </form>
  );
}
