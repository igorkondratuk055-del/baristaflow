import { dayLabel } from '../lib/dates.js';
import { uah } from '../lib/payroll.js';
import { Empty } from './ui.jsx';

export default function ShiftList({ list, onPick }) {
  if (!list.length) return <Empty>За цей період ще немає відпрацьованих змін.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {[...list].reverse().map((d) => (
        <li key={d.key}>
          <button type="button" onClick={() => onPick(d.key)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 px-5 py-3 text-left hover:bg-sunken">
            <span className="min-w-0">
              <span className="font-medium">{dayLabel(d.key)}</span>
              {d.type === 'extra' && <span className="ml-2 text-xs text-tips">заміна</span>}
              <span className="block truncate text-sm text-dim">
                {d.revenue ? `Каса ${uah(d.revenue)}` : <span className="text-warn">Каса не записана</span>}
                {d.tips > 0 && `, чайові ${uah(d.tips)}`}{d.note && `, ${d.note}`}
              </span>
            </span>
            <span className="text-right">
              <span className="font-bold">{uah(d.total)}</span>
              {d.bonus > 0 && <span className="block text-sm text-good">+{uah(d.bonus)} ({String(d.percent).replace('.', ',')}%)</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
