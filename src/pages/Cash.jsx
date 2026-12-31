import { useEffect, useState } from 'react';
import { Calculator, CalendarPlus, Copy, Trash2 } from 'lucide-react';
import { dayLabel } from '../lib/dates.js';
import { getCurrency } from '../lib/currency.js';
import { t } from '../lib/i18n.js';
import { round2, toNumber, price } from '../lib/payroll.js';
import { Field, MoneyInput, Row, shareText, useToast } from '../components/ui.jsx';

const EMPTY = { counts: {}, float: '', terminal: '', taken: '', expected: '' };

export default function Cash({ data, today, openDay }) {
  const cur = getCurrency();
  const DENOMS = cur.notes;
  const KEY = data.id > '1' ? `bf:cash:${data.id}` : 'bf:cash';
  const toast = useToast();
  // Чернетка живе до кінця дня, тож випадкове оновлення сторінки не стирає підрахунок.
  const [z, setZ] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return saved?.day === today ? { ...EMPTY, ...saved } : EMPTY;
    } catch {
      return EMPTY;
    }
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify({ ...z, day: today })), [z, today, KEY]);
  const [confirmClear, setConfirmClear] = useState(false);

  const count = (d) => Math.floor(toNumber(z.counts[d]));
  const setCount = (d, v) => setZ((p) => ({ ...p, counts: { ...p.counts, [d]: v } }));
  const set = (k) => (v) => setZ((p) => ({ ...p, [k]: v }));

  const drawer = round2(DENOMS.reduce((s, d) => s + d * count(d), 0));
  const cash = round2(drawer - toNumber(z.float) + toNumber(z.taken));
  const total = round2(cash + toNumber(z.terminal));
  const diff = z.expected.trim() === '' ? null : round2(total - toNumber(z.expected));
  const touched = drawer > 0 || toNumber(z.terminal) > 0;
  const verdict = diff === null ? '' : diff === 0 ? t('Сходиться ідеально ✅') : diff > 0 ? t('Надлишок: +{0} ⚠️', price(diff)) : t('Нестача: {0} ❌', price(-diff));

  const share = async () => {
    const shop = data.settings.coffeeShopName;
    const r = await shareText([
      `📊 ${t('Z-звіт')}${shop ? ` (${shop})` : ''}, ${dayLabel(today)}`,
      `${t('Готівка в шухляді')}: ${price(drawer)}`,
      `${t('Ранковий розмін')}: ${price(toNumber(z.float))}`,
      ...(toNumber(z.taken) ? [`${t('Видано з каси')}: ${price(toNumber(z.taken))}`] : []),
      `${t('Виручка готівкою')}: ${price(cash)}`,
      `${t('Термінал')}: ${price(toNumber(z.terminal))}`,
      `${t('Разом каса')}: ${price(total)}`,
      ...(verdict ? [`${t('Звірка')}: ${verdict}`] : []),
    ].join('\n'));
    if (r === 'copied') toast(t('Z-звіт скопійовано для Telegram!'));
    if (r === 'failed') toast(t('Не вдалося скопіювати'), 'error');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold"><Calculator className="size-5 text-accent-ink" /> {t('Калькулятор каси (Z-звіт)')}</h1>
          <p className="mt-0.5 text-xs text-dim">{t('Швидкий підрахунок купюр, терміналу та звірка на закритті зміни')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={`btn ${confirmClear ? 'btn-danger' : 'btn-quiet'}`} onBlur={() => setConfirmClear(false)} onClick={() => { if (confirmClear) { setZ(EMPTY); setConfirmClear(false); } else setConfirmClear(true); }}>
            <Trash2 className="size-4" /> {confirmClear ? t('Точно?') : t('Очистити')}
          </button>
          <button type="button" className="btn btn-primary" disabled={!touched} onClick={share}><Copy className="size-4" /> {t('Для Telegram')}</button>
        </div>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-5">
        <section className="card space-y-2.5 p-4 sm:p-5 md:col-span-3" aria-label={t('Купюри та монети в касі')}>
          <h2 className="text-sm font-bold">{t('Купюри та монети в касі')}</h2>
          <ul className="space-y-2">
            {DENOMS.map((d) => {
              const name = d === 0.5 && cur.id === 'UAH' ? t('50 коп') : price(d);
              return (
                <li key={d} className="flex items-center justify-between gap-1.5 rounded-xl border border-line bg-sunken p-1.5 pl-2.5">
                  <span className="w-17 shrink-0 text-sm font-bold">{name}</span>
                  <span className="flex items-center gap-1.5">
                    <button type="button" className="icon-btn size-10 border border-line bg-surface font-bold" aria-label={t('Менше: {0}', name)} disabled={!count(d)} onClick={() => setCount(d, count(d) > 1 ? String(count(d) - 1) : '')}>−</button>
                    <input type="text" inputMode="numeric" aria-label={t('Кількість: {0}', name)} placeholder="0" maxLength={5} className="field min-h-10! w-14! bg-surface! px-1! text-center font-semibold" value={z.counts[d] || ''} onFocus={(e) => e.target.select()} onChange={(e) => setCount(d, e.target.value.replace(/\D/g, ''))} />
                    <button type="button" className="icon-btn size-10 border border-line bg-surface font-bold" aria-label={t('Більше: {0}', name)} onClick={() => setCount(d, String(count(d) + 1))}>+</button>
                  </span>
                  <span className="min-w-0 flex-1 truncate text-right text-xs font-semibold text-dim">{price(d * count(d))}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-4 md:col-span-2">
          <section className="card space-y-3 p-4 sm:p-5" aria-label={t('Звірка')}>
            <h2 className="text-sm font-bold">{t('Звірка')}</h2>
            <Field label={t('Ранковий розмін (₴)')}><MoneyInput placeholder={cur.id === 'UAH' ? t('Наприклад, 1000') : ''} value={z.float} onChange={set('float')} /></Field>
            <Field label={t('Термінал / картка (₴)')}><MoneyInput placeholder={cur.id === 'UAH' ? t('Наприклад, 15400') : ''} value={z.terminal} onChange={set('terminal')} /></Field>
            <Field label={t('Видано з каси (₴)')}><MoneyInput placeholder={t('Молоко, інкасація')} value={z.taken} onChange={set('taken')} /></Field>
            <Field label={t('Каса по програмі / Z-звіту (₴)')}><MoneyInput placeholder={t('Для звірки нестачі')} value={z.expected} onChange={set('expected')} /></Field>
          </section>
          <section className="card space-y-2 p-4 sm:p-5" aria-label={t('Разом каса')}>
            <Row label={t('Готівка в шухляді')} value={price(drawer)} />
            <Row label={t('Виручка готівкою')} value={price(cash)} />
            <Row label={t('Термінал')} value={price(toNumber(z.terminal))} />
            <div className="border-t border-line pt-2"><Row strong label={t('Разом каса')} value={price(total)} tone="text-accent-ink" /></div>
            {verdict && touched && <p role="status" className={`rounded-xl p-2.5 text-center text-sm font-bold ${diff === 0 ? 'bg-good/15 text-good' : diff > 0 ? 'bg-warn/15 text-warn' : 'bg-bad/15 text-bad'}`}>{verdict}</p>}
            <button type="button" className="btn btn-quiet mt-2 w-full" disabled={!touched || total <= 0} onClick={() => openDay(today, { revenue: total })}><CalendarPlus className="size-4" /> {t('Записати в сьогоднішню зміну')}</button>
          </section>
        </div>
      </div>
    </div>
  );
}
