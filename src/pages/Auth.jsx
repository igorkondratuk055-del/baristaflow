import { useState } from 'react';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { Coffee, Eye, EyeOff } from 'lucide-react';
import { auth } from '../firebase.js';
import { Field, Segmented, useToast } from '../components/ui.jsx';

const ERRORS = {
  'auth/email-already-in-use': 'Ця пошта вже зареєстрована. Спробуйте увійти.',
  'auth/invalid-credential': 'Неправильна пошта або пароль.',
  'auth/wrong-password': 'Неправильна пошта або пароль.',
  'auth/user-not-found': 'Неправильна пошта або пароль.',
  'auth/invalid-email': 'Перевірте, чи правильно написана пошта.',
  'auth/weak-password': 'Пароль занадто простий.',
  'auth/too-many-requests': 'Забагато спроб. Зачекайте кілька хвилин або відновіть пароль.',
  'auth/network-request-failed': 'Немає зв’язку. Перевірте інтернет.',
};

export function Brand({ children }) {
  return (
    <div className="mb-7 flex flex-col items-center text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-accent text-on-accent"><Coffee className="size-7" /></span>
      <h1 className="text-2xl font-bold">BaristaFlow</h1>
      <p className="mt-1.5 max-w-xs text-sm text-dim">{children}</p>
    </div>
  );
}

export default function Auth() {
  const toast = useToast();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isNew = mode === 'register';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (isNew && password.length < 8) return setError('Для нового акаунта потрібно щонайменше 8 символів.');
    setBusy(true);
    try {
      await (isNew ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, email.trim(), password);
    } catch (err) {
      setError(ERRORS[err.code] || 'Не вдалося увійти. Спробуйте ще раз.');
      setBusy(false);
    }
    return undefined;
  };

  const reset = async () => {
    if (!email.trim()) return setError('Спершу впишіть свою пошту, а тоді натисніть «Забули пароль?».');
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      if (err.code !== 'auth/user-not-found') return setError(ERRORS[err.code] || 'Не вдалося надіслати лист.');
    }
    setError('');
    return toast('Якщо акаунт існує, лист для зміни пароля вже в дорозі');
  };

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Brand>Графік, каса й зарплата баристи. Ваші цифри бачите лише ви та адміністратор.</Brand>
        <Segmented label="Вхід або реєстрація" value={mode} onChange={(m) => { setMode(m); setError(''); }} options={[{ id: 'login', label: 'Вхід' }, { id: 'register', label: 'Реєстрація' }]} />
        <form onSubmit={submit} className="mt-5 space-y-4">
          <Field label="Пошта">
            <input type="email" name="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Пароль" hint={isNew ? 'Щонайменше 8 символів.' : undefined}>
            <span className="relative block">
              <input type={visible ? 'text' : 'password'} name="password" autoComplete={isNew ? 'new-password' : 'current-password'} required className="field pr-12" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="icon-btn absolute top-0 right-0" aria-label={visible ? 'Сховати пароль' : 'Показати пароль'} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
          </Field>
          {error && <p role="alert" className="text-sm text-bad">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Зачекайте…' : isNew ? 'Створити акаунт' : 'Увійти'}</button>
          {!isNew && <button type="button" className="btn w-full text-dim hover:text-ink" onClick={reset}>Забули пароль?</button>}
        </form>
      </div>
    </main>
  );
}
