import { useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { MailCheck } from 'lucide-react';
import { t } from '../lib/i18n.js';

// Підтверджена пошта відсікає акаунти на вигадані адреси. Вимагають її сервер і правила бази.
export default function VerifyEmail({ user, onVerified }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (job) => {
    setBusy(true);
    setNote('');
    setError('');
    try { await job(); } catch (err) {
      setError(err.code === 'auth/too-many-requests' ? t('Забагато спроб. Зачекайте кілька хвилин.') : t('Не вдалося надіслати лист.'));
    }
    setBusy(false);
  };
  const send = () => run(async () => {
    await sendEmailVerification(user);
    setNote(t('Лист надіслано. Відкрийте його й натисніть посилання. Перевірте також спам.'));
  });
  const check = () => run(async () => {
    if (!(await onVerified())) setError(t('Поки не підтверджено. Відкрийте лист і натисніть посилання.'));
  });
  return (
    <div className="space-y-3 text-sm">
      <p className="flex items-center gap-2 font-bold"><MailCheck className="size-5 text-accent-ink" /> {t('Підтвердіть пошту')}</p>
      <p>{t('Без цього не працюють АІ-помічник і пропозиції. Графік, каса й зарплата працюють.')}</p>
      {note && <p role="status" className="text-good">{note}</p>}
      {error && <p role="alert" className="text-bad">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={send}>{t('Надіслати лист')}</button>
        <button type="button" className="btn btn-quiet flex-1" disabled={busy} onClick={check}>{t('Вже підтверджено')}</button>
      </div>
    </div>
  );
}
