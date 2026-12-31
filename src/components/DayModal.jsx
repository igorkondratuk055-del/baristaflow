import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { dayLabel, weekdayFull } from '../lib/dates.js';
import { L, t } from '../lib/i18n.js';
import { calcBonus, dayInfo, isHourly, nextTier, pct, round2, shiftHours, shiftPay, termsAt, toNumber, price } from '../lib/payroll.js';
import { Field, MoneyInput, Row, Segmented, Sheet } from './ui.jsx';

const TYPES = [
  { id: 'work', label: L('Робочий') },
  { id: 'off', label: L('Вихідний') },
  { id: 'extra', label: L('Заміна +') },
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

  const hourly = isHourly(terms);
  const [hours, setHours] = useState(str(saved?.hours));

  const working = type !== 'off';
  const rev = toNumber(revenue);
  const rate = customRate.trim() === '' ? shiftPay(terms, toNumber(hours)) : toNumber(customRate);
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
      ...(hourly && working && toNumber(hours) && { hours: Math.min(24, toNumber(hours)) }),
    });
    onClose();
  };

  return (
    <Sheet title={dayLabel(day)} subtitle={weekdayFull(day)} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Segmented label={t('Тип дня')} options={TYPES.map((x) => ({ ...x, label: t(x.label) }))} value={type} onChange={setType} />
        {working && (
          <>
            <Field label={t('Каса за день, ₴')}>
              <MoneyInput value={revenue} onChange={setRevenue} placeholder="0" className="min-h-14 text-2xl font-bold" autoFocus />
            </Field>
            {hourly && <Field label={t('Відпрацьовані години')}><MoneyInput name="hours" value={hours} onChange={setHours} placeholder={str(terms.shiftHours)} /></Field>}
            <div className="grid grid-cols-2 items-end gap-3">
              <Field label={t('Чайові (окремо), ₴')}><MoneyInput value={tips} onChange={setTips} placeholder="0" /></Field>
              <Field label={hourly ? t('Інша оплата за зміну, ₴') : t('Ставка, ₴')}><MoneyInput value={customRate} onChange={setCustomRate} placeholder={str(shiftPay(terms, toNumber(hours))) || '0'} /></Field>
            </div>
          </>
        )}
        <Field label={t('Нотатка')}>
          <input className="field" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder={t('Наприклад, підміна за Олю')} />
        </Field>
        {working && (
          <div className="space-y-1.5 rounded-xl bg-sunken p-4">
            <Row label={hourly && customRate.trim() === '' ? t('{0} год × {1}', str(shiftHours(terms, toNumber(hours))), price(terms.baseRate)) : t('Ставка')} value={price(rate)} />
            <Row label={t('Бонус ({0})', pct(percent))} value={`+${price(bonus)}`} tone="text-good" />
            <div className="border-t border-line pt-2"><Row strong label={t('ЗП за зміну (без чайових)')} value={price(round2(rate + bonus))} /></div>
            {next && <p className="pt-1 text-xs text-dim">{t('До {0} бракує {1} каси.', pct(next.percent), price(next.left))}</p>}
          </div>
        )}
        {info.beforeStart && working && (
          <p className="text-sm text-warn">{t('Цей день раніше за дату початку роботи, тож у зарплату не потрапить. Дату можна змінити в налаштуваннях.')}</p>
        )}
        <button type="submit" className="btn btn-primary w-full">{t('Зберегти')}</button>
        {saved && (
          <button type="button" className="btn w-full text-dim hover:text-ink" onClick={() => { onReset(day); onClose(); }}>
            <RotateCcw className="size-4" /> {t('Стерти запис і повернути за графіком')}
          </button>
        )}
      </form>
    </Sheet>
  );
}
