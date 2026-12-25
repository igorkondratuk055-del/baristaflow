import { useEffect, useMemo, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { app, appCheckReady } from '../firebase.js';
import { AI_MODEL, RECAPTCHA_SITE_KEY } from '../config.js';
import { buildContext, localAnswer, SUGGESTIONS, systemPrompt } from '../lib/assistant.js';

const AI_ON = Boolean(RECAPTCHA_SITE_KEY);

// Запит іде через Firebase AI Logic: ключ Gemini лишається на сервері Google.
async function askGemini(history, ctx) {
  await appCheckReady;
  const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai');
  const model = getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), {
    model: AI_MODEL,
    systemInstruction: systemPrompt(ctx),
    generationConfig: { maxOutputTokens: 1500 },
  });
  const contents = history.map((m) => ({ role: m.role, parts: [{ type: 'text', text: m.text }] }));
  const result = await Promise.race([
    model.generateContent({ contents }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 25000)),
  ]);
  const text = result.response.text().trim();
  if (!text) throw new Error('empty');
  return text;
}

// Лише **жирний**. HTML від моделі ніколи не виконується.
const Rich = ({ text }) => text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

export default function Assistant({ data, today, messages, setMessages }) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const ctx = useMemo(() => buildContext({ ...data, today }), [data, today]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages, busy]);

  const send = async (raw) => {
    const text = raw.trim().slice(0, 600);
    if (!text || busy) return;
    setInput('');
    const history = [...messages, { role: 'user', text }];
    setMessages(history);
    let reply;
    if (AI_ON && navigator.onLine) {
      setBusy(true);
      try {
        reply = await askGemini(history.slice(-9), ctx);
      } catch (err) {
        console.warn('Gemini недоступний, відповідаю локально:', err.message);
      }
      setBusy(false);
    }
    setMessages([...history, { role: 'model', text: reply || localAnswer(text, ctx) }]);
  };

  return (
    <section className="card flex h-[calc(100dvh-10.5rem)] min-h-96 flex-col overflow-hidden md:h-[calc(100dvh-2.5rem)]" aria-label="Помічник баристи">
      <div className="border-b border-line px-5 py-4">
        <h1 className="font-bold">Помічник баристи</h1>
        <p className="text-sm text-dim">Рахує за вашими записами й підказує з кавою.{AI_ON ? ' Ім’я та контакти в запит не потрапляють.' : ''}</p>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite">
        {messages.length === 0 && (
          <div className="flex h-full flex-col justify-end gap-2">
            <p className="mb-1 text-sm text-dim">Можна почати з цього:</p>
            {SUGGESTIONS.map((q) => <button key={q} type="button" className="btn btn-quiet h-auto justify-start py-2.5 text-left font-medium" onClick={() => send(q)}>{q}</button>)}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : ''}`}>
            <p className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] ${m.role === 'user' ? 'rounded-br-md bg-accent text-on-accent' : 'rounded-bl-md bg-sunken'}`}><Rich text={m.text} /></p>
          </div>
        ))}
        {busy && <p className="text-sm text-dim">Рахую…</p>}
        <div ref={end} />
      </div>
      <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input className="field" aria-label="Ваше запитання" placeholder="Спитайте про зарплату чи каву" maxLength={600} value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn btn-primary w-12 shrink-0 px-0" aria-label="Надіслати" disabled={busy || !input.trim()}><Send className="size-5" /></button>
      </form>
    </section>
  );
}
