import { useState } from 'react';
import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { Coffee, Eye, EyeOff, Lock, Mail, Play, ShieldCheck } from 'lucide-react';
import { auth } from '../firebase.js';
import { L, LANGS, t } from '../lib/i18n.js';
import { Field, Segmented, useToast } from '../components/ui.jsx';
import { emptyProfile, ProfileFields, toSettings } from './Onboarding.jsx';

const ERRORS = {
  'auth/email-already-in-use': L('Ця пошта вже зареєстрована. Спробуйте увійти.'),
  'auth/invalid-credential': L('Неправильна пошта або пароль.'),
  'auth/wrong-password': L('Неправильна пошта або пароль.'),
  'auth/user-not-found': L('Неправильна пошта або пароль.'),
  'auth/invalid-email': L('Перевірте, чи правильно написана пошта.'),
  'auth/weak-password': L('Пароль занадто простий.'),
  'auth/too-many-requests': L('Забагато спроб. Зачекайте кілька хвилин або відновіть пароль.'),
  'auth/network-request-failed': L('Немає зв’язку. Перевірте інтернет.'),
};

export function Brand({ children }) {
  return (
    <div className="mb-7 flex flex-col items-center text-center">
      <span className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-accent text-on-accent shadow-lg"><Coffee className="size-8" /></span>
      <h1 className="text-2xl font-bold">BaristaFlow</h1>
      <p className="mt-1.5 max-w-xs text-sm text-dim">{children}</p>
    </div>
  );
}

// Профіль із форми реєстрації. Main збереже його, щойно акаунт створиться.
export const pending = { settings: null };

export default function Auth({ start, today, lang, onLang, onDemo }) {
  const [f, setF] = useState(() => emptyProfile(today));
  const toast = useToast();
  const [mode, setMode] = useState(start);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isNew = mode === 'register';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (isNew && password.length < 8) return setError(t('Для нового акаунта потрібно щонайменше 8 символів.'));
    setBusy(true);
    pending.settings = isNew ? toSettings(f, email.trim(), today) : null;
    try {
      const { user } = await (isNew ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, email.trim(), password);
      if (isNew) sendEmailVerification(user).catch((err) => console.warn('Лист не надіслано:', err.code));
    } catch (err) {
      pending.settings = null;
      setError(t(ERRORS[err.code] || L('Не вдалося увійти. Спробуйте ще раз.')));
      setBusy(false);
    }
    return undefined;
  };

  const reset = async () => {
    if (!email.trim()) return setError(t('Спершу впишіть свою пошту, а тоді натисніть «Забули пароль?».'));
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      if (err.code !== 'auth/user-not-found') return setError(t(ERRORS[err.code] || L('Не вдалося надіслати лист.')));
    }
    setError('');
    return toast(t('Якщо акаунт існує, лист для зміни пароля вже в дорозі'));
  };

  return (
    <main className="flex min-h-dvh items-center justify-center p-4 py-8">
      <div className="card w-full max-w-md p-6 shadow-2xl sm:p-8">
        <Brand>{t('Графік, каса та зарплата з АІ-помічником')}</Brand>
        <Segmented label={t('Вхід або реєстрація')} value={mode} onChange={(m) => { setMode(m); setError(''); }} options={[{ id: 'login', label: t('Вхід') }, { id: 'register', label: t('Реєстрація') }]} />
        <form onSubmit={submit} className="mt-5 space-y-4">
          <Field label={t('Email (логін)')}>
            <span className="relative block">
              <Mail className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-dim" />
              <input type="email" name="email" autoComplete="email" required className="field pl-10" placeholder="barista@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </span>
          </Field>
          <Field label={t('Пароль')}>
            <span className="relative block">
              <Lock className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-dim" />
              <input type={visible ? 'text' : 'password'} name="password" autoComplete={isNew ? 'new-password' : 'current-password'} required className="field px-10" placeholder={isNew ? t('Мінімум 8 символів') : ''} value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="icon-btn absolute top-0 right-0" aria-label={visible ? t('Сховати пароль') : t('Показати пароль')} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
          </Field>
          {isNew && <ProfileFields f={f} setF={setF} />}
          {error && <p role="alert" className="text-sm text-bad">{error}</p>}
          <button className="btn btn-primary min-h-12 w-full" disabled={busy}>{busy ? t('Зачекайте...') : isNew ? t('Створити акаунт ☕') : t('Увійти в BaristaFlow')}</button>
          {!isNew && <button type="button" className="btn w-full text-dim hover:text-ink" onClick={reset}>{t('Забули пароль?')}</button>}
        </form>
        <button type="button" className="btn btn-quiet mt-3 w-full" onClick={onDemo}><Play className="size-4 text-accent-ink" /> {t('Подивитися без реєстрації')}</button>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-xs text-dim">
          <span className="flex items-center gap-1.5"><ShieldCheck className="size-4 text-good" /> by NuBase_3D</span>
          <select aria-label={t('Мова')} value={lang} onChange={(e) => onLang(e.target.value)} className="min-h-10 rounded-xl border border-line bg-sunken px-2.5 font-semibold text-ink">
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </div>
      </div>
    </main>
  );
}
