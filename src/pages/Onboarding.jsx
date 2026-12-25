import { useState } from 'react';
import { DEFAULT_TERMS, toNumber } from '../lib/payroll.js';
import { monthOf } from '../lib/dates.js';
import { PATTERNS } from '../components/TermsForm.jsx';
import { Field, MoneyInput } from '../components/ui.jsx';
import { Brand } from './Auth.jsx';

export default function Onboarding({ user, today, onSave, onLogout }) {
  const [f, setF] = useState({ userName: '', coffeeShopName: '', baseRate: '1330', pattern: '2/2', anchorDate: today, workStartDate: `${monthOf(today)}-01` });
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const submit = (e) => {
    e.preventDefault();
    const [on, off] = f.pattern.split('/').map(Number);
    onSave({
      ...DEFAULT_TERMS,
      userName: f.userName.trim(),
      coffeeShopName: f.coffeeShopName.trim(),
      email: user.email || '',
      baseRate: toNumber(f.baseRate),
      anchorDate: f.anchorDate,
      scheduleOn: on,
      scheduleOff: off,
      workStartDate: f.workStartDate,
      theme: localStorage.getItem('bf:theme') || 'season',
    });
  };
  return (
    <main className="flex min-h-dvh items-center justify-center p-4 py-8">
      <div className="w-full max-w-sm">
        <Brand>Кілька відповідей, і графік із зарплатою порахуються самі. Усе можна змінити пізніше.</Brand>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Як вас звати"><input className="field" required maxLength={100} autoComplete="given-name" value={f.userName} onChange={set('userName')} /></Field>
          <Field label="Кав'ярня (необов'язково)"><input className="field" maxLength={120} value={f.coffeeShopName} onChange={set('coffeeShopName')} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ставка за зміну, ₴"><MoneyInput required value={f.baseRate} onChange={set('baseRate')} /></Field>
            <Field label="Графік">
              <select className="field" value={f.pattern} onChange={set('pattern')}>{PATTERNS.map((p) => <option key={p}>{p}</option>)}</select>
            </Field>
          </div>
          <Field label="Перша зміна у циклі" hint="Наприклад, перший із двох робочих днів поспіль."><input type="date" className="field" required value={f.anchorDate} onChange={set('anchorDate')} /></Field>
          <Field label="Рахувати зарплату з"><input type="date" className="field" required value={f.workStartDate} onChange={set('workStartDate')} /></Field>
          <button className="btn btn-primary w-full">Почати</button>
          <button type="button" className="btn w-full text-dim hover:text-ink" onClick={onLogout}>Вийти</button>
        </form>
      </div>
    </main>
  );
}
