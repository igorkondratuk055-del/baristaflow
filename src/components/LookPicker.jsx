import { Check } from 'lucide-react';
import { t as tr } from '../lib/i18n.js';
import { SEASONS, THEMES } from '../lib/themes.js';

export default function LookPicker({ look, seasonPalette, onChange }) {
  return (
    <div className="space-y-6">
      <div role="radiogroup" aria-label={tr('Кольори')} className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {THEMES.map((t) => {
          const active = look.theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-theme={t.id === 'season' ? seasonPalette : t.id}
              onClick={() => onChange({ theme: t.id })}
              className={`overflow-hidden rounded-xl border-2 bg-page text-left text-ink ${active ? 'border-accent' : 'border-line hover:border-accent-ink'}`}
            >
              <span className="m-2 mb-0 flex h-9 items-end gap-1 rounded-lg bg-surface p-1.5" aria-hidden="true">
                <i className="h-3 flex-1 rounded-sm bg-accent" /><i className="h-5 flex-1 rounded-sm bg-accent" /><i className="h-4 flex-1 rounded-sm bg-good" /><i className="h-2.5 flex-1 rounded-sm bg-tips" />
              </span>
              <span className="flex min-h-10 items-center justify-between gap-1 px-2.5 text-sm font-medium">{tr(t.label)}{active && <Check className="size-4 shrink-0 text-accent-ink" />}</span>
            </button>
          );
        })}
      </div>
      <div>
        <p className="font-medium">{tr('Пора року')}</p>
        <p className="mt-0.5 mb-3 text-sm text-dim">{tr('Краєвид і сніг, пелюстки чи листя поверх будь-якої теми.')}</p>
        <div role="radiogroup" aria-label={tr('Пора року')} className="flex flex-wrap gap-2">
          {SEASONS.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={look.choice === s.id} onClick={() => onChange({ seasonOverride: s.id })} className={`min-h-10 rounded-full border px-4 text-sm font-medium ${look.choice === s.id ? 'border-accent bg-accent text-on-accent' : 'border-line text-dim hover:text-ink'}`}>{tr(s.label)}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
