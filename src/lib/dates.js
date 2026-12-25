import { getLang } from './i18n.js';

const NAMES = {
  uk: {
    months: ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'],
    monthsOf: ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'],
    week: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
    days: ['понеділок', 'вівторок', 'середа', 'четвер', "п'ятниця", 'субота', 'неділя'],
  },
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsOf: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    week: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  },
};
const names = () => NAMES[getLang()];
export const weekdays = () => names().week;
export const monthShort = (month) => names().months[Number(month.slice(5)) - 1].slice(0, 3);

const pad = (n) => String(n).padStart(2, '0');

export function toKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(key, n) {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}
export function diffDays(fromKey, toKeyStr) {
  const utc = (k) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(toKeyStr) - utc(fromKey)) / 86400000);
}
export const monthOf = (key) => key.slice(0, 7);
export function shiftMonth(month, n) {
  const [y, m] = month.split('-').map(Number);
  return toKey(new Date(y, m - 1 + n, 1)).slice(0, 7);
}
export function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  return [`${month}-01`, `${month}-${pad(new Date(y, m, 0).getDate())}`];
}
export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return `${names().months[m - 1]} ${y}`;
}
export function dayLabel(key) {
  const d = parseKey(key);
  return `${d.getDate()} ${names().monthsOf[d.getMonth()]}`;
}
export function weekdayFull(key) {
  return names().days[(parseKey(key).getDay() + 6) % 7];
}
// Дні для сітки календаря, тиждень з понеділка.
export function calendarKeys(month) {
  const [first, last] = monthRange(month);
  const lead = (parseKey(first).getDay() + 6) % 7;
  const count = Math.ceil((lead + Number(last.slice(8))) / 7) * 7;
  return Array.from({ length: count }, (_, i) => addDays(first, i - lead));
}
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}
export const shiftsWord = (n) => (getLang() === 'en' ? `${n} ${n === 1 ? 'shift' : 'shifts'}` : `${n} ${plural(n, 'зміна', 'зміни', 'змін')}`);
