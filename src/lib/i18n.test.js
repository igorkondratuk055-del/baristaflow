import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { dayLabel, monthLabel, shiftsWord } from './dates.js';
import { EN } from './en.js';
import { setLang, t } from './i18n.js';
import { uah } from './payroll.js';

const files = ['src', 'src/lib', 'src/pages', 'src/components']
  .flatMap((d) => readdirSync(d).filter((f) => /\.jsx?$/.test(f) && !/test|^en\.js|i18n/.test(f)).map((f) => `${d}/${f}`));
const CALL = /\b(?:t|tr|L)\(\s*(?:'((?:[^'\\]|\\.)*)'|"([^"]*)"|`([^`$]*)`)/g;
const holes = (s) => [...new Set(s.match(/\{\d\}/g) || [])].sort().join();

afterEach(() => setLang('uk'));
describe('переклад', () => {
  it('кожен текст має англійський варіант', () => {
    const missing = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(CALL)].map((m) => m[1] ?? m[2] ?? m[3]))
      .filter((k) => /[а-яіїєґ]/i.test(k) && !EN[k]);
    expect(missing).toEqual([]);
  });
  it('підстановки збігаються й кирилиці в перекладі немає', () => {
    for (const [uk, en] of Object.entries(EN)) {
      expect(holes(en), uk).toBe(holes(uk));
      expect(en, uk).not.toMatch(/[а-яіїєґ]/i);
    }
  });
  it('дати, числа й множина міняються разом із мовою', () => {
    setLang('en');
    expect([t('Меню'), dayLabel('2026-12-25'), monthLabel('2026-12'), shiftsWord(1), shiftsWord(5), uah(1330.5)]).toEqual(['Menu', '25 December', 'December 2026', '1 shift', '5 shifts', '1,330.50 ₴']);
    setLang('xx');
    expect(t('Меню')).toBe('Меню');
  });
});
