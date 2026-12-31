import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { monthLabel, shiftMonth } from '../lib/dates.js';
import { t as tr } from '../lib/i18n.js';

// ---------- Сповіщення ----------
// Екрани кажуть «Записано» одразу після дії. У прикладі запису немає, тож це сповіщення гасимо.
let hushed = false;
export function hushToast() {
  hushed = true;
  setTimeout(() => { hushed = false; });
}

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const ref = useRef(null);
  const show = useCallback((message, type = 'ok') => { if (!hushed) setToast({ message, type, id: Math.random() }); }, []);
  useEffect(() => {
    if (!toast) return undefined;
    // popover показує сповіщення поверх відкритих діалогів
    ref.current?.showPopover?.();
    const t = setTimeout(() => setToast(null), toast.type === 'error' ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div
          key={toast.id}
          ref={ref}
          popover="manual"
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`fixed top-4 right-4 bottom-auto left-auto m-0 w-max max-w-[92vw] rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === 'error' ? 'border-bad bg-surface text-bad' : 'border-accent bg-accent text-on-accent'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === 'error' ? <AlertCircle className="size-4 shrink-0" /> : <Check className="size-4 shrink-0" />}
            {toast.message}
          </span>
        </div>
      )}
    </ToastContext.Provider>
  );
}

// ---------- Діалог ----------
export function Sheet({ title, subtitle, onClose, wide, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el.open) el.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      if (document.querySelectorAll('dialog[open]').length <= 1) document.body.style.overflow = '';
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`sheet ${wide ? 'wide' : ''}`}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-dim">{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn -mt-2 -mr-2" onClick={onClose} aria-label={tr('Закрити')}><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// ---------- Поля ----------
export function Field({ label, hint, error, children }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {(error || hint) && <span className={`mt-1.5 block text-xs ${error ? 'text-bad' : 'text-dim'}`}>{error || hint}</span>}
    </label>
  );
}

// Грошове поле: лише цифри, крапка чи кома. Зберігає рядок, щоб можна було дописати «12,».
export function MoneyInput({ value, onChange, className = '', ...rest }) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      maxLength={12}
      className={`field ${className}`}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s]/g, ''))}
      {...rest}
    />
  );
}

// Номер обов'язковий: від 9 знаків, далі формат не нав'язуємо, бо країни різні.
export function PhoneField(props) {
  return (
    <Field label={tr('Номер телефону')} hint={tr('Щоб підтвердити, що акаунт ваш, якщо втратите доступ до пошти. Бачить лише адміністратор.')}>
      <input type="tel" name="phone" autoComplete="tel" className="field" required maxLength={40} pattern="[+0-9 \(\)\-]{9,40}" title={tr('Наприклад, +380 50 123 45 67')} placeholder="+380 XX XXX XX XX" {...props} />
    </Field>
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-xl border border-line bg-sunken p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-10 flex-1 rounded-lg px-2 text-sm font-medium transition-colors ${
            value === o.id ? 'bg-accent text-on-accent' : 'text-dim hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function MonthNav({ month, onChange }) {
  return (
    <div className="flex items-center">
      <button type="button" className="icon-btn border border-line bg-sunken" aria-label={tr('Попередній місяць')} onClick={() => onChange(shiftMonth(month, -1))}><ChevronLeft className="size-5" /></button>
      <span className="min-w-32 text-center text-base font-bold sm:min-w-40 sm:text-lg" aria-live="polite">{monthLabel(month)}</span>
      <button type="button" className="icon-btn border border-line bg-sunken" aria-label={tr('Наступний місяць')} onClick={() => onChange(shiftMonth(month, 1))}><ChevronRight className="size-5" /></button>
    </div>
  );
}

export function Row({ label, value, strong, tone = '' }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'text-base font-bold' : 'text-sm'}`}>
      <span className={strong ? '' : 'text-dim'}>{label}</span>
      <span className={`text-right ${tone}`}>{value}</span>
    </div>
  );
}

export function Empty({ children }) {
  return <p className="px-4 py-10 text-center text-sm text-dim">{children}</p>;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
export async function shareText(text) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (err) {
      if (err.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}
export function downloadCsv(name, csv) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StatCard({ id, icon: Icon, tone, label, value, children }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface p-4">
      <p className={`mb-2 flex items-center gap-2 text-xs font-medium ${tone}`}><Icon className="size-4 shrink-0" /> {label}</p>
      <p data-stat={id} className="text-lg font-bold [overflow-wrap:anywhere] sm:text-2xl">{value}</p>
      {children && <p className="mt-1 text-xs text-dim">{children}</p>}
    </div>
  );
}
