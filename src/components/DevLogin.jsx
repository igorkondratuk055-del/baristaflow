import { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail } from 'firebase/auth';
import { Copy } from 'lucide-react';
import { auth } from '../firebase.js';
import { L, t } from '../lib/i18n.js';
import { copyText, Field, Sheet } from './ui.jsx';

export const ERRORS = {
  'auth/invalid-credential': L('Пароль не підійшов. Потрібен той, з яким ви заходите в BaristaFlow.'),
  'auth/wrong-password': L('Пароль не підійшов. Потрібен той, з яким ви заходите в BaristaFlow.'),
  'auth/too-many-requests': L('Забагато спроб. Зачекайте кілька хвилин.'),
  'auth/network-request-failed': L('Немає зв’язку. Перевірте інтернет.'),
};

// Пароль перевіряє сервер Firebase, тому в коді сайту його немає.
// Дані віддадуться лише тому, хто є в колекції admins і вводив пароль за останні 4 години:
// це перевіряють правила бази, тож сам відкритий акаунт на чужому телефоні нічого не дасть.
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
      await user.getIdToken(true); // база пускає в адмінку лише зі свіжим входом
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
      setNote(t('Лист для нового пароля надіслано на пошту вашого акаунта. Перевірте також спам.'));
    } catch (err) {
      setError(t(ERRORS[err.code] || L('Не вдалося надіслати лист.')));
    }
  };
  const copy = async () => setNote((await copyText(user.uid)) ? t('Код скопійовано.') : t('Скопіюйте вручну: {0}', user.uid));

  if (notAdmin) {
    return (
      <Sheet title={t('Пароль правильний, але це не адмін')} onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p>{t('Цей акаунт ще не призначено адміністратором. Це робиться один раз у Firebase: у колекцію admins додають документ із кодом цього акаунта.')}</p>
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
        <p className="text-sm text-dim">{t('Введіть той самий пароль, з яким ви заходите в BaristaFlow.')}</p>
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
