import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { dayLabel, weekdayFull } from '../lib/dates.js';
import { calcBonus, dayInfo, nextTier, round2, termsAt, toNumber, uah } from '../lib/payroll.js';
import { Field, MoneyInput, Row, Segmented, Sheet } from './ui.jsx';

const TYPES = [
  { id: 'work', label: 'Зміна' },
  { id: 'extra', label: 'Заміна' },
  { id: 'off', label: 'Вихідний' },
];
const str = (n) => (n ? String(n).replace('.', ',') : '');

export default function DayModal({ day, settings, shifts, prefill, onSave, onReset, onClose }) {
  const info = dayInfo(day, settings, shifts);
  const saved = shifts[day];
  const terms = termsAt(settings, day);
  const [type, setType] = useState(prefill && !info.isWorking ? 'extra' : info.type);
  const [revenue, setRevenue] = useState(str(prefill?.revenue ?? saved?.revenue));
  const [tips, setTips] = useState(str(saved?.tips));
  const [note, setNote] = useState(saved?.note || '');
  const [customRate, setCustomRate] = useState(
    saved?.customRate === undefined || saved?.customRate === null ? '' : String(saved.customRate).replace('.', ',')
  );

  const working = type !== 'off';
  const rev = toNumber(revenue);
  const rate = customRate.trim() === '' ? Number(terms.baseRate) || 0 : toNumber(customRate);
  const { percent, bonus } = calcBonus(rev, terms);
  const next = rev > 0 ? nextTier(rev, terms) : null;

  const submit = (e) => {
    e.preventDefault();
    onSave(day, {
      type,
      revenue: working ? rev : 0,
      tips: working ? toNumber(tips) : 0,
      note: note.trim().slice(0, 500),
      customRate: working && customRate.trim() !== '' ? toNumber(customRate) : '',
    });
    onClose();
  };

  return (
    <Sheet title={dayLabel(day)} subtitle={weekdayFull(day)} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Segmented label="Тип дня" options={TYPES} value={type} onChange={setType} />
        {working && (
          <>
            <Field label="Каса за зміну, ₴">
              <MoneyInput value={revenue} onChange={setRevenue} placeholder="0" className="min-h-14 text-2xl font-bold" autoFocus />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Чайові, ₴"><MoneyInput value={tips} onChange={setTips} placeholder="0" /></Field>
              <Field label="Ставка, ₴"><MoneyInput value={customRate} onChange={setCustomRate} placeholder={str(terms.baseRate) || '0'} /></Field>
            </div>
          </>
        )}
        <Field label="Нотатка">
          <input className="field" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Наприклад, підміна за Олю" />
        </Field>
        {working && (
          <div className="space-y-1.5 rounded-xl bg-sunken p-4">
            <Row label="Ставка" value={uah(rate)} />
            <Row label={`Відсоток від каси (${String(percent).replace('.', ',')}%)`} value={`+${uah(bonus)}`} tone="text-good" />
            <div className="border-t border-line pt-2"><Row strong label="Зарплата за зміну" value={uah(round2(rate + bonus))} /></div>
            {next && <p className="pt-1 text-xs text-dim">До {String(next.percent).replace('.', ',')}% бракує {uah(next.left)} каси.</p>}
          </div>
        )}
        {info.beforeStart && working && (
          <p className="text-sm text-warn">Цей день раніше за дату початку роботи, тож у зарплату не потрапить. Дату можна змінити в меню.</p>
        )}
        <button type="submit" className="btn btn-primary w-full">Зберегти</button>
        {saved && (
          <button type="button" className="btn w-full text-dim hover:text-ink" onClick={() => { onReset(day); onClose(); }}>
            <RotateCcw className="size-4" /> Стерти запис і повернути за графіком
          </button>
        )}
      </form>
    </Sheet>
  );
}
