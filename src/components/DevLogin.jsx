import { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail } from 'firebase/auth';
import { Copy } from 'lucide-react';
import { auth } from '../firebase.js';
import { copyText, Field, Sheet } from './ui.jsx';

const ERRORS = {
  'auth/invalid-credential': 'Пароль не підійшов. Потрібен той, з яким ви заходите в BaristaFlow.',
  'auth/wrong-password': 'Пароль не підійшов. Потрібен той, з яким ви заходите в BaristaFlow.',
  'auth/too-many-requests': 'Забагато спроб. Зачекайте кілька хвилин.',
  'auth/network-request-failed': 'Немає зв’язку. Перевірте інтернет.',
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
      setError(ERRORS[err.code] || 'Не вдалося перевірити пароль. Спробуйте ще раз.');
    }
    setPassword('');
    return setBusy(false);
  };
  const reset = async () => {
    setError('');
    try {
      await sendPasswordResetEmail(auth, user.email);
      setNote(`Лист для нового пароля надіслано на ${user.email}. Перевірте також спам.`);
    } catch (err) {
      setError(ERRORS[err.code] || 'Не вдалося надіслати лист.');
    }
  };
  const copy = async () => setNote((await copyText(user.uid)) ? 'Код скопійовано.' : `Скопіюйте вручну: ${user.uid}`);

  if (notAdmin) {
    return (
      <Sheet title="Пароль правильний, але це не адмін" onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p>Акаунт {user.email} ще не призначено адміністратором. Це робиться один раз у Firebase: у колекцію <b>admins</b> додають документ із кодом цього акаунта.</p>
          <p className="rounded-xl bg-sunken px-4 py-3 break-all">{user.uid}</p>
          <button type="button" className="btn btn-primary w-full" onClick={copy}><Copy className="size-4" /> Скопіювати код акаунта</button>
          {note && <p role="status" className="text-good">{note}</p>}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Інтерфейс розробника" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-dim">Введіть той самий пароль, з яким ви заходите в BaristaFlow як <b className="break-all text-ink">{user.email}</b>.</p>
        <Field label="Ваш пароль від BaristaFlow" error={error}>
          <input type="password" name="dev-password" autoComplete="current-password" required autoFocus className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {note && <p role="status" className="text-sm text-good">{note}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Перевіряю…' : 'Увійти'}</button>
        <button type="button" className="btn w-full text-dim hover:text-ink" onClick={reset}>Не пам'ятаю пароль, надіслати лист</button>
      </form>
    </Sheet>
  );
}
