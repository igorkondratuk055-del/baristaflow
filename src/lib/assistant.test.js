import { describe, expect, it } from 'vitest';
import { buildContext, localAnswer, moneyFacts, SUGGESTIONS } from './assistant.js';
import { LANGS, loadLang, setLang, t } from './i18n.js';
import { DEFAULT_TERMS } from './payroll.js';

const settings = { ...DEFAULT_TERMS, userName: 'Секретне Імʼя', email: 'x@y.z', phone: '+380', coffeeShopName: 'Заклад', anchorDate: '2026-12-01', workStartDate: '2026-12-01' };
const ctx = buildContext({
  settings, today: '2026-12-06',
  shifts: { '2026-12-01': { type: 'work', revenue: 40000, tips: 300 } },
  payouts: [{ month: '2026-12', kind: 'advance', amount: 2000 }],
});
const ask = (q) => localAnswer(q, ctx).replace(/[\u00a0\u202f]/g, ' ');

describe('помічник без інтернету', () => {
  it('рахує зароблене', () => expect(ask('Скільки я вже маю за цей місяць?')).toContain('5 720 ₴ за 4 зміни'));
  it('рахує касу до цілі', () => expect(ask('Яка каса потрібна, щоб вийти на 30 000 ₴?')).toMatch(/До 30 000 ₴ бракує 24 280 ₴/));
  it('знає вихідні', () => expect(ask('Коли мої найближчі вихідні?')).toContain('7 грудня'));
  it('знає борг', () => expect(ask('Скільки мені ще винні?')).toContain('залишилось 3 720 ₴'));
  it('допомагає з кавою', () => expect(ask('Еспресо кислить, що робити?')).toContain('Помел дрібніше'));
  it('рахує зміну за касою', () => expect(ask('що буде з каси 42 000')).toContain('1 750 ₴'));
  it('розуміє «35 тис»', () => expect(ask('каса 35 тис скільки вийде')).toContain('1 505 ₴'));
  it('не приймає касу за тисячі', () => expect(ask('з 42000 каси')).toContain('1 750 ₴'));
  it('питання про гроші не плутає з кавою', () => expect(ask('скільки я заробив на каві')).toContain('5 720 ₴'));
  it.each([['Як зробити матчу з молоком?', '70–80 °C'], ['рецепт рафу', 'вершків'], ['як збити молоко для лате', 'холодний пітчер'], ['лате гірчить', 'Помел грубіше'], ['чому матча гірка', 'переекстракція']])('%s', (q, a) => expect(ask(q)).toContain(a));
});

describe('що бачить ШІ', () => {
  const facts = (...q) => moneyFacts(q.map((text) => ({ role: 'user', text })), ctx);
  it('про каву питають без жодних цифр баристи', () => {
    for (const q of ['Як зробити матчу?', 'чому піна осідає', 'Придумай зимовий напій для меню', 'скільки грамів на порцію', 'гість хоче повернути каву']) expect(facts(q), q).toBe('');
  });
  it('про гроші отримує точний розрахунок', () => {
    expect(facts('що буде з каси 42 000').replace(/[\u00a0\u202f]/g, ' ')).toMatch(/Точний розрахунок.*1 750 ₴/);
    expect(facts('Скільки я заробляю?', 'а якщо візьму ще дві?')).toContain('Умови');
  });
  it('ніколи не отримує особистих даних', () => {
    for (const secret of ['Секретне', 'x@y.z', '+380', 'Заклад']) expect(facts('моя зарплата')).not.toContain(secret);
  });
});

describe('запитання іншими мовами', () => {
  it.each(LANGS.map((l) => l.id))('%s: готові запитання отримують правильну відповідь', async (id) => {
    setLang(await loadLang(id));
    const [matcha, sour, winter, earned, goal] = SUGGESTIONS.map((q) => t(q));
    const facts = (text) => moneyFacts([{ role: 'user', text }], ctx);
    try {
      expect(localAnswer(matcha, ctx)).toContain('70–80 °C');
      expect(localAnswer(sour, ctx)).toContain('92–94 °C');
      expect(localAnswer(earned, ctx)).toBe(localAnswer(id === 'uk' ? 'зарплата' : 'зарплата скільки', ctx));
      expect(localAnswer(goal, ctx)).toMatch(/30.?000/);
      for (const q of [matcha, sour, winter]) expect(facts(q), q).toBe('');
      for (const q of [earned, goal]) expect(facts(q), q).not.toBe('');
    } finally { setLang('uk'); }
  });
});
