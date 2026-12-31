import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { getLang, t } from '../lib/i18n.js';
import { CLOSE_TIME, scheduleAt } from '../lib/payroll.js';
import { addDays, diffDays } from '../lib/dates.js';
import { Field, Sheet } from './ui.jsx';

// Сповіщення дає календар телефону, тож воно приходить і тоді, коли застосунок закрито.
export default function Reminder({ job, settings, today, onSave, onClose }) {
  const [time, setTime] = useState(settings.closeTime || CLOSE_TIME);
  const plan = scheduleAt(settings, today);
  // Початок поточного циклу або перша зміна, якщо вона ще попереду.
  const first = plan.anchorDate > today ? plan.anchorDate : addDays(today, -(diffDays(plan.anchorDate || today, today) % (plan.on + plan.off)));
  const link = `/api/reminder?${new URLSearchParams({ d: first, t: time, on: plan.on, off: plan.off, n: job, l: getLang() })}`;
  return (
    <Sheet title={t('Нагадувати вписати касу')} subtitle={settings.coffeeShopName} onClose={onClose}>
      <div className="space-y-4">
        <Field label={t('О котрій закінчується зміна')}><input type="time" name="closeTime" required className="field" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <p className="text-sm">{t('Телефон нагадає в цей час кожного робочого дня за графіком {0}, навіть якщо застосунок закрито. Нагадування додається у ваш календар, там його можна й видалити.', `${plan.on}/${plan.off}`)}</p>
        <a className={`btn btn-primary w-full ${time ? '' : 'pointer-events-none opacity-50'}`} href={link} target="_blank" rel="noopener" onClick={() => onSave({ closeTime: time })}><BellRing className="size-4" /> {t('Додати в календар телефону')}</a>
        <p className="text-xs text-dim">{t('Змінився графік чи час? Видаліть старе нагадування з календаря й додайте нове.')}</p>
      </div>
    </Sheet>
  );
}
