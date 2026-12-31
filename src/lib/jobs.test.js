import { afterEach, describe, expect, it } from 'vitest';
import { setCurrency } from './currency.js';
import { setLang, t } from './i18n.js';
import { changeTerms, closeJob, dayInfo, DEFAULT_TERMS, jobSettings, price, summarizeMonth, unrecorded } from './payroll.js';

const plain = (s) => s.replace(/\s/g, ' ');
const hourly = { ...DEFAULT_TERMS, payType: 'hour', baseRate: 30.5, shiftHours: 8, bonusMode: 'single', singlePercent: 1, anchorDate: '2026-12-01', workStartDate: '2026-12-01' };
afterEach(() => { setCurrency('UAH'); setLang('uk'); });

describe('оплата за годину', () => {
  it('рахує звичайні й вписані години, а інша оплата важливіша', () => {
    const d = (s) => dayInfo('2026-12-01', hourly, s ? { '2026-12-01': { type: 'work', ...s } } : {});
    expect([d().rate, d().hours]).toEqual([244, 8]);
    expect(d({ hours: 6.5, revenue: 1000 }).total).toBe(208.25);
    expect(d({ hours: 6, customRate: 500 }).rate).toBe(500);
    expect(d({ type: 'off', hours: 6 }).hours).toBe(0);
  });
  it('перехід на години не змінює минулих місяців', () => {
    const old = { ...DEFAULT_TERMS, bonusMode: 'none', anchorDate: '2026-11-01', workStartDate: '2026-11-01' };
    const next = { ...old, ...changeTerms(old, { ...old, payType: 'hour', baseRate: 100, shiftHours: 10 }, '2026-12-01') };
    expect(summarizeMonth('2026-11', next, {}, '2026-12-31')).toMatchObject({ earned: 16 * 1330, hours: 0 });
    expect(summarizeMonth('2026-12', next, {}, '2026-12-31')).toMatchObject({ earned: 15 * 1000, hours: 150 });
  });
});

describe('валюта', () => {
  it('міняє знак у сумах і підписах', () => {
    setCurrency('PLN');
    expect([plain(price(1330.5)), t('Ставка, ₴')]).toEqual(['1 330,50 zł', 'Ставка, zł']);
    setCurrency('USD');
    expect([plain(price(5)), plain(price(5, 'EUR'))]).toEqual(['$5', '5 €']);
    setCurrency(undefined);
    expect(plain(price(5))).toBe('5 ₴');
  });
});

describe('кілька кав\'ярень', () => {
  const job = jobSettings({ shop: 'Друга', terms: DEFAULT_TERMS, currency: 'EUR', on: 1, off: 1, start: '2026-12-20' }, '2026-12-25');
  it('закрита не має нових змін, а старі лишаються', () => {
    const closed = { ...job, ...closeJob(job, '2026-12-25') };
    const sum = summarizeMonth('2026-12', closed, {}, '2026-12-25');
    expect([sum.worked.at(-1).key, sum.planned.length]).toEqual(['2026-12-24', 0]);
    expect(unrecorded(closed, {}, '2026-12-25', '23:00')).toEqual([]);
  });
  it('нагадує про незаписані зміни, сьогоднішню лише після закриття', () => {
    const shifts = { '2026-12-22': { type: 'work', revenue: 5 } };
    expect(unrecorded(job, shifts, '2026-12-24', '20:59')[0]).toBe('2026-12-20');
    expect(unrecorded(job, shifts, '2026-12-24', '21:00').slice(0, 2)).toEqual(['2026-12-24', '2026-12-20']);
    expect(unrecorded({ ...job, bonusMode: 'none' }, shifts, '2026-12-24', '23:00')).toEqual([]);
  });
});
