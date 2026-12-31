import { calendarKeys, dayLabel, monthOf, weekdays } from '../lib/dates.js';
import { getCurrency } from '../lib/currency.js';
import { t } from '../lib/i18n.js';
import { dayInfo, price } from '../lib/payroll.js';

const short = (n) => String(Math.round(n));

export default function Calendar({ month, settings, shifts, today, onPick }) {
  return (
    <div>
      <div className="mb-2 grid grid-cols-7 gap-1.5 sm:gap-2" aria-hidden="true">
        {weekdays().map((w) => <span key={w} className="py-1 text-center text-xs font-semibold text-dim">{w}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {calendarKeys(month).map((key) => {
          const number = Number(key.slice(8));
          if (monthOf(key) !== month) return <span key={key} aria-hidden="true" className="p-1.5 text-xs font-bold text-dim opacity-30 sm:p-2 sm:text-sm">{number}</span>;
          const d = dayInfo(key, settings, shifts);
          const isToday = key === today;
          const off = !d.isWorking || d.beforeStart;
          const needsRevenue = !off && key <= today && d.revenue === 0;
          const look = off
            ? 'border-line/60 bg-sunken text-dim'
            : d.type === 'extra'
              ? 'border-tips/50 bg-tips/12'
              : d.revenue > 0
                ? 'border-good/45 bg-good/12'
                : 'border-accent/50 bg-accent/14';
          const status = off ? t('вихідний') : `${d.type === 'extra' ? t('заміна') : t('зміна')}, ${d.revenue ? t('каса {0}, зарплата {1}', price(d.revenue), price(d.total)) : needsRevenue ? t('каса не записана') : t('заплановано')}`;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              aria-label={`${dayLabel(key)}, ${status}`}
              aria-current={isToday ? 'date' : undefined}
              className={`flex min-h-[4.25rem] min-w-0 flex-col justify-between rounded-2xl border px-0.5 py-1.5 text-left transition hover:scale-[1.02] active:scale-[0.98] sm:min-h-[5.25rem] sm:p-2 ${look} ${isToday ? 'ring-2 ring-accent' : ''}`}
            >
              <span className={`flex items-center justify-between px-1 text-xs font-bold sm:px-0 sm:text-sm ${isToday ? 'text-accent-ink' : ''}`}>
                {number}
                {d.type === 'extra' && <span className="rounded bg-tips/20 px-1 text-[0.625rem] text-tips">+</span>}
              </span>
              <span className="min-w-0 text-center text-[0.625rem] leading-tight tracking-tight sm:text-left sm:text-xs sm:tracking-normal">
                {off ? <span className="opacity-80">{t('Вих')}</span>
                  : d.revenue > 0 ? <><b className="block truncate text-good">{short(d.total)}<span className="hidden sm:inline"> {getCurrency().sign}</span></b><span className="hidden truncate text-[0.625rem] text-dim sm:block">{t('Каса: {0}', short(d.revenue))}</span></>
                    : needsRevenue ? <span className="text-warn">{t('каса?')}</span> : <span>{t('Зміна')}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
