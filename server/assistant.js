import { createRemoteJWKSet, jwtVerify } from 'jose';
import { APP_ID, firebaseConfig } from '../src/config.js';
import { PERSONA } from './prompt.js';

// Спершу найкраща, другою найшвидша. У кожної свій безкоштовний денний ліміт.
const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
const HEDGE = 3500;
const TIMEOUT = 35_000;
const LIMITS = { minute: 8, day: 80 };
const project = firebaseConfig.projectId;
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

// Повертає uid лише для справжнього входу в BaristaFlow з підтвердженою поштою:
// інакше спамер створив би сотню акаунтів на вигадані адреси.
export async function verifyUser(header, keys = googleKeys) {
  const token = /^Bearer (\S+)$/.exec(header || '')?.[1];
  if (!token) throw new HttpError(401, 'login');
  let payload;
  try {
    ({ payload } = await jwtVerify(token, keys, { issuer: `https://securetoken.google.com/${project}`, audience: project, algorithms: ['RS256'] }));
    if (!payload.sub) throw new Error('sub');
  } catch {
    throw new HttpError(401, 'login');
  }
  if (payload.email_verified !== true) throw new HttpError(403, 'email');
  return payload.sub;
}

// Умови Google: безкоштовний Gemini не можна давати людям у ЄЕЗ, Швейцарії та Британії,
// а в останньому рядку країни, де Gemini API не працює взагалі. https://ai.google.dev/gemini-api/terms
const NO_AI = new Set(`AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO
AX GF GP MF MQ RE YT CH GB GG GI IM JE
RU BY CN HK MO IR KP CU MM AF`.split(/\s+/));
// Країну визначає Vercel за IP-адресою, підмінити цей заголовок із браузера не можна.
export function checkRegion(country) {
  if (!/^[A-Z]{2}$/.test(country || '') || NO_AI.has(country)) throw new HttpError(403, 'region');
}

// ШІ лише для незаблокованих, хто підтвердив 18 років. Профіль читаємо токеном самої людини,
// тож діють правила бази: чужого вона не віддасть, а заблокованому відмовить.
export async function checkAllowed(uid, header, fetcher = fetch) {
  const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/artifacts/${APP_ID}/users/${encodeURIComponent(uid)}/profile/settings?mask.fieldPaths=age&mask.fieldPaths=aiAdult`;
  const res = await fetcher(url, { headers: { authorization: header }, signal: AbortSignal.timeout(5000) });
  if (res.status === 403) throw new HttpError(403, 'blocked');
  if (!res.ok && res.status !== 404) throw new HttpError(503, 'server');
  const { aiAdult, age } = (res.ok && (await res.json()).fields) || {};
  const years = Number(age?.stringValue ?? age?.integerValue ?? age?.doubleValue ?? 0);
  if (aiAdult?.booleanValue !== true || (years > 0 && years < 18)) throw new HttpError(403, 'age');
}

// Лічильник живе в пам'яті одного екземпляра функції. Це захист від випадкового спаму,
// а остаточну межу ставить безкоштовний ліміт самого ключа.
const usage = new Map();
export function checkLimit(uid, now = Date.now()) {
  const recent = (usage.get(uid) || []).filter((t) => now - t < 86_400_000);
  if (recent.length >= LIMITS.day || recent.filter((t) => now - t < 60_000).length >= LIMITS.minute) throw new HttpError(429, 'limit');
  recent.push(now);
  if (usage.size > 5000) usage.clear();
  usage.set(uid, recent);
}

export function readBody(body) {
  const list = Array.isArray(body?.messages) ? body.messages.slice(-10) : [];
  const messages = list
    .filter((m) => (m?.role === 'user' || m?.role === 'model') && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, m.role === 'user' ? 600 : 3000) }));
  while (messages[0]?.role === 'model') messages.shift();
  if (messages.at(-1)?.role !== 'user') throw new HttpError(400, 'empty');
  return { messages };
}

export async function askModel({ messages }, { key = process.env.GEMINI_API_KEY, fetcher = fetch } = {}) {
  if (!key) throw new HttpError(503, 'not_connected');
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: PERSONA }] },
    contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    generationConfig: { maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'low' } },
  });
  const body = { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key.trim() }, body: payload };
  const stop = new AbortController();
  const ask = async (model) => {
    const started = Date.now();
    try {
      const res = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { ...body, signal: AbortSignal.any([stop.signal, AbortSignal.timeout(TIMEOUT)]) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const reason = data.error?.message || '';
        console.error('Gemini', model, res.status, data.error?.status, Date.now() - started);
        if (res.status === 401 || res.status === 403 || /api key/i.test(reason)) throw new HttpError(503, 'bad_key');
        throw new HttpError(503, res.status === 429 ? 'ai_limit' : 'ai_down');
      }
      const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
      if (!text) throw new HttpError(503, 'ai_down');
      return { text, model };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      if (!stop.signal.aborted) console.error('Gemini', model, err.name, Date.now() - started);
      throw new HttpError(503, 'ai_down');
    }
  };
  // Модель мовчить кілька секунд, то паралельно питаємо наступну й беремо першу відповідь.
  return new Promise((resolve, reject) => {
    let next = 0;
    let running = 0;
    let timer;
    const finish = (done, value) => { clearTimeout(timer); stop.abort(); done(value); };
    const start = () => {
      clearTimeout(timer);
      if (next >= MODELS.length) return;
      running += 1;
      const model = MODELS[next++];
      timer = setTimeout(start, HEDGE);
      ask(model).then((answer) => finish(resolve, answer), (err) => {
        running -= 1;
        if (err.code === 'bad_key' || (next >= MODELS.length && !running)) finish(reject, err);
        else start();
      });
    };
    start();
  });
}
