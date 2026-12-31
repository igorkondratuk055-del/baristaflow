import { useState } from 'react';
import { monthOf } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import JobForm from '../components/JobForm.jsx';
import { Brand, signup } from './Auth.jsx';

export function firstSettings(person, { shop, terms, on, off, start }, email, today) {
  return {
    ...terms, ...person, coffeeShopName: shop, email,
    anchorDate: start, scheduleOn: on, scheduleOff: off,
    workStartDate: start > today ? start : `${monthOf(today)}-01`,
    theme: localStorage.getItem('bf:theme') || 'season', lang: localStorage.getItem('bf:lang') || 'uk',
  };
}

// Бланк про роботу одразу після реєстрації. Усе це потім є в меню.
export default function Onboarding({ user, today, onSave, onLogout }) {
  const [person] = useState(signup.person); // порожньо, якщо сторінку оновили посеред реєстрації
  return (
    <main className="flex min-h-dvh items-center justify-center p-4 py-8">
      <div className="card w-full max-w-md p-6 shadow-2xl sm:p-8">
        <Brand>{t('Розкажіть про роботу, і графік із зарплатою порахуються самі. Усе це можна будь-коли змінити в меню.')}</Brand>
        <JobForm today={today} askPerson={!person} submitLabel={t('Почати')} onSave={(job) => onSave(firstSettings(person || job.person, job, user.email || '', today))} />
        <button type="button" className="btn mt-2 w-full text-dim hover:text-ink" onClick={onLogout}>{t('Вийти')}</button>
      </div>
    </main>
  );
}
