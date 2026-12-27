import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteAccount } from '../account.js';
import { t } from '../lib/i18n.js';
import { ERRORS } from './DevLogin.jsx';
import { Field } from './ui.jsx';

// Окремий екран, а не діалог: дані зникають поступово, і решта застосунку не має на це реагувати.
export default function DeleteAccount({ user, onClose }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await deleteAccount(user, password);
    } catch (err) {
      console.error(err.code || err.name);
      const wrong = ERRORS[err.code];
      if (wrong) setPassword('');
      else setStarted(true);
      setError(wrong ? t(wrong) : t('Видалилось не все. Перевірте інтернет і натисніть ще раз.'));
      setBusy(false);
    }
  };
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4 p-6">
        <h1 className="flex items-center gap-2 text-xl font-bold"><Trash2 className="size-5 text-bad" /> {t('Видалити мій акаунт')}</h1>
        <p className="text-sm">{t('Зміни, каса, виплати й профіль зникнуть назавжди, повернути їх не можна. Надіслані пропозиції лишаться без вашого імені.')}</p>
        <Field label={t('Ваш пароль від BaristaFlow')} error={error}>
          <input type="password" name="delete-password" autoComplete="current-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <button className="btn btn-danger w-full" disabled={busy}>{busy ? t('Видаляю…') : t('Видалити назавжди')}</button>
        {!started && <button type="button" className="btn btn-quiet w-full" disabled={busy} onClick={onClose}>{t('Скасувати')}</button>}
      </form>
    </main>
  );
}
