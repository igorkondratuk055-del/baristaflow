import { useState } from 'react';
import { BellRing, RefreshCw } from 'lucide-react';
import { addDays, dayLabel, diffDays, weekdayFull } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { dayInfo, scheduleAt } from '../lib/payroll.js';
import { GREETINGS } from '../lib/themes.js';
import Reminder from '../components/Reminder.jsx';
import Calendar from '../components/Calendar.jsx';
import { ScheduleForm } from '../components/TermsForm.jsx';
import { SeasonScene } from '../components/Season.jsx';
import { MonthNav, Sheet, useToast } from '../components/ui.jsx';

export default function Schedule({ data, actions, today, month, setMonth, openDay, season }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [reminding, setReminding] = useState(false);
  const { settings, shifts } = data;
  const now = dayInfo(today, settings, shifts);
  const upcoming = Array.from({ length: 30 }, (_, i) => dayInfo(addDays(today, i + 1), settings, shifts));
  const nextShift = upcoming.find((d) => d.isWorking);
  const nextOff = upcoming.find((d) => !d.isWorking);
  const plan = scheduleAt(settings, today);

  return (
    <div className="space-y-5">
      <section className="card overflow-hidden" aria-label={t('Сьогодні')}>
        <SeasonScene season={season} />
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3 text-sm sm:px-6">
          <p>
            <b>{now.isWorking ? (now.type === 'extra' ? t('Сьогодні заміна') : t('Сьогодні зміна')) : t('Сьогодні вихідний')}</b>
            <span className="text-dim">, {weekdayFull(today)}, {dayLabel(today)}. {now.isWorking
              ? nextOff && t('Вихідний {0}.', dayLabel(nextOff.key))
              : nextShift && (diffDays(today, nextShift.key) === 1 ? t('Зміна завтра.') : t('Зміна {0}.', dayLabel(nextShift.key)))}</span>
          </p>
          {season && <p className="text-xs text-dim">{t(GREETINGS[season])}</p>}
        </div>
      </section>

      <section className="card p-4 sm:p-6" aria-label={t('Календар')}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <MonthNav month={month} onChange={setMonth} />
          <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}><RefreshCw className="size-4" /> {t('Графік {0}', `${plan.on}/${plan.off}`)}</button>
        </div>
        <Calendar month={month} settings={settings} shifts={shifts} today={today} onPick={openDay} />
        {plan.anchorDate && <button type="button" className="btn btn-quiet mt-4 w-full" onClick={() => setReminding(true)}><BellRing className="size-4 text-accent-ink" /> {t('Нагадувати вписати касу')}</button>}
      </section>

      {reminding && <Reminder job={data.id} settings={settings} today={today} onSave={actions.saveSettings} onClose={() => setReminding(false)} />}
      {editing && (
        <Sheet title={t('Мій графік')} onClose={() => setEditing(false)}>
          <ScheduleForm settings={settings} today={today} onSave={(patch) => { actions.saveSettings(patch); setEditing(false); toast(t('Графік оновлено! 📅')); }} />
        </Sheet>
      )}
    </div>
  );
}
