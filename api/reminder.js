import { reminderIcs } from '../server/reminder.js';

export function GET(request) {
  const ics = reminderIcs(new URL(request.url).searchParams);
  if (!ics) return new Response('bad request', { status: 400 });
  return new Response(ics, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="baristaflow.ics"', 'cache-control': 'no-store' } });
}
