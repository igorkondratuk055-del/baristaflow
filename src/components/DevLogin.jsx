import { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail } from 'firebase/auth';
import { Copy } from 'lucide-react';
import { auth } from '../firebase.js';
import { L, t } from '../lib/i18n.js';
import { copyText, Field, Sheet } from './ui.jsx';

const ERRORS = {
  'auth/invalid-credential': L('Пароль не підійшов. Потрібен той, з яким ви заходите в BaristaFlow.'),
  'auth/wrong-password': L('Пароль не підійшов. Потрібен той, з яким ви заходите в BaristaFlow.'),
  'auth/too-many-requests': L('Забагато спроб. Зачекайте кілька хвилин.'),
  'auth/network-request-failed': L('Немає зв’язку. Перевірте інтернет.'),
};

// Пароль перевіряє сервер Firebase, тому в коді сайту його немає.
// Навіть із правильним паролем дані віддадуться лише тому, хто є в колекції admins.
export default function DevLogin({ user, isAdmin, onUnlock, onClose }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [notAdmin, setNotAdmin] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNote('');
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      if (isAdmin) return onUnlock();
      setNotAdmin(true);
    } catch (err) {
      setError(t(ERRORS[err.code] || L('Не вдалося перевірити пароль. Спробуйте ще раз.')));
    }
    setPassword('');
    return setBusy(false);
  };
  const reset = async () => {
    setError('');
    try {
      await sendPasswordResetEmail(auth, user.email);
      setNote(t('Лист для нового пароля надіслано на {0}. Перевірте також спам.', user.email));
    } catch (err) {
      setError(t(ERRORS[err.code] || L('Не вдалося надіслати лист.')));
    }
  };
  const copy = async () => setNote((await copyText(user.uid)) ? t('Код скопійовано.') : t('Скопіюйте вручну: {0}', user.uid));

  if (notAdmin) {
    return (
      <Sheet title={t('Пароль правильний, але це не адмін')} onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p>{t('Акаунт {0} ще не призначено адміністратором. Це робиться один раз у Firebase: у колекцію admins додають документ із кодом цього акаунта.', user.email)}</p>
          <p className="rounded-xl bg-sunken px-4 py-3 break-all">{user.uid}</p>
          <button type="button" className="btn btn-primary w-full" onClick={copy}><Copy className="size-4" /> {t('Скопіювати код акаунта')}</button>
          {note && <p role="status" className="text-good">{note}</p>}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={t('Інтерфейс розробника')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-dim">{t('Введіть той самий пароль, з яким ви заходите в BaristaFlow. Ваш акаунт:')} <b className="break-all text-ink">{user.email}</b></p>
        <Field label={t('Ваш пароль від BaristaFlow')} error={error}>
          <input type="password" name="dev-password" autoComplete="current-password" required autoFocus className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {note && <p role="status" className="text-sm text-good">{note}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? t('Перевіряю…') : t('Увійти')}</button>
        <button type="button" className="btn w-full text-dim hover:text-ink" onClick={reset}>{t('Не памʼятаю пароль, надіслати лист')}</button>
      </form>
    </Sheet>
  );
}
