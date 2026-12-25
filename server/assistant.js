import { createRemoteJWKSet, jwtVerify } from 'jose';
import { firebaseConfig } from '../src/config.js';
import { PERSONA } from './prompt.js';

// Від кращої до найдоступнішої: у кожної моделі свій безкоштовний денний ліміт.
const MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const LIMITS = { minute: 8, day: 80 };
export const CHECK_QUESTION = 'Як приготувати матча лате на 300 мл?';

const project = firebaseConfig.projectId;
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

// Повертає uid лише для справжнього входу в BaristaFlow.
export async function verifyUser(header, keys = googleKeys) {
  const token = /^Bearer (\S+)$/.exec(header || '')?.[1];
  if (!token) throw new HttpError(401, 'login');
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: `https://securetoken.google.com/${project}`, audience: project, algorithms: ['RS256'] });
    if (!payload.sub) throw new Error('sub');
    return payload.sub;
  } catch {
    throw new HttpError(401, 'login');
  }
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
  const facts = typeof body.facts === 'string' ? body.facts.slice(0, 5000) : '';
  return { messages, facts };
}

export async function askModel({ messages, facts }, { key = process.env.GEMINI_API_KEY, fetcher = fetch } = {}) {
  if (!key) throw new HttpError(503, 'not_connected');
  const system = facts ? `${PERSONA}\n\nДані застосунку:\n${facts}` : PERSONA;
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    generationConfig: { maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'low' } },
  });
  const deadline = Date.now() + 40_000;
  let last = 'ai_down';
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 2000) break;
    try {
      const res = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key.trim() },
        body: payload,
        signal: AbortSignal.timeout(Math.min(left, 20_000)),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const reason = data.error?.message || '';
        console.error('Gemini', model, res.status, data.error?.status);
        if (res.status === 401 || res.status === 403 || /api key/i.test(reason)) throw new HttpError(503, 'bad_key');
        last = res.status === 429 ? 'ai_limit' : 'ai_down';
        continue;
      }
      const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
      if (text) return { text, model };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      console.error('Gemini', model, err.name);
    }
  }
  throw new HttpError(503, last);
}
