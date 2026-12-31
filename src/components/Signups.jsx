import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { registrySince } from '../firebase.js';
import { t } from '../lib/i18n.js';
import { activeSince, signupRows } from '../lib/signups.js';
import { Empty, Row, Segmented } from './ui.jsx';

export default function Signups({ user, people, today }) {
  const [dates, setDates] = useState(null);
  const [failed, setFailed] = useState(false);
  const [unit, setUnit] = useState('week');
  const total = people.length;

  useEffect(() => {
    let live = true;
    registrySince(user).then((list) => { if (live) { setDates(list); setFailed(false); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [user, total]);

  const rows = dates ? signupRows(dates, unit, today) : [];
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <section className="card p-4 sm:p-5" aria-label={t('Нові реєстрації')}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold"><UserPlus className="size-5 text-accent-ink" /> {t('Нові реєстрації')}</h2>
        <div className="min-w-48"><Segmented label={t('За який час')} value={unit} onChange={setUnit} options={[{ id: 'week', label: t('Тижні') }, { id: 'month', label: t('Місяці') }]} /></div>
      </div>
      {failed ? <Empty>{t('Статистика не завантажилась. Оновіть сторінку.')}</Empty> : !dates ? <Empty>{t('Завантажую…')}</Empty> : (
        <div className="grid items-end gap-5 md:grid-cols-[1fr_16rem]">
          <ul className="flex h-40 gap-1.5">
            {rows.map((r) => (
              <li key={r.id} title={`${r.full}: ${r.count}`} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                <span className="sr-only">{r.full}: </span>
                <span className={`text-xs font-semibold ${r.count ? '' : 'text-dim'}`}>{r.count}</span>
                <span aria-hidden="true" className={`mt-1 w-full max-w-10 rounded-t-md ${r.count ? 'bg-accent' : 'bg-line'}`} style={{ height: r.count ? `${(r.count / max) * 70}%` : 2 }} />
                <span aria-hidden="true" className="mt-1.5 text-[0.625rem] text-dim">{r.name}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1.5">
            <Row strong label={unit === 'week' ? t('Цього тижня') : t('Цього місяця')} value={rows.at(-1).count} tone="text-accent-ink" />
            <Row label={unit === 'week' ? t('Минулого тижня') : t('Минулого місяця')} value={rows.at(-2).count} />
            <Row label={t('Усього акаунтів')} value={total} />
            <Row label={t('Заходили за 7 днів')} value={activeSince(people, today, 7)} />
          </div>
        </div>
      )}
    </section>
  );
}
