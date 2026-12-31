import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { dayLabel } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { PAYOUT_KINDS, toNumber, price } from '../lib/payroll.js';
import { Field, MoneyInput, Row, Sheet, useToast } from './ui.jsx';

function PayoutForm({ month, today, suggested, onSave, onClose }) {
  const [f, setF] = useState({ kind: 'salary', amount: suggested > 0 ? String(suggested).replace('.', ',') : '', date: today, note: '' });
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const amount = toNumber(f.amount);
    if (!amount) return setError(t('Впишіть суму, більшу за нуль.'));
    onSave({ month, kind: f.kind, amount, date: f.date, note: f.note.trim() });
    return onClose();
  };
  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field label={t('Що це')}>
        <select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          {Object.entries(PAYOUT_KINDS).map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Сума, ₴')} error={error}><MoneyInput autoFocus value={f.amount} onChange={(amount) => setF({ ...f, amount })} /></Field>
        <Field label={t('Дата')}><input type="date" required className="field" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
      <Field label={t('Нотатка')}><input className="field" maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      <button className="btn btn-primary w-full">{t('Додати')}</button>
    </form>
  );
}

export default function Payouts({ month, monthName, today, settlement: s, actions }) {
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <div className="space-y-1.5">
        {(s.bonus > 0 || s.fines > 0) && (
          <>
            {s.bonus > 0 && <Row label={t('Премії')} value={`+${price(s.bonus)}`} />}
            {s.fines > 0 && <Row label={t('Штрафи й нестачі')} value={`−${price(s.fines)}`} tone="text-bad" />}
          </>
        )}
        <Row label={t('До виплати за місяць')} value={price(s.due)} />
        <Row label={t('Уже виплачено')} value={price(s.paid)} />
        <Row strong label={s.left >= 0 ? t('Залишилось отримати') : t('Переплата')} value={price(Math.abs(s.left))} tone={s.left > 0 ? 'text-accent-ink' : 'text-good'} />
      </div>
      {s.list.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {[...s.list].sort((a, b) => b.date.localeCompare(a.date)).map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{t(PAYOUT_KINDS[p.kind])}</span> <span className="text-dim">{dayLabel(p.date)}{p.by === 'admin' ? t(', від адміна') : ''}</span>
                {p.note && <span className="block truncate text-xs text-dim">{p.note}</span>}
              </span>
              <span className="font-semibold">{p.kind === 'fine' ? '−' : ''}{price(p.amount)}</span>
              {actions.canRemove(p)
                ? <button type="button" className="icon-btn -mr-2" aria-label={t('Видалити: {0}', `${t(PAYOUT_KINDS[p.kind])} ${price(p.amount)}`)} onClick={() => { actions.removePayout(p.id); toast(t('Запис видалено')); }}><Trash2 className="size-4" /></button>
                : <span className="w-9" />}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-quiet mt-4 w-full" onClick={() => setAdding(true)}><Plus className="size-4" /> {t('Записати виплату чи штраф')}</button>
      {adding && (
        <Sheet title={t('Нова виплата')} subtitle={monthName} onClose={() => setAdding(false)}>
          <PayoutForm month={month} today={today} suggested={s.left} onClose={() => setAdding(false)} onSave={(p) => { actions.addPayout(p); toast(t('Записано')); }} />
        </Sheet>
      )}
    </div>
  );
}
