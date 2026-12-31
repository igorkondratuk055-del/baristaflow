import { addDays, monthLabel, monthOf, monthShort, parseKey, shiftMonth, toKey } from './dates.js';

const monday = (day) => addDays(day, -((parseKey(day).getDay() + 6) % 7));
const short = (day) => `${day.slice(8)}.${day.slice(5, 7)}`;

// Скільки нових акаунтів у кожному з останніх тижнів чи місяців. dates: час створення від сервера.
export function signupRows(dates, unit, today) {
  const byWeek = unit === 'week';
  const bucket = byWeek ? monday : monthOf;
  const now = bucket(today);
  const rows = Array.from({ length: byWeek ? 8 : 12 }, (_, i, n = (byWeek ? 7 : 11) - i) => {
    const id = byWeek ? addDays(now, -7 * n) : shiftMonth(now, -n);
    return byWeek ? { id, name: short(id), full: `${short(id)} – ${short(addDays(id, 6))}`, count: 0 } : { id, name: monthShort(id), full: monthLabel(id), count: 0 };
  });
  const index = new Map(rows.map((r) => [r.id, r]));
  for (const date of dates) {
    const row = index.get(bucket(toKey(new Date(date))));
    if (row) row.count += 1;
  }
  return rows;
}

// Місяць, коли прийшло найбільше людей за весь час. За рівної кількості береться новіший.
export function bestMonth(dates) {
  const counts = {};
  for (const date of dates) { const m = monthOf(toKey(new Date(date))); counts[m] = (counts[m] || 0) + 1; }
  const [id, count] = Object.entries(counts).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0] || [];
  return id ? { name: monthLabel(id), count } : null;
}

// Хто відкривав застосунок за останні days днів, разом із сьогоднішнім.
export function activeSince(people, today, days) {
  const from = addDays(today, 1 - days);
  return people.filter((p) => { const d = new Date(p.lastActive); return p.lastActive && !Number.isNaN(d.getTime()) && toKey(d) >= from; }).length;
}
