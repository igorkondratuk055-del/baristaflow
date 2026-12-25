import { useState } from 'react';
import { monthOf } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { DEFAULT_TERMS, toNumber } from '../lib/payroll.js';
import { PATTERNS } from '../components/TermsForm.jsx';
import { Field, MoneyInput } from '../components/ui.jsx';
import { Brand } from './Auth.jsx';

export const emptyProfile = (today) => ({ userName: '', age: '', phone: '', coffeeShopName: '', baseRate: '1330', pattern: '2/2', anchorDate: today });

export function toSettings(f, email, today) {
  const [on, off] = f.pattern.split('/').map(Number);
  return {
    ...DEFAULT_TERMS,
    userName: f.userName.trim(), age: f.age, phone: f.phone.trim(), coffeeShopName: f.coffeeShopName.trim(), email,
    baseRate: toNumber(f.baseRate), anchorDate: f.anchorDate, scheduleOn: on, scheduleOff: off,
    workStartDate: `${monthOf(today)}-01`,
    theme: localStorage.getItem('bf:theme') || 'season', lang: localStorage.getItem('bf:lang') || 'uk',
  };
}

export function ProfileFields({ f, setF }) {
  const on = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  return (
    <>
      <div className="grid grid-cols-3 gap-2.5">
        <div className="col-span-2"><Field label={t("Ім'я")}><input className="field" required maxLength={100} autoComplete="given-name" placeholder={t('Наприклад, Аня')} value={f.userName} onChange={on('userName')} /></Field></div>
        <Field label={t('Вік')}><input inputMode="numeric" className="field" maxLength={2} placeholder="20" value={f.age} onChange={(e) => setF({ ...f, age: e.target.value.replace(/\D/g, '') })} /></Field>
      </div>
      <Field label={t('Номер телефону')}><input type="tel" className="field" maxLength={40} autoComplete="tel" placeholder="+380 XX XXX XX XX" value={f.phone} onChange={on('phone')} /></Field>
      <Field label={t("Кав'ярня")}><input className="field" maxLength={120} value={f.coffeeShopName} onChange={on('coffeeShopName')} /></Field>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label={t('Ставка (₴ / зміна)')}><MoneyInput required value={f.baseRate} onChange={on('baseRate')} /></Field>
        <Field label={t('Графік')}><select className="field" value={f.pattern} onChange={on('pattern')}>{PATTERNS.map((p) => <option key={p}>{p}</option>)}</select></Field>
      </div>
      <Field label={t('1-й робочий день')} hint={t('Перший із робочих днів поспіль.')}><input type="date" className="field" required value={f.anchorDate} onChange={on('anchorDate')} /></Field>
    </>
  );
}

export default function Onboarding({ user, today, onSave, onLogout }) {
  const [f, setF] = useState(() => emptyProfile(today));
  return (
    <main className="flex min-h-dvh items-center justify-center p-4 py-8">
      <div className="card w-full max-w-md p-6 shadow-2xl sm:p-8">
        <Brand>{t('Кілька відповідей, і графік із зарплатою порахуються самі. Усе можна змінити пізніше.')}</Brand>
        <form onSubmit={(e) => { e.preventDefault(); onSave(toSettings(f, user.email || '', today)); }} className="space-y-4">
          <ProfileFields f={f} setF={setF} />
          <button className="btn btn-primary w-full">{t('Почати')}</button>
          <button type="button" className="btn w-full text-dim hover:text-ink" onClick={onLogout}>{t('Вийти')}</button>
        </form>
      </div>
    </main>
  );
}
