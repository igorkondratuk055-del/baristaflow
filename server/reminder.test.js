import { expect, it } from 'vitest';
import { reminderIcs } from './reminder.js';

const now = new Date('2026-12-31T10:00:00Z');
const make = (o) => reminderIcs(new URLSearchParams({ d: '2026-12-25', t: '21:30', on: '2', off: '2', n: '1', l: 'uk', ...o }), now);

it('2/2: дві події, що повторюються кожні 4 дні, найближчі від сьогодні', () => {
  const ics = make();
  expect(ics.match(/DTSTART:\S+/g)).toEqual(['DTSTART:20270102T213000', 'DTSTART:20270103T213000']);
  expect(ics.match(/RRULE:\S+/g)).toEqual(Array(2).fill('RRULE:FREQ=DAILY;INTERVAL=4'));
  expect(ics).toContain('TRIGGER:PT0S');
  expect(Math.max(...ics.split('\r\n').map((x) => Buffer.byteLength(x)))).toBeLessThanOrEqual(75);
});
it('сьогоднішня зміна й майбутній початок лишаються на місці', () => {
  expect(make({ d: '2026-12-31', on: '1' })).toContain('DTSTART:20261231T213000');
  expect(make({ d: '2027-02-01', on: '1' })).toContain('DTSTART:20270201T213000');
});
it('чуже в адресі не проходить', () => {
  for (const bad of [{ t: '25:00' }, { d: 'x' }, { on: '2\nEVIL' }, { off: '0' }, { n: '9' }]) expect(make(bad), JSON.stringify(bad)).toBe(null);
  expect(make({ l: 'SUMMARY:x' })).toContain('Вписати касу');
});
