import { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { auth } from '../firebase.js';
import { getCurrency } from '../lib/currency.js';
import { L, t } from '../lib/i18n.js';
import { buildContext, localAnswer, privateAnswer, SUGGESTIONS } from '../lib/assistant.js';
import VerifyEmail from '../components/VerifyEmail.jsx';

const WHY = {
  offline: L('Немає інтернету. Відповідь із пам’яті застосунку.'),
  limit: L('Забагато запитань поспіль. Відповідь із пам’яті застосунку, ШІ повернеться за хвилину.'),
  region: L('У вашій країні ШІ недоступний. Відповідь із памʼяті застосунку.'),
  off: L('ШІ ще не ввімкнено. Відповідь із памʼяті застосунку.'),
  other: L('ШІ зараз недоступний. Відповідь із пам’яті застосунку.'),
};

// Ключ ШІ є лише на сервері. Сервер відповідає тільки тим, хто увійшов.
async function askAI(history) {
  if (!navigator.onLine) throw new Error('offline');
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
    body: JSON.stringify({ messages: history.map(({ role, text }) => ({ role, text })) }),
    signal: AbortSignal.timeout(50000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.text) throw new Error(data.error || `http ${res.status}`);
  return data.text.replace(/^#+\s*(.+)$/gm, '**$1**').replace(/^(\s*)[*-]\s+/gm, '$1• ');
}

// Лише **жирний**. HTML від моделі ніколи не виконується.
const Rich = ({ text }) => text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

export default function Assistant({ data, actions, user, verified, onVerified, today, messages, setMessages, onJoin }) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const ctx = useMemo(() => buildContext({ ...data, today }), [data, today]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages, busy]);

  // Ті самі умови перевіряє сервер, тут лише пояснюємо, чого бракує.
  const minor = Number(data.settings.age) > 0 && Number(data.settings.age) < 18;
  const ready = verified && !minor && data.settings.aiAdult === true;

  const send = async (raw, skipOwn = false) => {
    const text = raw.trim().slice(0, 600);
    if (!text || busy) return;
    setInput('');
    const own = skipOwn ? null : privateAnswer(text, ctx);
    if (own) {
      setMessages([...messages, { role: 'user', text, own }, { role: 'model', text: own, own, ask: text, note: L('Порахував сам застосунок. До ШІ ваші цифри не потрапили.') }]);
      return;
    }
    const history = [...messages, { role: 'user', text }];
    setMessages(history);
    setBusy(true);
    let answer;
    try {
      if (!ready) throw new Error('off');
      answer = { role: 'model', text: await askAI(history.filter((m) => !m.own).slice(-9)) };
    } catch (err) {
      console.warn('ШІ:', err.message);
      answer = { role: 'model', text: localAnswer(text, ctx), note: WHY[err.message] || WHY.other };
    }
    setBusy(false);
    setMessages([...history, answer]);
  };

  return (
    <section className="card flex h-[calc(100dvh-11.5rem)] min-h-96 flex-col overflow-hidden md:h-[calc(100dvh-3.5rem)] md:max-h-[50rem]" aria-label={t('АІ-помічник баристи')}>
      <div className="flex items-center gap-3 border-b border-line p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent"><Sparkles className="size-5" /></span>
        <div><h1 className="font-bold">{t('АІ-помічник баристи')}</h1><p className="text-xs text-dim">{t('Знає рецепти, каву, ваш графік, касу та зарплату')}</p></div>
      </div>
      <div className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto px-4 pt-3 pb-2">
        {SUGGESTIONS.filter((q) => !q.includes('₴') || getCurrency().ex === 1).map((q) => <button key={q} type="button" disabled={busy} className="min-h-10 rounded-full border border-line bg-sunken px-3.5 text-xs whitespace-nowrap hover:border-accent" onClick={() => send(t(q))}>{t(q)}</button>)}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite">
        {[{ role: 'model', text: t('Привіт! Я ваш АІ-помічник ☕ Питайте про рецепти, помел, молоко, гостей, графік, касу чи зарплату.') }, ...messages].map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : ''}`}>
            <p className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] ${m.role === 'user' ? 'rounded-br-sm bg-accent text-on-accent' : 'rounded-bl-sm border border-line bg-sunken'}`}><Rich text={m.text} />{m.note && <span className="mt-2 block text-xs text-dim">{t(m.note)}</span>}{m.ask && ready && <button type="button" disabled={busy} className="mt-1 block min-h-9 text-xs font-semibold text-accent-ink underline-offset-2 hover:underline" onClick={() => send(m.ask, true)}>{t('Спитати ШІ без моїх цифр')}</button>}</p>
          </div>
        ))}
        {busy && <p className="w-max animate-pulse rounded-2xl border border-line bg-sunken px-4 py-2.5 text-sm">{t('Думаю... ☕')}</p>}
        {!ready && (
          <div className="rounded-2xl border border-accent/50 bg-surface p-4 text-sm">
            {onJoin ? <div className="space-y-3"><p>{t('Живий ШІ відповідає тим, хто має акаунт. Рецепти й розрахунки з прикладу можна питати вже зараз.')}</p><button type="button" className="btn btn-primary w-full" onClick={onJoin}>{t('Створити акаунт ☕')}</button></div>
              : minor ? <p>{t('За віком у вашому профілі ШІ недоступний. Рецепти й розрахунки з памʼяті застосунку працюють.')}</p>
              : !verified ? <VerifyEmail user={user} onVerified={onVerified} />
              : (
                <div className="space-y-3">
                  <p className="font-bold">{t('ШІ-помічник лише для повнолітніх')}</p>
                  <p>{t('На запитання відповідає ШІ Google Gemini. Google може зберігати й читати ваші запитання, тож не пишіть особистого. Ваші суми й графік застосунок туди не передає.')}</p>
                  <button type="button" className="btn btn-primary w-full" onClick={() => actions.saveSettings({ aiAdult: true })}>{t('Мені є 18, увімкнути ШІ')}</button>
                </div>
              )}
          </div>
        )}
        <div ref={end} />
      </div>
      <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input className="field" aria-label={t('Ваше запитання')} placeholder={t('Рецепт, помел, гість, зарплата...')} maxLength={600} value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn btn-primary w-12 shrink-0 px-0" aria-label={t('Надіслати')} disabled={busy || !input.trim()}><Send className="size-5" /></button>
      </form>
    </section>
  );
}
