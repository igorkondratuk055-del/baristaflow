import { useState } from 'react';
import { CalendarCog, Pencil, Target } from 'lucide-react';
import { addDays, dayLabel, diffDays, monthOf, plural, shiftsWord, weekdayFull } from '../lib/dates.js';
import { dayInfo, forecast, goalPlan, summarizeMonth, termsAt, uah } from '../lib/payroll.js';
import Calendar from '../components/Calendar.jsx';
import { ScheduleForm } from '../components/TermsForm.jsx';
import { SeasonScene } from '../components/Season.jsx';
import { MonthNav, Sheet, useToast } from '../components/ui.jsx';

function GoalLine({ settings, sum, today, onOpenSettings }) {
  const goal = Number(settings.monthlyGoal) || 0;
  if (!goal) {
    return <button type="button" className="btn btn-quiet w-full" onClick={onOpenSettings}><Target className="size-4" /> Поставити ціль на місяць</button>;
  }
  const plan = goalPlan(goal, sum, termsAt(settings, today));
  const share = Math.min(100, Math.round((sum.earned / goal) * 100));
  const text = {
    done: 'Ціль виконано.',
    byRate: `Вистачить ставки за ${shiftsWord(plan.shifts)}, що лишилися.`,
    noShifts: `Бракує ${uah(plan.left)}, а змін цього місяця більше немає.`,
    impossible: `Бракує ${uah(plan.left)}. Самої каси не вистачить, допоможе заміна.`,
    revenue: plan.unreal ? `Бракує ${uah(plan.left)}. Каси для цього замало, допоможе заміна.` : `Потрібна каса близько ${uah(plan.revenue)} у кожну з ${plan.shifts} ${plural(plan.shifts, 'зміни', 'змін', 'змін')}.`,
  }[plan.status];
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm"><span className="text-dim">Ціль {uah(goal)}</span><span className="font-semibold">{share}%</span></div>
      <div className="my-2 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100} aria-label="Ціль на місяць">
        <div className="h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
      </div>
      <p className="text-sm text-dim">{text}</p>
    </div>
  );
}

export default function Schedule({ data, actions, today, month, setMonth, openDay, goTo, season }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const { settings, shifts } = data;
  const now = dayInfo(today, settings, shifts);
  const sum = summarizeMonth(monthOf(today), settings, shifts, today);
  const upcoming = Array.from({ length: 30 }, (_, i) => dayInfo(addDays(today, i + 1), settings, shifts));
  const nextShift = upcoming.find((d) => d.isWorking);
  const nextOff = upcoming.find((d) => !d.isWorking);
  const away = nextShift ? diffDays(today, nextShift.key) : 0;
  const missing = sum.missing.filter((d) => d.key !== today);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
      <section className="card overflow-hidden lg:col-start-2 lg:row-start-1" aria-label="Сьогодні">
        <SeasonScene season={season} />
        <div className="p-5">
        <p className="text-sm text-dim first-letter:uppercase">{weekdayFull(today)}, {dayLabel(today)}</p>
        <h1 className="mt-1 text-2xl font-bold">
          {now.isWorking ? (now.type === 'extra' ? 'Сьогодні заміна' : 'Сьогодні зміна') : 'Сьогодні вихідний'}
        </h1>
        <p className="mt-1 text-sm text-dim">
          {now.isWorking
            ? nextOff && `Наступний вихідний ${dayLabel(nextOff.key)}.`
            : nextShift && (away === 1 ? 'Наступна зміна завтра.' : `Наступна зміна ${dayLabel(nextShift.key)}, через ${away} ${plural(away, 'день', 'дні', 'днів')}.`)}
        </p>
        {now.revenue > 0 && <p className="mt-3 text-sm">Каса {uah(now.revenue)}, зарплата <b className="text-good">{uah(now.total)}</b></p>}
        <button type="button" className={`btn mt-4 w-full ${now.isWorking && !now.revenue ? 'btn-primary' : 'btn-quiet'}`} onClick={() => openDay(today)}>
          <Pencil className="size-4" /> {now.revenue ? 'Змінити запис' : now.isWorking ? 'Записати касу' : 'Записати заміну'}
        </button>
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-sm text-dim">Зароблено цього місяця</p>
          <p className="text-3xl font-bold">{uah(sum.earned)}</p>
          <p className="mt-1 mb-4 text-sm text-dim">{shiftsWord(sum.worked.length)}, прогноз {uah(Math.round(forecast(sum)))}</p>
          <GoalLine settings={settings} sum={sum} today={today} onOpenSettings={() => goTo('settings')} />
        </div>
        </div>
      </section>

      <section className="card p-3 sm:p-5 lg:col-start-1 lg:row-start-1" aria-label="Календар змін">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <MonthNav month={month} onChange={setMonth} />
          <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}><CalendarCog className="size-4" /> Графік</button>
        </div>
        <Calendar month={month} settings={settings} shifts={shifts} today={today} onPick={openDay} />
        {missing.length > 0 && (
          <button type="button" className="mt-3 min-h-11 w-full rounded-xl px-2 text-left text-sm text-warn hover:underline" onClick={() => openDay(missing[0].key)}>
            Каса не записана: {missing.slice(0, 4).map((d) => dayLabel(d.key)).join(', ')}{missing.length > 4 ? ` і ще ${missing.length - 4}` : ''}. Рахується лише ставка.
          </button>
        )}
      </section>

      {editing && (
        <Sheet title="Мій графік" subtitle="Окремі дні можна міняти прямо в календарі." onClose={() => setEditing(false)}>
          <ScheduleForm settings={settings} today={today} onSave={(patch) => { actions.saveSettings(patch); setEditing(false); toast('Графік оновлено'); }} />
        </Sheet>
      )}
    </div>
  );
}
