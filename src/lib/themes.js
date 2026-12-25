// 'season' бере кольори з поточної пори року. Решта тем сталі.
export const THEMES = [
  { id: 'season', label: 'За порою року' },
  { id: 'dark', label: 'Еспресо' },
  { id: 'black', label: 'Чорна' },
  { id: 'light', label: 'Крем-лате' },
  { id: 'matcha', label: 'Матча' },
  { id: 'berry', label: 'Ягідний раф' },
  { id: 'hazelnut', label: 'Золотий горіх' },
  { id: 'snow', label: 'Сніжна казка' },
];

export const SEASONS = [
  { id: 'auto', label: 'Авто' },
  { id: 'winter', label: 'Зима' },
  { id: 'spring', label: 'Весна' },
  { id: 'summer', label: 'Літо' },
  { id: 'autumn', label: 'Осінь' },
  { id: 'off', label: 'Без неї' },
];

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
