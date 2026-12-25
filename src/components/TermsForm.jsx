import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { addDays, dayLabel, monthOf } from '../lib/dates.js';
import { calcBonus, changeSchedule, changeTerms, pickSchedule, pickTerms, toNumber, uah } from '../lib/payroll.js';
import { Field, MoneyInput } from './ui.jsx';

const MODES = [
  { id: 'ladder', label: 'Шкала: більша каса, більший %' },
  { id: 'single', label: 'Один % від каси' },
  { id: 'overThreshold', label: '% із суми понад поріг' },
  { id: 'tiered', label: 'Два рівні: до порогу і після' },
  { id: 'none', label: 'Без відсотка, лише ставка' },
];
const show = (n) => String(n ?? '').replace('.', ',');

// З якої дати діє зміна. Минулі зарплати не перераховуються без явного вибору.
function EffectiveFrom({ value, onChange, today }) {
  const monthStart = `${monthOf(today)}-01`;
  const preset = ['today', 'month', 'all'].includes(value.kind) ? value.kind : 'date';
  return (
    <div className="space-y-2">
      <Field label="З якого дня діє">
        <select className="field" value={preset} onChange={(e) => onChange({ kind: e.target.value, date: value.date || today })}>
          <option value="today">Від сьогодні, {dayLabel(today)}</option>
          <option value="month">Від початку місяця, {dayLabel(monthStart)}</option>
          <option value="date">Від обраної дати</option>
          <option value="all">Для всіх змін, також минулих</option>
        </select>
      </Field>
      {preset === 'date' && (
        <input type="date" required aria-label="Дата початку дії" className="field" value={value.date} onChange={(e) => onChange({ kind: 'date', date: e.target.value })} />
      )}
      {preset === 'all' && <p className="text-xs text-warn">Перерахує зарплату за всі минулі місяці.</p>}
    </div>
  );
}
const resolveFrom = (v, today) =>
  v.kind === 'all' ? null : v.kind === 'month' ? `${monthOf(today)}-01` : v.kind === 'date' ? v.date : today;

