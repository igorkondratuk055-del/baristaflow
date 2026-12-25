import { LANGS, t } from '../lib/i18n.js';

export default function LangPicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label={t('Мова')} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {LANGS.map((l) => (
        <button key={l.id} type="button" role="radio" lang={l.id} aria-checked={value === l.id} onClick={() => onChange(l.id)} className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition-colors ${value === l.id ? 'border-accent bg-accent text-on-accent' : 'border-line bg-sunken hover:border-accent'}`}>{l.label}</button>
      ))}
    </div>
  );
}
