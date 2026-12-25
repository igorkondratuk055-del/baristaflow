import { L } from './i18n.js';

// 'season' бере кольори з поточної пори року. Решта тем сталі.
export const THEMES = [
  { id: 'season', label: L('За порою року') },
  { id: 'dark', label: L('Еспресо') },
  { id: 'black', label: L('Чорна') },
  { id: 'light', label: L('Крем-лате') },
  { id: 'matcha', label: L('Матча') },
  { id: 'berry', label: L('Ягідний раф') },
  { id: 'hazelnut', label: L('Золотий горіх') },
  { id: 'snow', label: L('Сніжна казка') },
];

export const SEASONS = [
  { id: 'auto', label: L('Авто') },
  { id: 'winter', label: L('Зима') },
  { id: 'spring', label: L('Весна') },
  { id: 'summer', label: L('Літо') },
  { id: 'autumn', label: L('Осінь') },
  { id: 'off', label: L('Без неї') },
];

export const GREETINGS = {
  winter: L('Гарної зимової зміни! ❄️'),
  spring: L('Весняного настрою на зміні! 🌸'),
  summer: L('Сонячного та легкого дня! ☀️'),
  autumn: L('Теплого еспресо та кориці! 🍁'),
};

export function seasonOf(dateKey) {
  const month = Number(dateKey.slice(5, 7));
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  return month <= 8 ? 'summer' : 'autumn';
}

// palette: що стоїть у data-theme; season: яку сцену малювати, null вимикає її.
export function resolveLook(theme, season, today) {
  const known = THEMES.some((t) => t.id === theme) ? theme : 'dark';
  const picked = SEASONS.some((s) => s.id === season) ? season : 'auto';
  const current = picked === 'auto' || picked === 'off' ? seasonOf(today) : picked;
  return { theme: known, choice: picked, palette: known === 'season' ? current : known, season: picked === 'off' ? null : current };
}
