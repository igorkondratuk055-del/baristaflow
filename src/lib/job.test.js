import { describe, expect, it } from 'vitest';
import { demoData, demoMonth } from './demo.js';
import { changeJob, DEFAULT_TERMS, pickTerms, scheduleAt, settle, summarizeMonth, termsAt } from './payroll.js';

const old = { ...DEFAULT_TERMS, coffeeShopName: 'Зерно', bonusMode: 'none', baseRate: 1000, anchorDate: '2026-12-01', scheduleOn: 2, scheduleOff: 2 };
const job = { shop: 'Нова', terms: pickTerms({ bonusMode: 'single', singlePercent: 2, baseRate: 1500 }), on: 3, off: 3, start: '2026-12-21', last: null };
const shifts = { '2026-12-01': { type: 'work', revenue: 30000 }, '2026-12-21': { type: 'work', revenue: 30000 } };

describe("нова кав'ярня", () => {
  it('старі зміни рахуються за старими умовами, нові за новими', () => {
    const next = { ...old, ...changeJob(old, job) };
    expect(next.coffeeShopName).toBe('Нова');
    expect([termsAt(next, '2026-12-20').baseRate, termsAt(next, '2026-12-21').baseRate]).toEqual([1000, 1500]);
    expect(scheduleAt(next, '2026-12-20').on).toBe(2);
    const sum = summarizeMonth('2026-12', next, shifts, '2026-12-22');
    // старі: 1,2,5,6,9,10,13,14,17,18; нові: 21,22
    expect(sum.worked.map((d) => Number(d.key.slice(8)))).toEqual([1, 2, 5, 6, 9, 10, 13, 14, 17, 18, 21, 22]);
    expect(sum.earned).toBe(10 * 1000 + 2 * 1500 + 600);
  });
  it('перерва між роботами не додає зарплати, а записане лишається', () => {
    const next = { ...old, ...changeJob(old, { ...job, last: '2026-12-10' }) };
    const sum = summarizeMonth('2026-12', next, shifts, '2026-12-22');
    expect(sum.worked.map((d) => Number(d.key.slice(8)))).toEqual([1, 2, 5, 6, 9, 10, 21, 22]);
  });
  it('другий перехід не псує перший', () => {
    const one = { ...old, ...changeJob(old, job) };
    const two = { ...one, ...changeJob(one, { ...job, terms: pickTerms({ baseRate: 2000 }), start: '2027-02-01', last: '2027-01-20' }) };
    expect(['2026-12-05', '2027-01-05', '2027-02-05'].map((d) => termsAt(two, d).baseRate)).toEqual([1000, 1500, 2000]);
    expect(scheduleAt(two, '2027-01-25').anchorDate).toBe('');
  });
});

describe('приклад без акаунта', () => {
  it.each(['2027-01-01', '2026-12-31', '2026-02-07', '2026-08-08'])('%s: є що показати', (today) => {
    const d = demoData(today);
    const month = demoMonth(today);
    const sum = summarizeMonth(month, d.settings, d.shifts, today);
    expect(sum.worked.length).toBeGreaterThan(2);
    expect(sum.bonus).toBeGreaterThan(0);
    expect(settle(sum.earned, d.payouts, month).due).toBeGreaterThan(0);
    expect(Object.keys(d.shifts).every((k) => k < today)).toBe(true);
  });
});
