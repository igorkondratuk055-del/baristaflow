import { askModel, CHECK_QUESTION, checkLimit, HttpError, readBody, verifyUser } from '../server/assistant.js';

export const maxDuration = 60;

const json = (body, status = 200, cache = 'no-store') => Response.json(body, { status, headers: { 'cache-control': cache } });
const fail = (err) => {
  if (err instanceof HttpError) return json({ error: err.code }, err.status);
  console.error(err);
  return json({ error: 'server' }, 500);
};

export async function POST(request) {
  try {
    const uid = await verifyUser(request.headers.get('authorization'));
    const raw = await request.text();
    if (raw.length > 60_000) throw new HttpError(413, 'too_long');
    let body;
    try { body = JSON.parse(raw); } catch { throw new HttpError(400, 'empty'); }
    const input = readBody(body);
    checkLimit(uid);
    return json({ text: (await askModel(input)).text });
  } catch (err) {
    return fail(err);
  }
}

// Перевірка, чи ШІ підключено: одне стале запитання, відповідь кешується на добу.
export async function GET(request) {
  if (new URL(request.url).search) return json({ error: 'empty' }, 400);
  try {
    const { text, model } = await askModel({ messages: [{ role: 'user', text: CHECK_QUESTION }], facts: '' });
    return json({ ok: true, model, question: CHECK_QUESTION, text }, 200, 'public, s-maxage=86400');
  } catch (err) {
    return fail(err);
  }
}
