import { useState } from 'react';
import { LogOut, Plus, Store, Palette, Shield, ShieldCheck, Trash2, User } from 'lucide-react';
import { t } from '../lib/i18n.js';
import { setCurrency } from '../lib/currency.js';
import { changeJob, closeJob, EXTRA_JOBS, jobSettings, pickTerms, toNumber } from '../lib/payroll.js';
import { seasonOf } from '../lib/themes.js';
import JobForm from '../components/JobForm.jsx';
import LangPicker from '../components/LangPicker.jsx';
import LookPicker from '../components/LookPicker.jsx';
import { PayTermsForm } from '../components/TermsForm.jsx';
import { Field, MoneyInput, PhoneField, Sheet, useToast } from '../components/ui.jsx';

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
        <PhoneField value={f.phone} onChange={on('phone')} />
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

export default function SettingsPage({ data, actions, today, prefs, onLogout, onDelete, onDev, onJoin, setJob }) {
  const toast = useToast();
  const [privacy, setPrivacy] = useState(false);
  const [sheet, setSheet] = useState(null); // 'move' | 'add' | 'close'
  const { settings, books } = data;
  setCurrency(settings.currency); // після закритого бланка з іншою валютою
  const open = books.filter((b) => !b.settings.archived);
  const closed = books.filter((b) => b.settings.archived);
  const free = EXTRA_JOBS.find((id) => !books.some((b) => b.id === id));
  const shopName = (b) => b.settings.coffeeShopName || t('Назву не вказано');
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className="card flex flex-wrap items-center gap-3 p-4 sm:px-6" aria-label={t("Кав'ярня")}>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-ink"><Store className="size-5" /></span>
        <span className="min-w-48 flex-1"><b className="block truncate">{settings.coffeeShopName || t('Назву не вказано')}</b><span className="text-xs text-dim">{t('Перейшли на інше місце чи взяли ще одну роботу?')}</span></span>
        <div className="grid w-full gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-primary" onClick={() => setSheet('move')}>{t('Перейти на нову кавʼярню')}</button>
          {free && <button type="button" className="btn btn-quiet" onClick={() => (onJoin ? onJoin() : setSheet('add'))}><Plus className="size-4" /> {t("Ще одна кав'ярня")}</button>}
          {open.length > 1 && <button type="button" className="btn text-dim hover:text-bad sm:col-span-2" onClick={() => setSheet('close')}>{t('Більше тут не працюю')}</button>}
        </div>
        {closed.map((b) => (
          <p key={b.id} className="flex w-full items-center justify-between gap-3 border-t border-line pt-2 text-sm text-dim"><span className="min-w-0 truncate">{t('Закрита: {0}', shopName(b))}</span>
            <button type="button" className="btn btn-quiet shrink-0" onClick={() => { actions.saveJob(b.id, { archived: false }); setJob(b.id); toast(t('Кавʼярню повернуто. Перевірте її графік.')); }}>{t('Повернути')}</button></p>
        ))}
      </section>

      <section className="card p-4 sm:p-6" aria-label={t('Профіль та умови оплати')}>
        <h1 className="mb-4 flex items-center gap-2 text-xl font-bold"><User className="size-5 text-accent-ink" /> {t('Профіль та умови оплати')}</h1>
        <PayTermsForm key={JSON.stringify([data.id, settings.currency, pickTerms(settings)])} settings={settings} today={today} startDate={settings.workStartDate || ''} onSave={(patch) => { actions.saveSettings(patch); toast(t('Налаштування збережено! ☁️')); }} />
      </section>

      <section className="card p-4 sm:p-6" aria-label={t('Оформлення')}>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><Palette className="size-5 text-accent-ink" /> {t('Оформлення та мова')}</h2>
        <LookSettings {...prefs} today={today} />
      </section>

      <section className="card p-4 sm:p-6" aria-label={t('Особисті дані')}>
        <h2 className="mb-4 text-lg font-bold">{t('Особисті дані')}</h2>
        <ProfileForm key={`${data.id} ${settings.coffeeShopName}`} settings={settings} onSave={(patch) => { actions.saveSettings(patch); toast(t('Профіль збережено')); }} />
        <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-line pt-4">
          {onJoin ? <button type="button" className="btn btn-primary w-full" onClick={onJoin}>{t('Створити акаунт ☕')}</button> : <>
          <button type="button" className="btn btn-quiet" onClick={onDev}><Shield className="size-4" /> {t('Інтерфейс розробника')}</button>
          <button type="button" className="btn btn-danger" onClick={onLogout}><LogOut className="size-4" /> {t('Вийти')}</button></>}
          <button type="button" className="btn w-full text-dim hover:text-ink" onClick={() => setPrivacy(true)}><ShieldCheck className="size-4" /> {t('Хто бачить мої дані')}</button>
          {onDelete && <button type="button" className="btn w-full text-dim hover:text-bad" onClick={onDelete}><Trash2 className="size-4" /> {t('Видалити мій акаунт')}</button>}
        </div>
      </section>

      {sheet === 'move' && (
        <Sheet title={t("Нова кав'ярня")} subtitle={t('Змініть лише те, що відрізняється.')} onClose={() => setSheet(null)}>
          <JobForm settings={settings} today={today} submitLabel={t('Перейти на нову кавʼярню')} onSave={(job) => { actions.saveSettings(changeJob(settings, job)); setSheet(null); toast(t("Готово! Тепер рахую за умовами нової кав'ярні.")); }} />
        </Sheet>
      )}
      {sheet === 'add' && (
        <Sheet title={t("Ще одна кав'ярня")} subtitle={t('Окремий графік, ставка й виплати. Перемикач зʼявиться вгорі.')} onClose={() => setSheet(null)}>
          <JobForm today={today} submitLabel={t("Додати кав'ярню")} onSave={(job) => { actions.saveJob(free, { ...jobSettings(job, today), workStartDate: job.start }); setJob(free); setSheet(null); toast(t("Кав'ярню додано")); }} />
        </Sheet>
      )}
      {sheet === 'close' && (
        <Sheet title={t('Більше тут не працюю')} subtitle={shopName(data)} onClose={() => setSheet(null)}>
          <p className="mb-5 text-sm">{t('Кавʼярня зникне з перемикача, а нових змін у ній не буде. Усі записи лишаться, і повернути її можна будь-коли.')}</p>
          <button type="button" className="btn btn-primary w-full" onClick={() => { actions.saveSettings(closeJob(settings, today)); setSheet(null); toast(t('Кавʼярню закрито')); }}>{t('Закрити кавʼярню')}</button>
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
