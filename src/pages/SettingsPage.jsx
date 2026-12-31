import { useState } from 'react';
import { LogOut, Store, Palette, Shield, ShieldCheck, Trash2, User } from 'lucide-react';
import { t } from '../lib/i18n.js';
import { changeJob, pickTerms, toNumber } from '../lib/payroll.js';
import { seasonOf } from '../lib/themes.js';
import JobForm from '../components/JobForm.jsx';
import LangPicker from '../components/LangPicker.jsx';
import LookPicker from '../components/LookPicker.jsx';
import { PayTermsForm } from '../components/TermsForm.jsx';
import { Field, MoneyInput, PhoneInput, Sheet, useToast } from '../components/ui.jsx';

function ProfileForm({ settings, onSave }) {
  const [f, setF] = useState({
    userName: settings.userName || '', coffeeShopName: settings.coffeeShopName || '', phone: settings.phone || '',
    age: settings.age ? String(settings.age) : '', monthlyGoal: settings.monthlyGoal ? String(settings.monthlyGoal) : '',
  });
  const on = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      onSave({ userName: f.userName.trim(), coffeeShopName: f.coffeeShopName.trim(), phone: f.phone.trim(), age: f.age, monthlyGoal: toNumber(f.monthlyGoal) });
    }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Ім'я")}><input className="field" required maxLength={100} value={f.userName} onChange={on('userName')} /></Field>
        <Field label={t("Кав'ярня")}><input className="field" maxLength={120} value={f.coffeeShopName} onChange={on('coffeeShopName')} /></Field>
        <Field label={t('Номер телефону')} hint={t('Бачить лише адміністратор.')}><PhoneInput value={f.phone} onChange={on('phone')} /></Field>
        <Field label={t("Вік (необов'язково)")}><input inputMode="numeric" className="field" maxLength={2} value={f.age} onChange={(e) => setF({ ...f, age: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label={t('Ціль на місяць, ₴')} hint={t('Порожнє поле прибирає ціль.')}><MoneyInput value={f.monthlyGoal} onChange={on('monthlyGoal')} /></Field>
      </div>
      <button className="btn btn-primary w-full">{t('Зберегти профіль')}</button>
    </form>
  );
}

export function LookSettings({ look, lang, today, onLook, onLang }) {
  return (
    <div className="space-y-6">
      <div><p className="mb-2 font-medium">{t('Мова')}</p><LangPicker value={lang} onChange={onLang} /></div>
      <LookPicker look={look} seasonPalette={look.season || seasonOf(today)} onChange={onLook} />
    </div>
  );
}

export default function SettingsPage({ data, actions, today, prefs, onLogout, onDelete, onDev, onJoin }) {
  const toast = useToast();
  const [privacy, setPrivacy] = useState(false);
  const [moving, setMoving] = useState(false);
  const { settings } = data;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className="card flex flex-wrap items-center gap-3 p-4 sm:px-6" aria-label={t("Кав'ярня")}>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-ink"><Store className="size-5" /></span>
        <span className="min-w-48 flex-1"><b className="block truncate">{settings.coffeeShopName || t('Назву не вказано')}</b><span className="text-xs text-dim">{t('Перейшли на інше місце? Усе міняється в одному вікні.')}</span></span>
        <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={() => setMoving(true)}>{t("Нова кав'ярня")}</button>
      </section>

      <section className="card p-4 sm:p-6" aria-label={t('Профіль та умови оплати')}>
        <h1 className="mb-4 flex items-center gap-2 text-xl font-bold"><User className="size-5 text-accent-ink" /> {t('Профіль та умови оплати')}</h1>
        <PayTermsForm key={JSON.stringify(pickTerms(settings))} settings={settings} today={today} startDate={settings.workStartDate || ''} onSave={(patch) => { actions.saveSettings(patch); toast(t('Налаштування збережено! ☁️')); }} />
      </section>

      <section className="card p-4 sm:p-6" aria-label={t('Оформлення')}>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><Palette className="size-5 text-accent-ink" /> {t('Оформлення та мова')}</h2>
        <LookSettings {...prefs} today={today} />
      </section>

      <section className="card p-4 sm:p-6" aria-label={t('Особисті дані')}>
        <h2 className="mb-4 text-lg font-bold">{t('Особисті дані')}</h2>
        <ProfileForm key={settings.coffeeShopName} settings={settings} onSave={(patch) => { actions.saveSettings(patch); toast(t('Профіль збережено')); }} />
        <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-line pt-4">
          {onJoin ? <button type="button" className="btn btn-primary w-full" onClick={onJoin}>{t('Створити акаунт ☕')}</button> : <>
          <button type="button" className="btn btn-quiet" onClick={onDev}><Shield className="size-4" /> {t('Інтерфейс розробника')}</button>
          <button type="button" className="btn btn-danger" onClick={onLogout}><LogOut className="size-4" /> {t('Вийти')}</button></>}
          <button type="button" className="btn w-full text-dim hover:text-ink" onClick={() => setPrivacy(true)}><ShieldCheck className="size-4" /> {t('Хто бачить мої дані')}</button>
          {onDelete && <button type="button" className="btn w-full text-dim hover:text-bad" onClick={onDelete}><Trash2 className="size-4" /> {t('Видалити мій акаунт')}</button>}
        </div>
      </section>

      {moving && (
        <Sheet title={t("Нова кав'ярня")} subtitle={t('Змініть лише те, що відрізняється.')} onClose={() => setMoving(false)}>
          <JobForm settings={settings} today={today} submitLabel={t('Перейти на нову кавʼярню')} onSave={(job) => { actions.saveSettings(changeJob(settings, job)); setMoving(false); toast(t("Готово! Тепер рахую за умовами нової кав'ярні.")); }} />
        </Sheet>
      )}
      {privacy && (
        <Sheet title={t('Хто бачить мої дані')} onClose={() => setPrivacy(false)}>
          <div className="space-y-3 text-sm">
            <p>{t('Ваші зміни, касу й зарплату бачите лише ви та адміністратор застосунку. Інші баристи їх не бачать.')}</p>
            <p>{t("Запитання до помічника обробляє ШІ Google Gemini. Ім'я, контакти, суми й графік застосунок йому не передає: на питання про ваші гроші відповідає сам. Google може читати й використовувати тексти запитань, тож не пишіть у чат особистого.")}</p>
            <p>{t('Після виходу записи стираються з цього пристрою, але лишаються у вашому акаунті.')}</p>
          </div>
        </Sheet>
      )}
    </div>
  );
}
