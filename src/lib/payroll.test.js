import { describe, expect, it } from 'vitest';
import {
  calcBonus, changeSchedule, changeTerms, dayInfo, DEFAULT_TERMS, forecast, goalPlan, nextTier,
  revenueForBonus, round2, settle, summarizeMonth, toCsv, toNumber,
} from './payroll.js';
import { calendarKeys, plural } from './dates.js';

const base = { ...DEFAULT_TERMS, anchorDate: '2026-12-01', workStartDate: '2026-12-01' };

// Формула з першої версії застосунку: нова має давати ті самі суми.
function legacyBonus(rev, s) {
  if (rev <= 0 || s.bonusMode === 'none') return 0;
  if (s.bonusMode === 'single') return (rev * s.singlePercent) / 100;
  if (s.bonusMode === 'ladder') {
    let p = 0;
    for (const t of [...s.bonusTiers].sort((a, b) => a.min - b.min)) if (rev >= t.min) p = t.percent;
    return (rev * p) / 100;
  }
  if (s.bonusMode === 'overThreshold') return rev <= s.tierThreshold ? 0 : ((rev - s.tierThreshold) * s.tierHighPercent) / 100;
  return (rev * (rev >= s.tierThreshold ? s.tierHighPercent : s.tierLowPercent)) / 100;
}

describe('бонус', () => {
  it('збігається з попередньою версією в усіх режимах', () => {
    for (const bonusMode of ['ladder', 'none', 'single', 'tiered', 'overThreshold'])
      for (let rev = 0; rev <= 60000; rev += 137) {
        const s = { ...base, bonusMode, tierLowPercent: 0.3 };
        expect(calcBonus(rev, s).bonus).toBe(round2(legacyBonus(rev, s)));
      }
  });
  it('межі драбинки', () => {
    expect(calcBonus(29999, base).bonus).toBe(0);
    expect(calcBonus(30000, base)).toEqual({ percent: 0.5, bonus: 150 });
    expect(calcBonus(40000, base)).toEqual({ percent: 1, bonus: 400 });
  });
  it('ділиться між баристами на зміні', () => {
    expect(calcBonus(40000, { ...base, bonusSplit: 2 }).bonus).toBe(200);
  });
  it('зворотний розрахунок каси справді дає потрібний бонус', () => {
    for (const bonusMode of ['ladder', 'single', 'tiered', 'overThreshold'])
      for (const target of [50, 150, 333, 400, 900]) {
        const s = { ...base, bonusMode, bonusSplit: 2 };
        const rev = revenueForBonus(target, s);
        expect(calcBonus(rev, s).bonus).toBeGreaterThanOrEqual(target - 0.01);
      }
    expect(revenueForBonus(100, { ...base, bonusMode: 'none' })).toBe(null);
  });
  it('показує, скільки лишилось до наступного рівня', () => {
    expect(nextTier(35000, base)).toMatchObject({ min: 40000, percent: 1, left: 5000 });
    expect(nextTier(45000, base)).toBe(null);
  });
});

describe('зміни та графік', () => {
  it('2/2 від першого робочого дня, також назад у часі', () => {
    const work = ['2026-11-27', '2026-11-28', '2026-12-01', '2026-12-02', '2026-12-05'];
    const off = ['2026-11-29', '2026-11-30', '2026-12-03', '2026-12-04'];
    work.forEach((k) => expect(dayInfo(k, base, {}).isWorking).toBe(true));
    off.forEach((k) => expect(dayInfo(k, base, {}).isWorking).toBe(false));
  });
  it('чайові не входять у зарплату, своя ставка працює, навіть нульова', () => {
    const shifts = { '2026-12-01': { type: 'work', revenue: 40000, tips: 500, customRate: 1500 } };
    expect(dayInfo('2026-12-01', base, shifts).total).toBe(1900);
    shifts['2026-12-01'].customRate = 0;
    expect(dayInfo('2026-12-01', base, shifts).total).toBe(400);
  });
  it('вихідний не дає ні ставки, ні каси', () => {
    const d = dayInfo('2026-12-01', base, { '2026-12-01': { type: 'off', revenue: 40000, tips: 50 } });
    expect([d.total, d.revenue, d.tips]).toEqual([0, 0, 0]);
  });
  it('місяць: зароблене, заплановане, без каси', () => {
    const sum = summarizeMonth('2026-12', base, { '2026-12-01': { type: 'work', revenue: 40000, tips: 0 } }, '2026-12-05');
    expect(sum.worked.map((d) => d.key)).toEqual(['2026-12-01', '2026-12-02', '2026-12-05']);
    expect(sum.earned).toBe(1330 * 3 + 400);
    expect(sum.missing).toHaveLength(2);
    expect(sum.planned).toHaveLength(13);
    expect(forecast(sum)).toBe(1330 * 16 + 400 * 14);
  });
  it('дні до початку роботи не рахуються', () => {
    const sum = summarizeMonth('2026-12', { ...base, workStartDate: '2026-12-05' }, {}, '2026-12-06');
    expect(sum.worked).toHaveLength(2);
  });
});

