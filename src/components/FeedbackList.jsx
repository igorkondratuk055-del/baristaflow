import { useEffect, useState } from 'react';
import { limit, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { Check, Lightbulb, MessageSquare, TriangleAlert, Undo2 } from 'lucide-react';
import { paths } from '../firebase.js';
import { dayLabel, toKey } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { KINDS } from './Suggest.jsx';
import { Empty, Segmented, useToast } from './ui.jsx';

export default function FeedbackList({ people, onOpen }) {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [show, setShow] = useState('new');

  useEffect(() => onSnapshot(
    query(paths.feedbackAll(), orderBy('createdAt', 'desc'), limit(200)),
    (snap) => { setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); setError(false); },
    () => setError(true)
  ), []);

  const mark = async (item) => {
    try {
      await updateDoc(paths.feedback(item.id), { status: item.status === 'new' ? 'done' : 'new' });
    } catch {
      toast(t('Не вдалося зберегти. Перевірте інтернет і спробуйте ще раз.'), 'error');
    }
  };

  const fresh = (items || []).filter((x) => x.status === 'new');
  const shown = show === 'new' ? fresh : items || [];
  return (
    <section className="card overflow-hidden" aria-label={t('Пропозиції та проблеми')}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-bold"><MessageSquare className="size-5 text-accent-ink" /> {t('Пропозиції та проблеми')}</h2>
        <div className="min-w-48"><Segmented label={t('Які повідомлення показати')} value={show} onChange={setShow} options={[{ id: 'new', label: t('Нові ({0})', fresh.length) }, { id: 'all', label: t('Усі') }]} /></div>
      </div>
      {error ? <Empty>{t('Повідомлення не завантажились. Оновіть сторінку.')}</Empty>
        : !items ? <Empty>{t('Завантажую…')}</Empty>
        : !shown.length ? <Empty>{items.length ? t('Нових повідомлень немає.') : t('Поки ніхто нічого не написав.')}</Empty>
        : (
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {shown.map((x) => {
              const person = people.find((p) => p.uid === x.uid);
              const Icon = x.kind === 'problem' ? TriangleAlert : Lightbulb;
              return (
                <li key={x.id} className={`flex items-start gap-3 p-4 ${x.status === 'new' ? '' : 'opacity-65'}`}>
                  <Icon className={`mt-0.5 size-5 shrink-0 ${x.kind === 'problem' ? 'text-bad' : 'text-accent-ink'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm break-words whitespace-pre-wrap">{x.text}</p>
                    <p className="mt-1 text-xs text-dim">
                      {t(KINDS.find((k) => k.id === x.kind)?.label || KINDS[0].label)} · {x.createdAt ? dayLabel(toKey(x.createdAt.toDate())) : ''} ·{' '}
                      {person ? <button type="button" className="font-semibold text-accent-ink underline-offset-2 hover:underline" onClick={() => onOpen(x.uid)}>{person.userName || t('Без імені')}</button> : t('Без імені')}
                    </p>
                  </div>
                  <button type="button" className="icon-btn shrink-0 border border-line bg-sunken" aria-label={x.status === 'new' ? t('Позначити опрацьованим') : t('Повернути в нові')} title={x.status === 'new' ? t('Позначити опрацьованим') : t('Повернути в нові')} onClick={() => mark(x)}>
                    {x.status === 'new' ? <Check className="size-4" /> : <Undo2 className="size-4" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
