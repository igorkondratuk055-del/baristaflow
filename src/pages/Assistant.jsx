import { useEffect, useMemo, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { auth } from '../firebase.js';
import { buildContext, localAnswer, moneyFacts, SUGGESTIONS } from '../lib/assistant.js';

const WHY = {
  offline: 'Немає інтернету. Відповідь із пам’яті застосунку.',
  limit: 'Забагато запитань поспіль. Відповідь із пам’яті застосунку, ШІ повернеться за хвилину.',
  other: 'ШІ зараз недоступний. Відповідь із пам’яті застосунку.',
};

// Ключ ШІ є лише на сервері. Сервер відповідає тільки тим, хто увійшов.
async function askAI(history, ctx) {
  if (!navigator.onLine) throw new Error('offline');
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
    body: JSON.stringify({ messages: history.map(({ role, text }) => ({ role, text })), facts: moneyFacts(history, ctx) }),
    signal: AbortSignal.timeout(50000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.text) throw new Error(data.error || `http ${res.status}`);
  return data.text.replace(/^#+\s*(.+)$/gm, '**$1**').replace(/^(\s*)[*-]\s+/gm, '$1• ');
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
    setBusy(true);
    let answer;
    try {
      answer = { role: 'model', text: await askAI(history.slice(-9), ctx) };
    } catch (err) {
      console.warn('ШІ:', err.message);
      answer = { role: 'model', text: localAnswer(text, ctx), note: WHY[err.message] || WHY.other };
    }
    setBusy(false);
    setMessages([...history, answer]);
  };

  return (
    <section className="card flex h-[calc(100dvh-10.5rem)] min-h-96 flex-col overflow-hidden md:h-[calc(100dvh-2.5rem)]" aria-label="Помічник баристи">
      <div className="border-b border-line px-5 py-4">
        <h1 className="font-bold">Помічник баристи</h1>
        <p className="text-sm text-dim">ШІ, який знає рецепти, каву, роботу за баром і вашу зарплату.</p>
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
            <p className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] ${m.role === 'user' ? 'rounded-br-md bg-accent text-on-accent' : 'rounded-bl-md bg-sunken'}`}><Rich text={m.text} />{m.note && <span className="mt-2 block text-xs text-dim">{m.note}</span>}</p>
          </div>
        ))}
        {busy && <p className="animate-pulse text-sm text-dim">Думаю…</p>}
        <div ref={end} />
      </div>
      <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input className="field" aria-label="Ваше запитання" placeholder="Рецепт, помел, гість, зарплата…" maxLength={600} value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn btn-primary w-12 shrink-0 px-0" aria-label="Надіслати" disabled={busy || !input.trim()}><Send className="size-5" /></button>
      </form>
    </section>
  );
}
