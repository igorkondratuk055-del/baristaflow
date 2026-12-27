import { APP_ID, firebaseConfig } from '../src/config.js';
import { HttpError } from './assistant.js';

const KINDS = { idea: '💡 Ідея', problem: '⚠️ Проблема' };
const FRESH = 10 * 60_000;
const sent = new Set();

// Читаємо повідомлення токеном самої людини, тож діють правила бази:
// у Telegram потрапляє лише те, що база справді прийняла від цього акаунта.
export async function loadFeedback(uid, id, auth, { fetcher = fetch, now = Date.now() } = {}) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9]+_\d+_\d$/.test(id) || !id.startsWith(`${uid}_`)) throw new HttpError(400, 'empty');
  const res = await fetcher(
    `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/artifacts/${APP_ID}/public/data/feedback/${id}`,
    { headers: { authorization: auth }, signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) throw new HttpError(404, 'not_found');
  const { fields = {}, createTime } = await res.json();
  if (now - Date.parse(createTime) > FRESH) throw new HttpError(409, 'old');
  return { kind: fields.kind?.stringValue, text: fields.text?.stringValue || '' };
}

export async function toTelegram(id, { kind, text }, { token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID, fetcher = fetch } = {}) {
  if (!token || !chat) return 'not_connected';
  if (sent.has(id)) return 'sent';
  if (sent.size > 5000) sent.clear();
  sent.add(id);
  // Імені й контактів у Telegram не передаємо, вони є в адмін-панелі.
  const message = `BaristaFlow. ${KINDS[kind] || KINDS.idea}\n\n${text}\n\nХто написав, видно в адмін-панелі.`;
  try {
    const res = await fetcher(`https://api.telegram.org/bot${token.trim()}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat.trim(), text: message, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return 'sent';
    console.error('Telegram', res.status);
  } catch (err) {
    console.error('Telegram', err.name); // адреса запиту містить токен, тож саму помилку не пишемо
  }
  sent.delete(id);
  throw new HttpError(502, 'telegram');
}
