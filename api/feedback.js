import { HttpError, verifyUser } from '../server/assistant.js';
import { loadFeedback, toTelegram } from '../server/feedback.js';

export const maxDuration = 20;

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// Надсилає вже збережену пропозицію в Telegram, якщо бота підключено.
export async function POST(request) {
  try {
    const auth = request.headers.get('authorization');
    const uid = await verifyUser(auth);
    const raw = await request.text();
    let id;
    try { id = raw.length < 500 && JSON.parse(raw).id; } catch { /* нижче буде 400 */ }
    return json({ telegram: await toTelegram(id, await loadFeedback(uid, id, auth)) });
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.code }, err.status);
    console.error(err.name);
    return json({ error: 'server' }, 500);
  }
}
