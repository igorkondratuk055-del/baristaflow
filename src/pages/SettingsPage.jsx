import { useState } from 'react';
import { ChevronRight, Heart, LogOut, Moon, ShieldCheck, Smartphone, Sun } from 'lucide-react';
import { DONATE_URL } from '../config.js';
import { toNumber } from '../lib/payroll.js';
import { termsText } from '../lib/assistant.js';
import { PayTermsForm } from '../components/TermsForm.jsx';
import { copyText, Field, MoneyInput, Segmented, Sheet, useToast } from '../components/ui.jsx';
import { termsAt } from '../lib/payroll.js';

function ProfileForm({ settings, onSave }) {
  const [f, setF] = useState({
    userName: settings.userName || '', coffeeShopName: settings.coffeeShopName || '', phone: settings.phone || '',
    workStartDate: settings.workStartDate || '', monthlyGoal: settings.monthlyGoal ? String(settings.monthlyGoal) : '',
  });
  const on = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      onSave({ userName: f.userName.trim(), coffeeShopName: f.coffeeShopName.trim(), phone: f.phone.trim(), workStartDate: f.workStartDate, monthlyGoal: toNumber(f.monthlyGoal) });
    }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ім'я"><input className="field" required maxLength={100} value={f.userName} onChange={on('userName')} /></Field>
        <Field label="Кав'ярня"><input className="field" maxLength={120} value={f.coffeeShopName} onChange={on('coffeeShopName')} /></Field>
        <Field label="Телефон" hint="Бачить лише адміністратор."><input type="tel" className="field" maxLength={40} value={f.phone} onChange={on('phone')} /></Field>
        <Field label="Ціль на місяць, ₴" hint="Порожнє поле прибирає ціль."><MoneyInput value={f.monthlyGoal} onChange={on('monthlyGoal')} /></Field>
        <Field label="Рахувати зарплату з"><input type="date" className="field" value={f.workStartDate} onChange={on('workStartDate')} /></Field>
      </div>
      <button className="btn btn-primary w-full sm:w-auto">Зберегти профіль</button>
    </form>
  );
}

export default function SettingsPage({ user, data, actions, today, theme, setTheme, onLogout, onDev }) {
  const toast = useToast();
  const [sheet, setSheet] = useState(null);
  const { settings } = data;
  const link = 'flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left hover:bg-sunken';
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="card p-5" aria-label="Умови оплати">
        <h1 className="font-bold">Умови оплати</h1>
        <p className="mt-1 mb-4 text-sm text-dim">{termsText(termsAt(settings, today))}</p>
        <button type="button" className="btn btn-quiet" onClick={() => setSheet('terms')}>Змінити умови</button>
      </section>

      <section className="card p-5" aria-label="Профіль">
        <h2 className="mb-4 font-bold">Профіль</h2>
        <ProfileForm settings={settings} onSave={(patch) => { actions.saveSettings(patch); toast('Профіль збережено'); }} />
      </section>

      <section className="card divide-y divide-line overflow-hidden" aria-label="Застосунок">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <span className="flex items-center gap-3">{theme === 'dark' ? <Moon className="size-5 text-dim" /> : <Sun className="size-5 text-dim" />} Тема</span>
          <div className="w-52"><Segmented label="Тема" value={theme} onChange={setTheme} options={[{ id: 'dark', label: 'Темна' }, { id: 'light', label: 'Світла' }]} /></div>
        </div>
        <button type="button" className={link} onClick={() => setSheet('install')}><Smartphone className="size-5 text-dim" /><span className="flex-1">Встановити на телефон</span><ChevronRight className="size-4 text-dim" /></button>
        <button type="button" className={link} onClick={() => setSheet('privacy')}><ShieldCheck className="size-5 text-dim" /><span className="flex-1">Хто бачить мої дані</span><ChevronRight className="size-4 text-dim" /></button>
        <a className={link} href={DONATE_URL} target="_blank" rel="noopener noreferrer"><Heart className="size-5 text-dim" /><span className="flex-1">Підтримати розробника</span><ChevronRight className="size-4 text-dim" /></a>
        <button type="button" className={`${link} text-bad`} onClick={onLogout}><LogOut className="size-5" /><span className="min-w-0 flex-1">Вийти <span className="block truncate text-sm text-dim">{user.email}</span></span></button>
      </section>
      <div className="text-center text-xs text-dim">
        <p>by NuBase_3D</p>
        <button type="button" className="min-h-11 px-4 underline-offset-4 hover:text-ink hover:underline" onClick={onDev}>Інтерфейс розробника</button>
      </div>

      {sheet === 'terms' && (
        <Sheet title="Умови оплати" onClose={() => setSheet(null)}>
          <PayTermsForm settings={settings} today={today} onSave={(patch) => { actions.saveSettings(patch); setSheet(null); toast('Умови оплати збережено'); }} />
        </Sheet>
      )}
      {sheet === 'install' && (
        <Sheet title="Встановити на телефон" onClose={() => setSheet(null)}>
          <div className="space-y-3 text-sm">
            <p><b>iPhone:</b> відкрийте сайт у Safari, натисніть «Поділитися», потім «На початковий екран».</p>
            <p><b>Android:</b> відкрийте сайт у Chrome, натисніть меню ⋮, потім «Встановити застосунок».</p>
            <p className="text-dim">Застосунок відкривається й приймає записи навіть без інтернету. Дані надішлються, щойно зв'язок з'явиться.</p>
          </div>
        </Sheet>
      )}
      {sheet === 'privacy' && (
        <Sheet title="Хто бачить мої дані" onClose={() => setSheet(null)}>
          <div className="space-y-3 text-sm">
            <p>Ваші зміни, касу й зарплату бачите ви та адміністратор застосунку. Інші баристи доступу не мають: це перевіряє сервер.</p>
            <p>Помічник отримує лише цифри та графік, без імені, пошти, телефону й назви кав'ярні.</p>
            <p>Після виходу записи стираються з цього пристрою, але лишаються у вашому акаунті.</p>
            <p className="text-dim">ID акаунта для підтримки: <span className="break-all">{user.uid}</span></p>
            <button type="button" className="btn btn-quiet w-full" onClick={async () => ((await copyText(user.uid)) ? toast('ID скопійовано') : toast('Не вдалося скопіювати', 'error'))}>Скопіювати ID</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
