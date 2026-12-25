import { describe, expect, it } from 'vitest';
import { buildContext, localAnswer, SUGGESTIONS, systemPrompt } from './assistant.js';
import { DEFAULT_TERMS } from './payroll.js';

const settings = { ...DEFAULT_TERMS, userName: 'Секретне Імʼя', email: 'x@y.z', phone: '+380', coffeeShopName: 'Заклад', anchorDate: '2026-12-01', workStartDate: '2026-12-01' };
const ctx = buildContext({
  settings, today: '2026-12-06',
  shifts: { '2026-12-01': { type: 'work', revenue: 40000, tips: 300 } },
  payouts: [{ month: '2026-12', kind: 'advance', amount: 2000 }],
});
const ask = (q) => localAnswer(q, ctx).replace(/[\u00a0\u202f]/g, ' ');

describe('помічник без інтернету', () => {
  it('рахує зароблене', () => expect(ask(SUGGESTIONS[0])).toContain('5 720 ₴ за 4 зміни'));
  it('рахує касу до цілі', () => expect(ask(SUGGESTIONS[1])).toMatch(/До 30 000 ₴ бракує 24 280 ₴/));
  it('знає вихідні', () => expect(ask(SUGGESTIONS[2])).toContain('7 грудня'));
  it('знає борг', () => expect(ask(SUGGESTIONS[3])).toContain('залишилось 3 720 ₴'));
  it('допомагає з кавою', () => expect(ask(SUGGESTIONS[4])).toContain('Помел дрібніше'));
  it('рахує зміну за касою', () => expect(ask('що буде з каси 42 000')).toContain('1 750 ₴'));
  it('розуміє «35 тис»', () => expect(ask('каса 35 тис скільки вийде')).toContain('1 505 ₴'));
  it('не приймає касу за тисячі', () => expect(ask('з 42000 каси')).toContain('1 750 ₴'));
  it('питання про гроші не плутає з кавою', () => expect(ask('скільки я заробив на каві')).toContain('5 720 ₴'));
  it('не передає особисті дані моделі', () => {
    const p = systemPrompt(ctx);
    for (const secret of ['Секретне', 'x@y.z', '+380', 'Заклад']) expect(p).not.toContain(secret);
  });
});
