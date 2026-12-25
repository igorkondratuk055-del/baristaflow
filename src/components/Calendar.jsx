import { calendarKeys, dayLabel, monthOf, WEEKDAYS } from '../lib/dates.js';
import { dayInfo, uah } from '../lib/payroll.js';

const short = (n) => new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0, useGrouping: false }).format(n);

export default function Calendar({ month, settings, shifts, today, onPick }) {
  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1 sm:gap-1.5" aria-hidden="true">
        {WEEKDAYS.map((w) => <span key={w} className="py-1 text-center text-xs font-medium text-dim">{w}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {calendarKeys(month).map((key) => {
          if (monthOf(key) !== month) return <span key={key} />;
          const d = dayInfo(key, settings, shifts);
          const isToday = key === today;
          const past = key <= today;
          const off = !d.isWorking || d.beforeStart;
          const needsRevenue = !off && past && d.revenue === 0;
          const look = off
            ? 'border-transparent bg-sunken text-dim'
            : d.revenue > 0
              ? 'border-good/45 bg-good/12'
              : d.type === 'extra'
                ? 'border-tips/50 bg-tips/12'
                : 'border-accent/50 bg-accent/14';
          const status = off ? 'вихідний' : `${d.type === 'extra' ? 'заміна' : 'зміна'}, ${d.revenue ? `каса ${uah(d.revenue)}, зарплата ${uah(d.total)}` : needsRevenue ? 'каса не записана' : 'заплановано'}`;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              aria-label={`${dayLabel(key)}, ${status}`}
              aria-current={isToday ? 'date' : undefined}
              className={`flex min-h-16 min-w-0 flex-col justify-between rounded-xl border p-1 text-left transition-colors hover:border-accent-ink sm:min-h-20 sm:p-2 ${look} ${isToday ? 'ring-2 ring-accent-ink' : ''}`}
            >
              <span className="flex items-center justify-between text-sm font-semibold">
                {Number(key.slice(8))}
                {d.type === 'extra' && <span className="text-xs text-tips" title="Заміна">+</span>}
              </span>
              <span className="truncate text-[0.6875rem] leading-tight sm:text-xs">
                {off ? '' : d.revenue > 0 ? <b className="text-good">{short(d.total)}</b> : needsRevenue ? <span className="text-warn">каса?</span> : <span className="text-dim">зміна</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
