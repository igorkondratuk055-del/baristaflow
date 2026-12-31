import { getLang, getLocale, setSign } from './i18n.js';

// ex: у скільки разів типові суми відрізняються від гривневих. Лише для прикладів і підказок, це не курс.
// notes: купюри й монети для підрахунку каси.
const CENTS = [0.5, 0.2, 0.1, 0.05, 0.02, 0.01];
export const CURRENCIES = [
  { id: 'UAH', sign: '₴', ex: 1, notes: [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5] },
  { id: 'PLN', sign: 'zł', ex: 0.2, notes: [500, 200, 100, 50, 20, 10, 5, 2, 1, ...CENTS] },
  { id: 'EUR', sign: '€', ex: 0.05, notes: [500, 200, 100, 50, 20, 10, 5, 2, 1, ...CENTS] },
  { id: 'CZK', sign: 'Kč', ex: 1, notes: [5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] },
  { id: 'USD', sign: '$', before: true, ex: 0.05, notes: [100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05, 0.01] },
  { id: 'GBP', sign: '£', before: true, ex: 0.05, notes: [50, 20, 10, 5, 2, 1, ...CENTS] },
  { id: 'CHF', sign: 'CHF', ex: 0.05, notes: [1000, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05] },
  { id: 'RON', sign: 'lei', ex: 0.2, notes: [500, 200, 100, 50, 20, 10, 5, 1, 0.5, 0.1, 0.05, 0.01] },
  { id: 'HUF', sign: 'Ft', ex: 10, notes: [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5] },
  { id: 'MDL', sign: 'lei', ex: 0.5, notes: [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05] },
  { id: 'GEL', sign: '₾', ex: 0.1, notes: [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05] },
  { id: 'TRY', sign: '₺', ex: 1, notes: [200, 100, 50, 20, 10, 5, 1, 0.5, 0.25, 0.1, 0.05] },
  { id: 'CAD', sign: '$', before: true, ex: 0.05, notes: [100, 50, 20, 10, 5, 2, 1, 0.25, 0.1, 0.05] },
];
const BY_LANG = { uk: 'UAH', en: 'USD', pl: 'PLN', de: 'EUR', cs: 'CZK', es: 'EUR', it: 'EUR' };
export const langCurrency = () => BY_LANG[getLang()];

// Валюта вибраної кав'ярні. Екран ставить її до показу, як і мову. Старі записи без валюти це гривня.
let current = CURRENCIES[0];
export const currencyOf = (id) => CURRENCIES.find((c) => c.id === id) || CURRENCIES[0];
export const getCurrency = () => current;
export const setCurrency = (id) => { current = currencyOf(id); setSign(current.sign); };

export function currencyName(id) {
  const name = new Intl.DisplayNames([getLocale()], { type: 'currency' }).of(id);
  return `${currencyOf(id).sign}, ${name}`;
}

// Кругла сума того самого порядку для прикладів: 30 000 ₴, 6 000 zł, 1 500 €.
export const example = (hryvnias, cur = current) => Math.round(hryvnias * cur.ex * 100) / 100;
