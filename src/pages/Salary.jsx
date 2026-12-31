import { useMemo, useState } from 'react';
import { BarChart3, Clock, Coins, Download, Share2, Target, TrendingUp, Wallet } from 'lucide-react';
import { dayLabel, monthLabel, monthOf, monthRange, monthShort, shiftMonth, shiftsWord } from '../lib/dates.js';
import { currencyOf } from '../lib/currency.js';
import { getLang, L, t } from '../lib/i18n.js';
import { forecast, goalPlan, num, payslip, pct, settle, summarize, summarizeMonth, termsAt, toCsv, price } from '../lib/payroll.js';
import Payouts from '../components/Payouts.jsx';
import { downloadCsv, Empty, MonthNav, Row, Segmented, shareText, StatCard, useToast } from '../components/ui.jsx';

const PERIODS = [{ id: 'month', label: L('Місяць') }, { id: 'half', label: L('Пів року') }, { id: 'year', label: L('Рік') }];
const PARTS = [{ id: 'base', label: L('Ставка'), tone: 'bg-accent' }, { id: 'bonus', label: L('Бонус (%)'), tone: 'bg-good' }, { id: 'tips', label: L('Чайові'), tone: 'bg-tips' }];

function Bars({ rows }) {
  const [picked, setPicked] = useState(null);
  const all = (r) => r.base + r.bonus + r.tips;
  const max = Math.max(...rows.map(all), 1);
  const cur = rows[picked] || rows.at(-1);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm" aria-live="polite">
        <b>{cur.full}</b>
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-dim">
          {PARTS.map((p) => <span key={p.id} className="flex items-center gap-1.5"><i className={`size-2.5 rounded-sm ${p.tone}`} />{t(p.label)} {price(cur[p.id])}</span>)}
        </span>
      </div>
      <div className="relative flex h-60 items-stretch gap-1">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-5.5 flex flex-col justify-between">{[0, 1, 2, 3].map((i) => <i key={i} className="border-t border-dashed border-line" />)}</div>
        {rows.map((r, i) => (
          <button key={r.id} type="button" onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onClick={() => setPicked(i)} aria-label={`${r.full}: ${PARTS.map((p) => `${t(p.label)} ${price(r[p.id])}`).join(', ')}`} className="relative flex min-w-0 flex-1 flex-col justify-end">
            <span className={`mx-auto flex min-h-0 w-full max-w-10 flex-1 flex-col-reverse overflow-hidden ${rows[picked] && picked !== i ? 'opacity-55' : ''}`}>
              {PARTS.map((p) => r[p.id] > 0 && <span key={p.id} className={`block w-full last:rounded-t-md ${p.tone}`} style={{ height: `${(r[p.id] / max) * 100}%` }} />)}
            </span>
            <span className="mt-1.5 truncate text-center text-xs text-dim">{r.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Goal({ settings, sum, today, onOpenSettings }) {
  const goal = Number(settings.monthlyGoal) || 0;
  if (!goal) return <button type="button" className="btn btn-quiet w-full" onClick={onOpenSettings}><Target className="size-4" /> {t('Поставити ціль на місяць')}</button>;
  const plan = goalPlan(goal, sum, termsAt(settings, today));
  const share = Math.min(100, Math.round((sum.earned / goal) * 100));
  const text = {
    done: () => t('Ціль виконано.'),
    byRate: () => t('Вистачить ставки за зміни, що лишилися: {0}.', shiftsWord(plan.shifts)),
    noShifts: () => t('Бракує {0}, а змін цього місяця більше немає.', price(plan.left)),
    impossible: () => t('Бракує {0}. Самої каси не вистачить, допоможе заміна.', price(plan.left)),
    revenue: () => (plan.unreal ? t('Бракує {0}. Каси для цього замало, допоможе заміна.', price(plan.left)) : t('Потрібна каса близько {0} за зміну. Лишилося: {1}.', price(plan.revenue), shiftsWord(plan.shifts))),
  }[plan.status]();
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm"><span className="text-dim">{t('Ціль {0}', price(goal))}</span><span className="font-semibold">{share}%</span></div>
      <div className="my-2 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100} aria-label={t('Ціль на місяць')}>
        <div className="h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
      </div>
      <p className="text-sm text-dim">{text}</p>
    </div>
  );
}

// Скільки разом за місяць, якщо людина працює в кількох кав'ярнях. Різні валюти не складаємо.
function AllJobs({ books, month, today }) {
  const rows = books.map(({ id, settings, shifts }) => ({ id, name: settings.coffeeShopName || t('Назву не вказано'), currency: currencyOf(settings.currency).id, sum: summarizeMonth(month, settings, shifts, today) })).filter((r) => r.sum.worked.length);
  const totals = {};
  for (const r of rows) totals[r.currency] = (totals[r.currency] || 0) + r.sum.earned;
  if (rows.length < 2) return null;
  return (
    <section className="card space-y-2 p-4 sm:p-6" aria-label={t("Усі кав'ярні за місяць")}>
      <h2 className="mb-3 font-bold">{t("Усі кав'ярні за місяць")}</h2>
      {rows.map((r) => <Row key={r.id} label={`${r.name}, ${shiftsWord(r.sum.worked.length)}`} value={price(r.sum.earned, r.currency)} />)}
      <div className="border-t border-line pt-2"><Row strong label={t('Разом зароблено')} value={Object.entries(totals).map(([c, n]) => price(n, c)).join(' + ')} tone="text-accent-ink" /></div>
    </section>
  );
}

export default function Salary({ data, actions, today, month, setMonth, openDay, goTo }) {
  const toast = useToast();
  const [period, setPeriod] = useState('month');
  const { settings, shifts, payouts } = data;
  const thisMonth = monthOf(today);
  const lang = getLang();
  const byMonth = period === 'month';

  const { sum, rows } = useMemo(() => {
    if (period === 'month') {
      const s = summarizeMonth(month, settings, shifts, today);
      return { sum: s, rows: s.worked.map((d) => ({ id: d.key, name: Number(d.key.slice(8)), full: dayLabel(d.key), base: d.rate, bonus: d.bonus, tips: d.tips })) };
    }
    const first = period === 'half' ? shiftMonth(thisMonth, -5) : `${thisMonth.slice(0, 4)}-01`;
    const months = Array.from({ length: period === 'half' ? 6 : Number(thisMonth.slice(5)) }, (_, i) => shiftMonth(first, i));
    return {
      sum: summarize(`${first}-01`, monthRange(thisMonth)[1], settings, shifts, today),
      rows: months.map((m) => ({ m, s: summarizeMonth(m, settings, shifts, today) }))
        .map(({ m, s }) => ({ id: m, name: monthShort(m), full: monthLabel(m), base: s.base, bonus: s.bonus, tips: s.tips })),
    };
  }, [period, month, settings, shifts, today, thisMonth, lang]);

  const missing = sum.missing.filter((d) => termsAt(settings, d.key).bonusMode !== 'none').length; // без відсотка каса зарплату не міняє
  const money = settle(sum.earned, payouts, month);
  const share = async () => {
    const r = await shareText(payslip(month, monthLabel(month), settings, sum, money));
    if (r === 'copied') toast(t('Розрахунок скопійовано'));
    if (r === 'failed') toast(t('Не вдалося скопіювати'), 'error');
  };
  const exportCsv = () => downloadCsv(`baristaflow-${byMonth ? month : period}.csv`, toCsv([
    [t('Дата'), t('Тип'), t('Каса'), t('Ставка'), '%', t('Бонус від каси'), t('Зарплата'), t('Чайові'), t('Нотатка'), ...(sum.hours ? [t('Години')] : [])],
    ...sum.worked.map((d) => [d.key, d.type === 'extra' ? t('Заміна') : t('Зміна'), d.revenue, d.rate, d.percent, d.bonus, d.total, d.tips, d.note, ...(sum.hours ? [d.hours] : [])]),
  ]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-xl font-bold"><BarChart3 className="size-5 text-accent-ink" /> {t('Статистика та прибуток')}</h1>
        <div className="w-full sm:w-72"><Segmented label={t('Період')} options={PERIODS.map((p) => ({ ...p, label: t(p.label) }))} value={period} onChange={setPeriod} /></div>
      </div>
      {byMonth && <MonthNav month={month} onChange={setMonth} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard id="earned" icon={Wallet} tone="text-accent-ink" label={t('Зароблено (ЗП)')} value={price(sum.earned)}>{t('За {0} (ставка + %, без чайових)', shiftsWord(sum.worked.length))}</StatCard>
        <StatCard icon={TrendingUp} tone="text-good" label={t('Бонус від каси')} value={price(sum.bonus)}>{t('З каси {0}', price(sum.revenue))}</StatCard>
        <StatCard icon={Clock} tone="text-info" label={t('Базова ставка')} value={price(sum.base)}>{t('За {0}', shiftsWord(sum.worked.length))}{sum.hours > 0 && `, ${t('{0} год', num(sum.hours))}`}</StatCard>
        <StatCard icon={Coins} tone="text-tips" label={t('Чайові (окремо)')} value={price(sum.tips)}>{t('Не входять в ЗП ☕')}</StatCard>
      </div>
      {missing > 0 && <p className="px-1 text-sm text-warn">{t('Каса не записана: {0}. Там враховано лише ставку.', shiftsWord(missing))}</p>}

      <section className="card p-4 sm:p-6" aria-label={t('Динаміка заробітку')}>
        <h2 className="mb-4 font-bold">{t('Динаміка заробітку (Ставка + Бонус + Чайові)')}</h2>
        {sum.worked.length ? <Bars key={`${period}${month}`} rows={rows} /> : <Empty>{t('За цей період ще немає записаних змін.')}</Empty>}
      </section>

      {byMonth && (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <section className="card p-4 sm:p-6" aria-label={t('Виплати')}>
            <h2 className="mb-3 font-bold">{t('Виплати')}</h2>
            <Payouts month={month} monthName={monthLabel(month)} today={today} settlement={money} actions={actions} />
          </section>
          <section className="card space-y-4 p-4 sm:p-6" aria-label={t('Прогноз і ціль')}>
            <h2 className="font-bold">{t('Прогноз і ціль')}</h2>
            <div>
              <p className="text-2xl font-bold">{price(Math.round(forecast(sum)))}</p>
              <p className="mt-1 text-sm text-dim">{sum.planned.length ? t('Прогноз на місяць, попереду {0}.', shiftsWord(sum.planned.length)) : t('Запланованих змін у цьому місяці більше немає.')}</p>
            </div>
            {month === thisMonth && <Goal settings={settings} sum={sum} today={today} onOpenSettings={() => goTo('settings')} />}
            <button type="button" className="btn btn-quiet w-full" onClick={share}><Share2 className="size-4" /> {t('Надіслати розрахунок')}</button>
          </section>
        </div>
      )}

      {byMonth && data.books?.length > 1 && <AllJobs books={data.books} month={month} today={today} />}

      <section className="card overflow-hidden" aria-label={t('Зміни')}>
        <div className="flex items-center justify-between gap-3 border-b border-line p-4 sm:px-6">
          <h2 className="font-bold">{t('Деталі відпрацьованих змін')}</h2>
          <button type="button" className="btn btn-quiet shrink-0" onClick={exportCsv} disabled={!sum.worked.length}><Download className="size-4" /> CSV</button>
        </div>
        {sum.worked.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-sunken text-dim">
                <tr>{[t('Дата'), t('Каса'), t('% бонус'), t('Чайові')].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}<th className="px-4 py-3 text-right font-medium">{t('ЗП (без чайових)')}</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...sum.worked].reverse().map((d) => (
                  <tr key={d.key} onClick={() => openDay(d.key)} className="cursor-pointer hover:bg-accent/8">
                    <td className="max-w-44 px-4 py-3 font-medium">
                      <button type="button" className="text-left">{dayLabel(d.key)}</button>{d.type === 'extra' && <span className="ml-1.5 text-xs text-tips">{t('заміна')}</span>}{d.hours > 0 && <span className="ml-1.5 text-xs text-dim">{t('{0} год', num(d.hours))}</span>}
                      {d.note && <span className="block truncate text-xs font-normal text-dim">{d.note}</span>}
                    </td>
                    <td className="px-4 py-3">{d.revenue ? price(d.revenue) : <span className="text-warn">{t('не записана')}</span>}</td>
                    <td className="px-4 py-3 text-good">{d.bonus > 0 ? `+${price(d.bonus)} (${pct(d.percent)})` : '–'}</td>
                    <td className="px-4 py-3 text-tips">{d.tips > 0 ? price(d.tips) : '–'}</td>
                    <td className="px-4 py-3 text-right font-bold text-accent-ink">{price(d.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>{t('За цей період ще немає записаних змін.')}</Empty>}
      </section>
    </div>
  );
}
