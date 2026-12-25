import { askModel, checkLimit, CHECKS, HttpError, readBody, verifyUser } from '../server/assistant.js';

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

// Перевірка, чи ШІ підключено: лише сталі запитання (?check=0…3), відповідь кешується на добу.
export async function GET(request) {
  const { search } = new URL(request.url);
  const check = search ? CHECKS[/^\?check=(\d)$/.exec(search)?.[1]] : CHECKS[0];
  if (!check) return json({ error: 'empty' }, 400);
  try {
    const { text, model } = await askModel({ messages: [{ role: 'user', text: check.question }], facts: check.facts || '' });
    return json({ ok: true, model, question: check.question, text }, 200, 'public, s-maxage=86400');
  } catch (err) {
    return fail(err);
  }
}
