import { describe, expect, it } from 'vitest';
import { buildContext, localAnswer, privateAnswer, SUGGESTIONS } from './assistant.js';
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

describe('що йде до ШІ', () => {
  it('питання про каву йдуть до ШІ', () => {
    for (const q of ['Як зробити матчу?', 'чому піна осідає', 'Придумай зимовий напій для меню', 'скільки грамів на порцію', 'гість хоче повернути каву', 'як зміна помелу впливає на смак']) expect(privateAnswer(q, ctx), q).toBe(null);
  });
  it('на питання про свої гроші й графік відповідає сам застосунок', () => {
    for (const q of ['Скільки я заробив цього місяця?', 'що буде з каси 42 000', 'Коли мої вихідні?', 'Скільки мені винні?']) expect(privateAnswer(q, ctx), q).toBe(localAnswer(q, ctx));
  });
});

describe('запитання іншими мовами', () => {
  it.each(LANGS.map((l) => l.id))('%s: готові запитання отримують правильну відповідь', async (id) => {
    setLang(await loadLang(id));
    const [matcha, sour, winter, earned, goal] = SUGGESTIONS.map((q) => t(q));
    try {
      expect(localAnswer(matcha, ctx)).toContain('70–80 °C');
      expect(localAnswer(sour, ctx)).toContain('92–94 °C');
      expect(localAnswer(earned, ctx)).toBe(localAnswer(id === 'uk' ? 'зарплата' : 'зарплата скільки', ctx));
      expect(localAnswer(goal, ctx)).toMatch(/30.?000/);
      for (const q of [matcha, sour, winter]) expect(privateAnswer(q, ctx), q).toBe(null);
      for (const q of [earned, goal]) expect(privateAnswer(q, ctx), q).not.toBe(null);
    } finally { setLang('uk'); }
  });
});
