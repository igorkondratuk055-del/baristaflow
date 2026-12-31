// Нагадування «вписати касу» як файл календаря: телефон сам сповіщає після кожної зміни,
// навіть коли застосунок закрито. Особистого в адресі немає, лише дати, цикл і час.
const TITLE = {
  uk: 'Вписати касу в BaristaFlow',
  en: 'Enter the takings in BaristaFlow',
  pl: 'Wpisz utarg w BaristaFlow',
  de: 'Umsatz in BaristaFlow eintragen',
  cs: 'Zapsat tržbu do BaristaFlow',
  es: 'Anotar la caja en BaristaFlow',
  it: "Inserire l'incasso in BaristaFlow",
};
const DAY = 86400000;
const stamp = (ms) => new Date(ms).toISOString().slice(0, 10).replaceAll('-', '');

// Повертає null, якщо параметри зіпсовані.
export function reminderIcs(params, now = new Date()) {
  const [d, h, on, off, n, l] = ['d', 't', 'on', 'off', 'n', 'l'].map((k) => params.get(k) || '');
  const first = /^20\d\d-\d\d-\d\d$/.test(d) ? Date.parse(`${d}T00:00:00Z`) : NaN;
  if (Number.isNaN(first) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(h) || !/^[1-9]$/.test(on) || !/^[1-9]$/.test(off) || !/^[1-6]$/.test(n)) return null;
  const cycle = Number(on) + Number(off);
  const title = TITLE[l] || TITLE.uk;
  const at = now.toISOString().replace(/[-:]|\.\d+/g, '');
  // d це перший день циклу. Одна подія на кожен робочий день циклу, час місцевий, без часового поясу.
  const events = Array.from({ length: Number(on) }, (_, i) => {
    let day = first + i * DAY;
    const today = Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
    if (day < today) day += Math.ceil((today - day) / (cycle * DAY)) * cycle * DAY;
    return ['BEGIN:VEVENT', `UID:cash-${n}-${i}@baristaflow`, `DTSTAMP:${at}`, `DTSTART:${stamp(day)}T${h.replace(':', '')}00`, 'DURATION:PT15M',
      `RRULE:FREQ=DAILY;INTERVAL=${cycle}`, `SUMMARY:${title}`, 'URL:https://baristaflow-flame.vercel.app/',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BaristaFlow//UK', ...events.flat(), 'END:VCALENDAR', ''].join('\r\n');
}
