import { useMemo, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { dayLabel, monthLabel, monthOf, MONTHS, monthRange, shiftMonth, shiftsWord } from '../lib/dates.js';
import { forecast, payslip, settle, summarize, summarizeMonth, toCsv, uah } from '../lib/payroll.js';
import Payouts from '../components/Payouts.jsx';
import ShiftList from '../components/ShiftList.jsx';
import { downloadCsv, Empty, MonthNav, Row, Segmented, shareText, useToast } from '../components/ui.jsx';

const PERIODS = [{ id: 'month', label: 'Місяць' }, { id: 'half', label: 'Пів року' }, { id: 'year', label: 'Рік' }];

// Стовпчики: ставка + відсоток. Чайові не змішуємо із зарплатою.
function Bars({ rows }) {
  const [picked, setPicked] = useState(null);
  const max = Math.max(...rows.map((r) => r.base + r.bonus), 1);
  const cur = rows[picked] || rows.at(-1);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm" aria-live="polite">
        <span><b>{cur.full}</b>: {uah(cur.base + cur.bonus)}</span>
        <span className="flex gap-4 text-dim">
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-accent" />Ставка {uah(cur.base)}</span>
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-good" />Відсоток {uah(cur.bonus)}</span>
        </span>
      </div>
      <div className="flex h-44 items-stretch gap-1">
        {rows.map((r, i) => (
          <button key={r.id} type="button" onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onClick={() => setPicked(i)} aria-label={`${r.full}: ставка ${uah(r.base)}, відсоток ${uah(r.bonus)}`} className="group flex min-w-0 flex-1 flex-col justify-end">
            <span className={`flex min-h-0 flex-1 flex-col justify-end gap-0.5 ${rows[picked] && picked !== i ? 'opacity-55' : ''}`}>
              {r.bonus > 0 && <span className="mx-auto block w-full max-w-9 rounded-t bg-good" style={{ height: `${(r.bonus / max) * 100}%` }} />}
              <span className={`mx-auto block w-full max-w-9 bg-accent ${r.bonus > 0 ? '' : 'rounded-t'}`} style={{ height: `${(r.base / max) * 100}%` }} />
            </span>
            <span className="mt-1.5 truncate text-center text-xs text-dim">{r.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Salary({ data, actions, today, month, setMonth, openDay }) {
  const toast = useToast();
  const [period, setPeriod] = useState('month');
  const { settings, shifts, payouts } = data;
  const thisMonth = monthOf(today);

  const { sum, rows } = useMemo(() => {
    if (period === 'month') {
      const s = summarizeMonth(month, settings, shifts, today);
      return { sum: s, rows: s.worked.map((d) => ({ id: d.key, name: Number(d.key.slice(8)), full: dayLabel(d.key), base: d.rate, bonus: d.bonus })) };
    }
    const first = period === 'half' ? shiftMonth(thisMonth, -5) : `${thisMonth.slice(0, 4)}-01`;
    const months = Array.from({ length: period === 'half' ? 6 : Number(thisMonth.slice(5)) }, (_, i) => shiftMonth(first, i));
    return {
      sum: summarize(`${first}-01`, monthRange(thisMonth)[1], settings, shifts, today),
      rows: months
        .map((m) => ({ m, s: summarizeMonth(m, settings, shifts, today) }))
        .map(({ m, s }) => ({ id: m, name: MONTHS[Number(m.slice(5)) - 1].slice(0, 3), full: monthLabel(m), base: s.base, bonus: s.bonus })),
    };
  }, [period, month, settings, shifts, today, thisMonth]);

  const money = settle(sum.earned, payouts, month);
  const label = period === 'month' ? monthLabel(month) : period === 'half' ? 'Останні 6 місяців' : `${thisMonth.slice(0, 4)} рік`;

  const share = async () => {
    const r = await shareText(payslip(month, monthLabel(month), settings, sum, money));
    if (r === 'copied') toast('Розрахунок скопійовано');
    if (r === 'failed') toast('Не вдалося скопіювати', 'error');
  };
  const exportCsv = () => downloadCsv(`baristaflow-${period === 'month' ? month : period}.csv`, toCsv([
    ['Дата', 'Тип', 'Каса', 'Ставка', '%', 'Відсоток від каси', 'Зарплата', 'Чайові', 'Нотатка'],
    ...sum.worked.map((d) => [d.key, d.type === 'extra' ? 'Заміна' : 'Зміна', d.revenue, d.rate, d.percent, d.bonus, d.total, d.tips, d.note]),
  ]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="sr-only">Зарплата</h1>
        {period === 'month' ? <MonthNav month={month} onChange={setMonth} /> : <span className="px-2 py-2.5 font-semibold">{label}</span>}
        <div className="w-full sm:w-80"><Segmented label="Період" options={PERIODS} value={period} onChange={setPeriod} /></div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card p-5" aria-label="Нараховано">
          <p className="text-sm text-dim">Зароблено за {shiftsWord(sum.worked.length)}</p>
          <p className="mb-4 text-4xl font-bold tracking-tight">{uah(sum.earned)}</p>
          <div className="space-y-1.5">
            <Row label="Ставка" value={uah(sum.base)} />
            <Row label={`Відсоток із каси ${uah(sum.revenue)}`} value={`+${uah(sum.bonus)}`} tone="text-good" />
            <Row label="Чайові, окремо від зарплати" value={uah(sum.tips)} tone="text-tips" />
            {sum.worked.length > 0 && <Row label="У середньому за зміну" value={uah(Math.round(sum.earned / sum.worked.length))} />}
            {period === 'month' && sum.planned.length > 0 && <Row label={`Прогноз, ще ${shiftsWord(sum.planned.length)}`} value={uah(Math.round(forecast(sum)))} />}
          </div>
          {sum.missing.length > 0 && <p className="mt-4 text-sm text-warn">У {sum.missing.length} з них не записана каса, тож враховано лише ставку.</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            {period === 'month' && <button type="button" className="btn btn-quiet flex-1" onClick={share}><Share2 className="size-4" /> Надіслати розрахунок</button>}
            <button type="button" className="btn btn-quiet flex-1" onClick={exportCsv} disabled={!sum.worked.length}><Download className="size-4" /> Таблиця</button>
          </div>
        </section>
        {period === 'month' && (
          <section className="card p-5" aria-label="Виплати">
            <h2 className="mb-3 font-bold">Виплати</h2>
            <Payouts month={month} monthName={monthLabel(month)} today={today} settlement={money} actions={actions} />
          </section>
        )}
        <section className={`card p-5 ${period === 'month' ? 'lg:col-span-2' : ''}`} aria-label="Графік заробітку">
          <h2 className="mb-3 font-bold">{period === 'month' ? 'Заробіток за змінами' : 'Заробіток за місяцями'}</h2>
          {sum.worked.length ? <Bars key={`${period}${month}`} rows={rows} /> : <Empty>За цей період ще немає змін.</Empty>}
        </section>
      </div>

      <section className="card overflow-hidden" aria-label="Зміни">
        <h2 className="px-5 pt-5 pb-3 font-bold">Зміни</h2>
        <ShiftList list={sum.worked} onPick={openDay} />
      </section>
    </div>
  );
}