describe('історія умов', () => {
  it('нова ставка не змінює минулі зміни', () => {
    const s = { ...base, ...changeTerms(base, { ...base, baseRate: 1500 }, '2026-12-05') };
    expect(dayInfo('2026-12-02', s, {}).rate).toBe(1330);
    expect(dayInfo('2026-12-05', s, {}).rate).toBe(1500);
    const again = { ...s, ...changeTerms(s, { ...s, baseRate: 1600 }, '2026-12-05') };
    expect(dayInfo('2026-12-02', again, {}).rate).toBe(1330);
    expect(dayInfo('2026-12-05', again, {}).rate).toBe(1600);
    expect(again.payHistory).toHaveLength(2);
  });
  it('«для всіх змін» перераховує все', () => {
    const s = { ...base, ...changeTerms(base, { ...base, baseRate: 1500 }, null) };
    expect(dayInfo('2026-12-01', s, {}).rate).toBe(1500);
  });
  it('новий графік не переписує минулий', () => {
    const s = { ...base, ...changeSchedule(base, { anchorDate: '2026-12-11', on: 3, off: 3 }, '2026-12-11') };
    expect(dayInfo('2026-12-01', s, {}).isWorking).toBe(true);
    expect(dayInfo('2026-12-03', s, {}).isWorking).toBe(false);
    expect(dayInfo('2026-12-13', s, {}).isWorking).toBe(true);
    expect(dayInfo('2026-12-14', s, {}).isWorking).toBe(false);
  });
});

describe('ціль, виплати, експорт', () => {
  it('план до цілі сходиться з розрахунком', () => {
    const sum = summarizeMonth('2026-12', base, {}, '2026-12-01');
    const plan = goalPlan(26000, sum, base);
    expect(plan.status).toBe('revenue');
    const total = sum.earned + sum.planned.reduce((a, d) => a + d.rate + calcBonus(plan.revenue, base).bonus, 0);
    expect(total).toBeGreaterThanOrEqual(26000);
    expect(goalPlan(1000, sum, base).status).toBe('done');
    expect(goalPlan(20000, sum, base).status).toBe('byRate');
    expect(goalPlan(90000, sum, { ...base, bonusMode: 'none' }).status).toBe('impossible');
  });
  it('залишок до виплати', () => {
    const p = [
      { month: '2026-12', kind: 'advance', amount: 5000 }, { month: '2026-12', kind: 'fine', amount: 200 },
      { month: '2026-12', kind: 'bonus', amount: 500 }, { month: '2026-11', kind: 'salary', amount: 9999 },
    ];
    expect(settle(20000, p, '2026-12')).toMatchObject({ due: 20300, paid: 5000, left: 15300 });
  });
  it('числа з полів вводу', () => {
    expect(toNumber('1 330,50')).toBe(1330.5);
    expect(toNumber('-5')).toBe(0);
    expect(toNumber('abc')).toBe(0);
  });
  it('CSV не виконує формули', () => {
    expect(toCsv([['=HYPERLINK("x")', 12.5]])).toBe('\uFEFF"\'=HYPERLINK(""x"")";"12,5"');
  });
  it('календар і відмінювання', () => {
    expect(calendarKeys('2026-12')[0]).toBe('2026-11-30');
    expect(calendarKeys('2026-12')).toHaveLength(35);
    expect([1, 2, 5, 11, 21].map((n) => plural(n, 'a', 'b', 'c'))).toEqual(['a', 'b', 'c', 'c', 'a']);
  });
});

it('зіпсовані налаштування в базі не валять розрахунок', () => {
  for (const bad of [{ payHistory: [{ x: 1 }, null] }, { scheduleHistory: [{ from: 5 }] }, { bonusTiers: [null] }, { bonusTiers: 'x' }, { anchorDate: 5 }]) {
    expect(() => summarizeMonth('2026-12', { ...base, ...bad }, { '2026-12-01': { type: 'work', revenue: 100 } }, '2026-12-27')).not.toThrow();
  }
});
