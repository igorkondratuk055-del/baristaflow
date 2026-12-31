import { describe, expect, it } from 'vitest';
import { activeSince, bestMonth, signupRows } from './signups.js';

const at = (y, m, d) => new Date(y, m - 1, d, 12).toISOString();
const dates = [at(2026, 12, 31), at(2026, 12, 28), at(2026, 12, 27), at(2026, 11, 2), at(2024, 1, 1)];

describe('статистика реєстрацій', () => {
  it('тижні з понеділка, також через новий рік', () => {
    const rows = signupRows(dates, 'week', '2027-01-01');
    expect(rows).toHaveLength(8);
    expect(rows.at(-1)).toMatchObject({ id: '2026-12-28', full: '28.12 – 03.01', count: 2 });
    expect(rows.at(-2).count).toBe(1);
  });
  it('місяці: останні дванадцять, давніші не рахуються', () => {
    const rows = signupRows(dates, 'month', '2026-12-31');
    expect([rows[0].id, rows.length]).toEqual(['2026-01', 12]);
    expect([rows.at(-1).count, rows.at(-2).count, rows.reduce((s, r) => s + r.count, 0)]).toEqual([3, 1, 4]);
  });
  it('найкращий місяць, за рівності новіший', () => {
    expect(bestMonth(dates).count).toBe(3);
    expect(bestMonth([at(2025, 5, 1), at(2026, 2, 1)]).name).toContain('2026');
    expect(bestMonth([])).toBe(null);
  });
  it('активні за 7 днів', () => {
    const people = [{ lastActive: at(2026, 12, 31) }, { lastActive: at(2026, 12, 25) }, { lastActive: at(2026, 12, 24) }, {}, { lastActive: 'x' }];
    expect(activeSince(people, '2026-12-31', 7)).toBe(2);
  });
});
