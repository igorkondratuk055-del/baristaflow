import { askModel, checkAllowed, checkLimit, checkRegion, HttpError, readBody, verifyUser } from '../server/assistant.js';

export const maxDuration = 60;

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (err) => {
  if (err instanceof HttpError) return json({ error: err.code }, err.status);
  console.error(err);
  return json({ error: 'server' }, 500);
};

export async function POST(request) {
  try {
    const uid = await verifyUser(request.headers.get('authorization'));
    checkRegion(request.headers.get('x-vercel-ip-country'));
    const raw = await request.text();
    if (raw.length > 60_000) throw new HttpError(413, 'too_long');
    let body;
    try { body = JSON.parse(raw); } catch { throw new HttpError(400, 'empty'); }
    const input = readBody(body);
    checkLimit(uid);
    await checkAllowed(uid, request.headers.get('authorization'));
    return json({ text: (await askModel(input)).text });
  } catch (err) {
    return fail(err);
  }
}

// Чи є на сервері ключ. Сам ШІ тут не питаємо: без входу ніхто не має витрачати його ліміт.
export function GET() {
  return process.env.GEMINI_API_KEY ? json({ ok: true }) : json({ error: 'not_connected' }, 503);
}
