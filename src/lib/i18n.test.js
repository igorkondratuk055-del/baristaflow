import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { dayLabel, monthLabel, shiftsWord } from './dates.js';
import { CS } from './cs.js';
import { DE } from './de.js';
import { EN } from './en.js';
import { ES } from './es.js';
import { IT } from './it.js';
import { PL } from './pl.js';
import { LANGS, loadLang, setLang, t } from './i18n.js';
import { price } from './payroll.js';

const files = ['src', 'src/lib', 'src/pages', 'src/components']
  .flatMap((d) => readdirSync(d).filter((f) => /\.jsx?$/.test(f) && !/test|^[a-z]{2}\.js$|i18n/.test(f)).map((f) => `${d}/${f}`));
const CALL = /\b(?:t|tr|L)\(\s*(?:'((?:[^'\\]|\\.)*)'|"([^"]*)"|`([^`$]*)`)/g;
const holes = (s) => [...new Set(s.match(/\{\d\}/g) || [])].sort().join();

afterEach(() => setLang('uk'));
describe('переклад', () => {
  it('кожен текст має англійський варіант', () => {
    const missing = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(CALL)].map((m) => m[1] ?? m[2] ?? m[3]))
      .filter((k) => /[а-яіїєґ]/i.test(k) && !EN[k]);
    expect(missing).toEqual([]);
  });
  it.each(Object.entries({ EN, PL, DE, CS, ES, IT }))('%s: усі ключі є, підстановки збігаються, кирилиці немає', (_, dict) => {
    expect(Object.keys(dict)).toEqual(Object.keys(EN));
    for (const [uk, en] of Object.entries(dict)) {
      expect(holes(en), uk).toBe(holes(uk));
      expect(en, uk).not.toMatch(/[а-яіїєґ]/i);
    }
  });
  it('дати, числа й множина міняються разом із мовою', async () => {
    await loadLang('en');
    setLang('en');
    expect([t('Меню'), dayLabel('2026-12-25'), monthLabel('2026-12'), shiftsWord(1), shiftsWord(5), price(1330.5)]).toEqual(['Menu', '25 December', 'December 2026', '1 shift', '5 shifts', '1,330.50 ₴']);
    const seen = {};
    for (const { id } of LANGS) { setLang(await loadLang(id)); seen[id] = [dayLabel('2026-07-05'), shiftsWord(1), shiftsWord(3), shiftsWord(22), price(1330.5)].map((x) => x.replace(/\s/g, ' ')); }
    expect(seen.pl).toEqual(['5 lipca', '1 zmiana', '3 zmiany', '22 zmiany', '1 330,50 ₴']);
    expect(seen.de).toEqual(['5. Juli', '1 Schicht', '3 Schichten', '22 Schichten', '1.330,50 ₴']);
    expect(seen.cs).toEqual(['5. července', '1 směna', '3 směny', '22 směn', '1 330,50 ₴']);
    expect(seen.es).toEqual(['5 de julio', '1 turno', '3 turnos', '22 turnos', '1.330,50 ₴']);
    expect(seen.it).toEqual(['5 luglio', '1 turno', '3 turni', '22 turni', '1.330,50 ₴']);
    setLang('xx');
    expect(t('Меню')).toBe('Меню');
  });
});