export function PayTermsForm({ settings, today, onSave }) {
  const [t, setT] = useState(() => {
    const p = pickTerms(settings);
    return {
      ...p,
      baseRate: show(p.baseRate), singlePercent: show(p.singlePercent), tierThreshold: show(p.tierThreshold),
      tierLowPercent: show(p.tierLowPercent), tierHighPercent: show(p.tierHighPercent), bonusSplit: String(p.bonusSplit),
      bonusTiers: (p.bonusTiers || []).map((x) => ({ min: show(x.min), percent: show(x.percent) })),
    };
  });
  const [from, setFrom] = useState({ kind: 'today', date: today });
  const set = (patch) => setT((prev) => ({ ...prev, ...patch }));
  const setTier = (i, patch) => set({ bonusTiers: t.bonusTiers.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const percent = (v) => Math.min(100, toNumber(v));

  const clean = {
    baseRate: toNumber(t.baseRate),
    bonusMode: t.bonusMode,
    singlePercent: percent(t.singlePercent),
    tierThreshold: toNumber(t.tierThreshold),
    tierLowPercent: percent(t.tierLowPercent),
    tierHighPercent: percent(t.tierHighPercent),
    bonusSplit: Number(t.bonusSplit) || 1,
    bonusTiers: t.bonusTiers
      .filter((x) => x.min.trim() !== '' || x.percent.trim() !== '')
      .map((x) => ({ min: toNumber(x.min), percent: percent(x.percent) }))
      .sort((a, b) => a.min - b.min),
  };
  if (!clean.bonusTiers.length) clean.bonusTiers = [{ min: 0, percent: 0 }];

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(changeTerms(settings, clean, resolveFrom(from, today))); }}>
      <Field label="Ставка за зміну, ₴"><MoneyInput value={t.baseRate} onChange={(v) => set({ baseRate: v })} required /></Field>
      <Field label="Відсоток від каси">
        <select className="field" value={t.bonusMode} onChange={(e) => set({ bonusMode: e.target.value })}>
          {MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </Field>

      {t.bonusMode === 'ladder' && (
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_1fr_2.75rem] gap-2 text-xs text-dim"><span>Каса від, ₴</span><span>Відсоток, %</span></div>
          {t.bonusTiers.map((tier, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_2.75rem] gap-2">
              <MoneyInput aria-label={`Рівень ${i + 1}, каса від`} value={tier.min} onChange={(v) => setTier(i, { min: v })} />
              <MoneyInput aria-label={`Рівень ${i + 1}, відсоток`} value={tier.percent} onChange={(v) => setTier(i, { percent: v })} />
              <button type="button" className="icon-btn" aria-label={`Видалити рівень ${i + 1}`} disabled={t.bonusTiers.length < 2} onClick={() => set({ bonusTiers: t.bonusTiers.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></button>
            </div>
          ))}
          {t.bonusTiers.length < 10 && (
            <button type="button" className="btn btn-quiet w-full" onClick={() => set({ bonusTiers: [...t.bonusTiers, { min: '', percent: '' }] })}><Plus className="size-4" /> Додати рівень</button>
          )}
        </div>
      )}
      {t.bonusMode === 'single' && <Field label="Відсоток, %"><MoneyInput value={t.singlePercent} onChange={(v) => set({ singlePercent: v })} /></Field>}
      {(t.bonusMode === 'tiered' || t.bonusMode === 'overThreshold') && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Поріг каси, ₴"><MoneyInput value={t.tierThreshold} onChange={(v) => set({ tierThreshold: v })} /></Field>
          {t.bonusMode === 'tiered' && <Field label="До порогу, %"><MoneyInput value={t.tierLowPercent} onChange={(v) => set({ tierLowPercent: v })} /></Field>}
          <Field label={t.bonusMode === 'tiered' ? 'Від порогу, %' : 'Понад поріг, %'}><MoneyInput value={t.tierHighPercent} onChange={(v) => set({ tierHighPercent: v })} /></Field>
        </div>
      )}
      {t.bonusMode !== 'none' && (
        <>
          <Field label="На скількох барист ділиться відсоток">
            <select className="field" value={t.bonusSplit} onChange={(e) => set({ bonusSplit: e.target.value })}>
              <option value="1">Увесь мій</option><option value="2">На двох</option><option value="3">На трьох</option><option value="4">На чотирьох</option>
            </select>
          </Field>
          <div className="space-y-1 rounded-xl bg-sunken p-4 text-sm">
            {[25000, 35000, 45000].map((r) => {
              const b = calcBonus(r, clean).bonus;
              return <div key={r} className="flex justify-between gap-3"><span className="text-dim">Каса {uah(r)}</span><span>{uah(clean.baseRate + b)} за зміну</span></div>;
            })}
          </div>
        </>
      )}
      <EffectiveFrom value={from} onChange={setFrom} today={today} />
      <button type="submit" className="btn btn-primary w-full">Зберегти умови оплати</button>
    </form>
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
      <Field label="Скільки працюєте / відпочиваєте">
        <select className="field" value={pattern} onChange={(e) => setPattern(e.target.value)}>
          {options.map((p) => <option key={p} value={p}>{p.replace('/', ' через ')}</option>)}
        </select>
      </Field>
      <Field label="Перший робочий день у циклі" hint="Будь-який день, з якого починається ваша серія змін.">
        <input type="date" required className="field" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
      </Field>
      {anchor && (
        <div className="grid grid-cols-7 gap-1" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => {
            const works = i % (on + off) < on;
            return <span key={i} className={`rounded-lg py-2 text-center text-xs ${works ? 'bg-accent text-on-accent font-semibold' : 'bg-sunken text-dim'}`}>{Number(addDays(anchor, i).slice(8))}</span>;
          })}
        </div>
      )}
      <EffectiveFrom value={from} onChange={setFrom} today={today} />
      <button type="submit" className="btn btn-primary w-full">Застосувати графік</button>
    </form>
  );
}
