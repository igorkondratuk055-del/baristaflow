// Ключ перекладу це сам український текст. Немає перекладу, то показуємо українською.
// Словник вантажиться лише для вибраної мови, тож застосунок не важчає.
export const LANGS = [
  { id: 'uk', label: 'Українська', short: 'УК', locale: 'uk-UA' },
  { id: 'en', label: 'English', short: 'EN', locale: 'en-US', load: () => import('./en.js').then((m) => m.EN) },
  { id: 'pl', label: 'Polski', short: 'PL', locale: 'pl-PL', load: () => import('./pl.js').then((m) => m.PL) },
  { id: 'de', label: 'Deutsch', short: 'DE', locale: 'de-DE', load: () => import('./de.js').then((m) => m.DE) },
  { id: 'cs', label: 'Čeština', short: 'CS', locale: 'cs-CZ', load: () => import('./cs.js').then((m) => m.CS) },
  { id: 'es', label: 'Español', short: 'ES', locale: 'es-ES', load: () => import('./es.js').then((m) => m.ES) },
  { id: 'it', label: 'Italiano', short: 'IT', locale: 'it-IT', load: () => import('./it.js').then((m) => m.IT) },
];
const dicts = { uk: {} };
let lang = 'uk';
export const getLang = () => lang;
export const getLocale = () => LANGS.find((l) => l.id === lang).locale;
export const setLang = (next) => { lang = dicts[next] ? next : 'uk'; };
export async function loadLang(next) {
  const found = LANGS.find((l) => l.id === next) || LANGS[0];
  dicts[found.id] ||= await found.load();
  return found.id;
}
// Знак ₴ у текстах стоїть на місці валюти вибраної кав'ярні.
let sign = '₴';
export const setSign = (next) => { sign = next; };
export const t = (text, ...args) => (dicts[lang][text] || text).replaceAll('₴', sign).replace(/\{(\d)\}/g, (_, i) => args[i] ?? '');
// Позначка для текстів у константах, які перекладе t() під час показу.
export const L = (text) => text;
