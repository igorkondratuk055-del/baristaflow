import { useEffect, useState } from 'react';
import { CalendarPlus, Minus, Plus, Send, Trash2 } from 'lucide-react';
import { dayLabel } from '../lib/dates.js';
import { round2, toNumber, uah } from '../lib/payroll.js';
import { Field, MoneyInput, Row, shareText, useToast } from '../components/ui.jsx';

const DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5];
const EMPTY = { counts: {}, float: '', terminal: '', taken: '', expected: '' };
const KEY = 'bf:cash';

export default function Cash({ data, today, openDay }) {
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
  useEffect(() => localStorage.setItem(KEY, JSON.stringify({ ...z, day: today })), [z, today]);
  const [confirmClear, setConfirmClear] = useState(false);

  const count = (d) => Math.floor(toNumber(z.counts[d]));
  const setCount = (d, v) => setZ((p) => ({ ...p, counts: { ...p.counts, [d]: v } }));
  const set = (k) => (v) => setZ((p) => ({ ...p, [k]: v }));

  const drawer = round2(DENOMS.reduce((s, d) => s + d * count(d), 0));
  const cash = round2(drawer - toNumber(z.float) + toNumber(z.taken));
  const total = round2(cash + toNumber(z.terminal));
  const diff = z.expected.trim() === '' ? null : round2(total - toNumber(z.expected));
  const touched = drawer > 0 || toNumber(z.terminal) > 0;
  const verdict = diff === null ? '' : diff === 0 ? 'Каса сходиться' : diff > 0 ? `Надлишок ${uah(diff)}` : `Нестача ${uah(-diff)}`;

  const share = async () => {
    const r = await shareText([
      `Каса${data.settings.coffeeShopName ? `, ${data.settings.coffeeShopName}` : ''}, ${dayLabel(today)}`,
      `Готівка в шухляді: ${uah(drawer)}`,
      `Розмін на ранок: ${uah(toNumber(z.float))}`,
      ...(toNumber(z.taken) ? [`Видано з каси: ${uah(toNumber(z.taken))}`] : []),
      `Виручка готівкою: ${uah(cash)}`,
      `Термінал: ${uah(toNumber(z.terminal))}`,
      `Разом: ${uah(total)}`,
      ...(verdict ? [`Звірка: ${verdict.toLowerCase()}`] : []),
    ].join('\n'));
    if (r === 'copied') toast('Звіт скопійовано, вставте його в чат');
    if (r === 'failed') toast('Не вдалося скопіювати', 'error');
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_22rem]">
      <section className="card p-4 sm:p-5" aria-label="Готівка">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h1 className="text-lg font-bold">Готівка в касі</h1>
          <button type="button" className={`btn ${confirmClear ? 'btn-danger' : 'text-dim hover:text-ink'}`} onBlur={() => setConfirmClear(false)} onClick={() => { if (confirmClear) { setZ(EMPTY); setConfirmClear(false); } else setConfirmClear(true); }}>
            <Trash2 className="size-4" /> {confirmClear ? 'Точно очистити?' : 'Очистити'}
          </button>
        </div>
        <ul className="divide-y divide-line">
          {DENOMS.map((d) => {
            const name = d < 1 ? '50 коп' : `${d} ₴`;
            return (
              <li key={d} className="flex items-center gap-2 py-1.5">
                <span className="w-16 font-semibold">{name}</span>
                <button type="button" className="icon-btn border border-line" aria-label={`Менше: ${name}`} disabled={!count(d)} onClick={() => setCount(d, count(d) > 1 ? String(count(d) - 1) : '')}><Minus className="size-4" /></button>
                <input type="text" inputMode="numeric" aria-label={`Кількість: ${name}`} placeholder="0" maxLength={5} className="field w-16! px-1! text-center font-semibold" value={z.counts[d] || ''} onFocus={(e) => e.target.select()} onChange={(e) => setCount(d, e.target.value.replace(/\D/g, ''))} />
                <button type="button" className="icon-btn border border-line" aria-label={`Більше: ${name}`} onClick={() => setCount(d, String(count(d) + 1))}><Plus className="size-4" /></button>
                <span className="ml-auto text-right text-sm text-dim">{count(d) ? uah(d * count(d)) : ''}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card space-y-4 p-5 lg:sticky lg:top-5" aria-label="Звірка">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Розмін на ранок"><MoneyInput placeholder="0" value={z.float} onChange={set('float')} /></Field>
          <Field label="Видано з каси"><MoneyInput placeholder="0" value={z.taken} onChange={set('taken')} /></Field>
          <Field label="Термінал"><MoneyInput placeholder="0" value={z.terminal} onChange={set('terminal')} /></Field>
          <Field label="За Z-звітом"><MoneyInput placeholder="для звірки" value={z.expected} onChange={set('expected')} /></Field>
        </div>
        <p className="text-xs text-dim">«Видано з каси»: закупка молока, інкасація та інші гроші, взяті протягом дня.</p>
        <div className="space-y-1.5 border-t border-line pt-4">
          <Row label="Готівка в шухляді" value={uah(drawer)} />
          <Row label="Виручка готівкою" value={uah(cash)} />
          <Row label="Термінал" value={uah(toNumber(z.terminal))} />
          <Row strong label="Разом каса" value={uah(total)} />
        </div>
        {verdict && touched && (
          <p role="status" className={`rounded-xl px-4 py-3 text-center font-semibold ${diff === 0 ? 'bg-good/15 text-good' : diff > 0 ? 'bg-warn/15 text-warn' : 'bg-bad/15 text-bad'}`}>{verdict}</p>
        )}
        <button type="button" className="btn btn-primary w-full" disabled={!touched || total <= 0} onClick={() => openDay(today, { revenue: total })}><CalendarPlus className="size-4" /> Записати в сьогоднішню зміну</button>
        <button type="button" className="btn btn-quiet w-full" disabled={!touched} onClick={share}><Send className="size-4" /> Надіслати звіт</button>
      </section>
    </div>
  );
}
