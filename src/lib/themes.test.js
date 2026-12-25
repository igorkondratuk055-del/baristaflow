import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveLook, seasonOf, THEMES } from './themes.js';

const css = readFileSync('src/index.css', 'utf8');
const palettes = [...css.matchAll(/\[data-theme='(\w+)'\][^{]*\{([^}]+)\}/g)].map(([, id, body]) => [
  id, Object.fromEntries([...body.matchAll(/--c-([\w-]+):\s*(#\w{6})/g)].map((m) => [m[1], m[2]])),
]);
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('теми', () => {
  it('кожна тема має свої кольори', () => {
    const ids = palettes.map(([id]) => id);
    for (const id of [...THEMES.map((t) => t.id).filter((t) => t !== 'season'), 'winter', 'spring', 'summer', 'autumn']) expect(ids).toContain(id);
  });
  it.each(palettes)('%s: текст читається', (id, c) => {
    for (const bg of ['page', 'surface', 'sunken'])
      for (const fg of ['ink', 'dim', 'accent-ink', 'good', 'tips', 'info', 'bad', 'warn']) expect(contrast(c[fg], c[bg]), `${fg} на ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c['on-accent'], c.accent), 'кнопка').toBeGreaterThanOrEqual(4.5);
  });
  it('пора року визначається за датою', () => {
    expect(['2026-12-25', '2026-02-28', '2026-03-01', '2026-06-01', '2026-09-01', '2026-11-30'].map(seasonOf)).toEqual(['winter', 'winter', 'spring', 'summer', 'autumn', 'autumn']);
  });
  it('вибір людини важливіший за дату, старі значення працюють', () => {
    expect(resolveLook('season', 'auto', '2026-12-25')).toMatchObject({ palette: 'winter', season: 'winter' });
    expect(resolveLook('season', 'summer', '2026-12-25')).toMatchObject({ palette: 'summer', season: 'summer' });
    expect(resolveLook('matcha', undefined, '2026-12-25')).toMatchObject({ palette: 'matcha', season: 'winter' });
    expect(resolveLook('season', 'off', '2026-12-25')).toMatchObject({ palette: 'winter', season: null });
    expect(resolveLook('щось', 'auto', '2026-12-25').palette).toBe('dark');
  });
});
