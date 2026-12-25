import { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { Field, Sheet } from './ui.jsx';

const ERRORS = {
  'auth/invalid-credential': 'Неправильний пароль.',
  'auth/wrong-password': 'Неправильний пароль.',
  'auth/too-many-requests': 'Забагато спроб. Зачекайте кілька хвилин.',
  'auth/network-request-failed': 'Немає зв’язку. Перевірте інтернет.',
};

// Пароль перевіряє сервер Firebase, тому в коді сайту його немає.
// Навіть із правильним паролем дані віддадуться лише тому, хто є в колекції admins.
export default function DevLogin({ user, isAdmin, onUnlock, onClose }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      if (isAdmin) return onUnlock();
      setError('Цей акаунт не має доступу розробника.');
    } catch (err) {
      setError(ERRORS[err.code] || 'Не вдалося перевірити пароль. Спробуйте ще раз.');
    }
    setPassword('');
    return setBusy(false);
  };

  return (
    <Sheet title="Інтерфейс розробника" subtitle={user.email} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Пароль від цього акаунта" error={error}>
          <input type="password" name="dev-password" autoComplete="current-password" required autoFocus className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Перевіряю…' : 'Увійти'}</button>
      </form>
    </Sheet>
  );
}
