import { useState } from 'react';
import { sendFeedback } from '../feedback.js';
import { L, t } from '../lib/i18n.js';
import VerifyEmail from './VerifyEmail.jsx';
import { Segmented, Sheet, useToast } from './ui.jsx';

export const KINDS = [{ id: 'idea', label: L('Ідея') }, { id: 'problem', label: L('Проблема') }];
const MAX = 1000;

export default function Suggest({ user, verified, onVerified, onClose }) {
  const toast = useToast();
  const [kind, setKind] = useState('idea');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    try {
      await sendFeedback(user, kind, text.trim());
      toast(t('Дякуємо! Повідомлення надіслано.'));
      onClose();
    } catch (err) {
      setError(err.code === 'permission-denied'
        ? t('Не надіслано. На день можна надіслати одне повідомлення, спробуйте завтра.')
        : t('Не надіслано. Перевірте інтернет і спробуйте ще раз.'));
      setBusy(false);
    }
  };

  if (!verified) return <Sheet title={t('Пропозиція')} onClose={onClose}><VerifyEmail user={user} onVerified={onVerified} /></Sheet>;
  return (
    <Sheet title={t('Пропозиція')} subtitle={t('Напишіть, що покращити або що не працює.')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Segmented label={t('Про що повідомлення')} value={kind} onChange={setKind} options={KINDS.map((k) => ({ id: k.id, label: t(k.label) }))} />
        <label className="block">
          <span className="sr-only">{t('Ваше повідомлення')}</span>
          <textarea name="feedback" required autoFocus rows={5} maxLength={MAX} className="field h-auto resize-y py-3" placeholder={kind === 'idea' ? t('Було б зручно, якби…') : t('Що ви робили і що пішло не так?')} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <p className="text-xs text-dim">{t('Повідомлення й ваше імʼя побачить адміністратор. Не пишіть паролів та особистих даних.')}</p>
        <button className="btn btn-primary w-full" disabled={busy || !text.trim()}>{busy ? t('Надсилаю…') : t('Надіслати')}</button>
      </form>
    </Sheet>
  );
}
