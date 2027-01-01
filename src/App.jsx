import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { onSnapshot, setDoc } from 'firebase/firestore';
import { BarChart3, Ban, BellRing, Calculator, Calendar as CalendarIcon, ChevronRight, Coffee, Gamepad2, Heart, LogOut, MailCheck, MessageSquarePlus, Palette, Settings, Smartphone, Sparkles, Store, WifiOff } from 'lucide-react';
import { DONATE_URL } from './config.js';
import { allSynced, auth, leaving, logoutAndWipe, paths } from './firebase.js';
import { makeActions, useUserData } from './useUserData.js';
import { setCurrency } from './lib/currency.js';
import { MAIN_JOB, unrecorded } from './lib/payroll.js';
import { dayLabel, monthOf, shiftsWord, toKey } from './lib/dates.js';
import { demoData, demoMonth } from './lib/demo.js';
import { L, LANGS, loadLang, setLang, t } from './lib/i18n.js';
import { resolveLook } from './lib/themes.js';
import { SeasonBackdrop } from './components/Season.jsx';
import LangPicker from './components/LangPicker.jsx';
import { hushToast, Sheet, ToastProvider, useToast } from './components/ui.jsx';
import Suggest from './components/Suggest.jsx';
import DeleteAccount from './components/DeleteAccount.jsx';
import VerifyEmail from './components/VerifyEmail.jsx';
import Join from './components/Join.jsx';
import DevLogin from './components/DevLogin.jsx';
import DayModal from './components/DayModal.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Schedule from './pages/Schedule.jsx';
import Salary from './pages/Salary.jsx';
import Cash from './pages/Cash.jsx';
import Game from './pages/Game.jsx';
import SettingsPage, { LookSettings } from './pages/SettingsPage.jsx';

const Assistant = lazy(() => import('./pages/Assistant.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));

const TABS = [
  { id: 'schedule', label: L('Календар'), short: L('Графік'), icon: CalendarIcon },
  { id: 'salary', label: L('Статистика'), short: L('Стат'), icon: BarChart3 },
  { id: 'cash', label: L('Каса / Z-звіт'), short: L('Каса'), icon: Calculator },
  { id: 'assistant', label: L('АІ-помічник'), short: L('АІ'), icon: Sparkles },
  { id: 'game', label: L('Гра'), short: L('Гра'), icon: Gamepad2 },
  { id: 'settings', label: L('Налаштування'), short: L('Меню'), icon: Settings },
];

function Splash({ text = t('Заварюємо BaristaFlow...'), children }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <Coffee className="size-12 animate-bounce text-accent-ink" />
      <p className="text-dim">{text}</p>
      {children}
    </main>
  );
}

// Дата «сьогодні», що оновлюється, коли застосунок відкрили наступного дня.
function useToday() {
  const [today, setToday] = useState(() => toKey(new Date()));
  useEffect(() => {
    const check = () => setToday(toKey(new Date()));
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  return today;
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  return online;
}

// У прикладі нічого не зберігається: кожна спроба запису пропонує акаунт.
function demoActions(join) {
  const ask = () => { hushToast(); join(); };
  return { saveSettings: ask, saveJob: ask, saveShift: ask, resetShift: ask, addPayout: ask, removePayout: ask, canRemove: () => true };
}

// Без user показує приклад: усе гортається, а будь-який запис веде до створення акаунта.
function Main({ user = null, look, setLook, lang, onLang, onAuth }) {
  const demo = !user;
  const toast = useToast();
  const today = useToday();
  const online = useOnline();
  const time = new Date().toTimeString().slice(0, 5); // екран оновлюється щохвилини
  const [job, setJob] = useState(() => localStorage.getItem('bf:job') || MAIN_JOB); // вибрана кав'ярня
  const live = useUserData(user?.uid, job, true);
  const sample = useMemo(() => (demo ? demoData(today) : null), [demo, today, lang]); // lang: назви в прикладі теж перекладено
  const data = sample || live;
  setCurrency(data.settings.currency); // суми й підписи нижче показуються у валюті цієї кав'ярні
  const [blocked, setBlocked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [devLogin, setDevLogin] = useState(false);
  const [devOpen, setDevOpen] = useState(false); // скидається після перезавантаження
  const [tab, setTab] = useState('schedule');
  const [month, setMonth] = useState(() => (demo ? demoMonth(today) : monthOf(today)));
  const [day, setDay] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unsynced, setUnsynced] = useState(false);
  const [sheet, setSheet] = useState(null); // 'install' | 'look' | 'lang' | 'suggest' | 'verify' | 'join'
  const [deleting, setDeleting] = useState(false);
  const [verified, setVerified] = useState(demo || user.emailVerified);

  const join = useCallback(() => setSheet('join'), []);
  const actions = useMemo(() => (user ? makeActions(user.uid, 'self', (m) => toast(m, 'error'), data.id) : demoActions(join)), [user, toast, join, data.id]);
  const { settings, status } = data;

  // Пошту підтверджують у листі, тож після повернення на вкладку питаємо сервер ще раз.
  const checkVerified = useCallback(async () => {
    await user.reload();
    if (!user.emailVerified) return false;
    await user.getIdToken(true); // щоб база й сервер теж побачили підтвердження
    setVerified(true);
    setSheet((s) => (s === 'verify' ? null : s));
    toast(t('Дякуємо, пошту підтверджено!'));
    return true;
  }, [user, toast]);
  useEffect(() => {
    if (verified) return undefined;
    const back = () => { if (document.visibilityState === 'visible') checkVerified().catch(() => {}); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [verified, checkVerified]);
  // Правила бази закривають адмінку через 4 години після введення пароля, екран робить те саме.
  useEffect(() => {
    if (!devOpen) return undefined;
    const timer = setTimeout(() => setDevOpen(false), 4 * 3600_000 - 60_000);
    return () => clearTimeout(timer);
  }, [devOpen]);

  // Права визначає сервер. Ці підписки лише вирішують, що показати.
  useEffect(() => {
    if (!user) return undefined;
    const stopRegistry = onSnapshot(paths.registry(user.uid), (snap) => {
      const now = snap.data()?.blocked === true;
      // Після розблокування підписки на дані треба відкрити заново.
      setBlocked((before) => { if (before && !now) window.location.reload(); return now; });
    }, () => {});
    const stopAdmin = onSnapshot(paths.admin(user.uid), (snap) => setIsAdmin(snap.exists()), () => setIsAdmin(false));
    return () => { stopRegistry(); stopAdmin(); };
  }, [user]);

  useEffect(() => {
    if (status === 'ready' && settings.theme) setLook({ theme: settings.theme, seasonOverride: settings.seasonOverride || 'auto' });
  }, [status, settings.theme, settings.seasonOverride, setLook]);

  useEffect(() => { if (status === 'ready' && settings.lang) onLang(settings.lang); }, [status, settings.lang, onLang]);

  // Контакти для адміна. Суми сюди не пишемо: адмін-панель рахує їх із самих змін.
  const contact = JSON.stringify([settings.userName, settings.phone || '', data.books[0].settings.coffeeShopName || '', settings.age || '']);
  useEffect(() => {
    if (!user || status !== 'ready' || !settings.userName || blocked || deleting) return;
    const [userName, phone, coffeeShopName, age] = JSON.parse(contact);
    setDoc(paths.registry(user.uid), { userName, phone, coffeeShopName, age, email: user.email || '', lastActive: new Date().toISOString() }, { merge: true })
      .catch((err) => console.warn('Реєстр не оновлено:', err.code));
  }, [status, contact, blocked, deleting, verified, settings.userName, user]);

  const logout = useCallback(async () => {
    if (await allSynced()) return logoutAndWipe();
    return setUnsynced(true);
  }, []);
  const openDay = (key, prefill) => setDay({ key, prefill });
  const pickJob = useCallback((id) => { setJob(id); localStorage.setItem('bf:job', id); }, []);
  const goTo = (id) => { setTab(id); window.scrollTo(0, 0); };

  if (blocked) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
        <Ban className="size-10 text-bad" />
        <h1 className="text-xl font-bold">{t('Доступ призупинено')}</h1>
        <p className="max-w-xs text-sm text-dim">{t('Адміністратор заблокував цей акаунт. Ваші записи збережені. Щоб повернути доступ, зверніться до адміністратора.')}</p>
        <button type="button" className="btn btn-quiet mt-2" onClick={logoutAndWipe}>{t('Вийти')}</button>
      </main>
    );
  }
  if (deleting) return <DeleteAccount user={user} onClose={() => setDeleting(false)} />;
  if (status === 'loading') return <Splash text={online ? undefined : t('Немає інтернету. Чекаю на зв’язок, щоб завантажити дані.')} />;
  if (status === 'denied') return <Splash text={t('База не дала доступу до вашого профілю. Оновіть сторінку або увійдіть ще раз.')}><button type="button" className="btn btn-quiet" onClick={logoutAndWipe}>{t('Вийти')}</button></Splash>;
  if (status === 'missing' || !settings.userName) return <Onboarding user={user} today={today} onSave={actions.saveSettings} onLogout={logoutAndWipe} />;

  const showDev = tab === 'admin' && devOpen && isAdmin;
  const active = showDev || TABS.some((t) => t.id === tab) ? tab : 'settings';
  const highlighted = showDev ? 'settings' : active;
  const shared = { data, actions, today, month, setMonth, openDay, goTo, setJob: pickJob };
  const open = data.books.filter((b) => !b.settings.archived);
  const missed = open.flatMap((b) => unrecorded(b.settings, b.shifts, today, time).map((key) => ({ key, book: b })));

  const prefs = {
    look, lang,
    onLook: (patch) => { setLook(patch); if (!demo) actions.saveSettings({ theme: look.theme, seasonOverride: look.choice, ...patch }); },
    onLang: async (next) => { if (await onLang(next) && !demo) actions.saveSettings({ lang: next }); },
  };
  const quick = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line bg-sunken text-xs font-semibold hover:border-accent';
  const langButton = (extra) => <button type="button" className={`${quick} ${extra}`} aria-label={t('Мова')} title={t('Мова')} onClick={() => setSheet('lang')}>{LANGS.find((l) => l.id === lang).short}</button>;
  const logo = <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent shadow-md"><Coffee className="size-5" /></span>;

  return (
    <div className="md:flex">
      <nav aria-label={t('Розділи')} className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface p-4 md:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          {logo}
          <span className="min-w-0"><b className="block leading-tight">BaristaFlow</b><span className="block truncate text-xs text-dim">{settings.userName}</span></span>
        </div>
        <div className="flex-1 space-y-1.5">
          {TABS.map((x) => (
            <button key={x.id} type="button" aria-current={highlighted === x.id ? 'page' : undefined} onClick={() => goTo(x.id)} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${highlighted === x.id ? 'bg-accent text-on-accent shadow-sm' : 'text-dim hover:bg-accent/10 hover:text-ink'}`}>
              <x.icon className="size-4" /> {t(x.label)}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-2 border-t border-line pt-4">
          <button type="button" className={`${quick} w-full justify-start px-3`} onClick={() => setSheet('install')}><Smartphone className="size-4 text-accent-ink" /> {t('Встановити на телефон')}</button>
          <button type="button" className={`${quick} w-full justify-start px-3`} onClick={() => setSheet(demo ? 'join' : 'suggest')}><MessageSquarePlus className="size-4 text-accent-ink" /> {t('Пропозиція')}</button>
          <div className="flex gap-2">
            <button type="button" className={`${quick} flex-1`} onClick={() => setSheet('look')}><Palette className="size-4 text-accent-ink" /> {t('Теми')}</button>
            {langButton('w-11')}
            {!demo && <button type="button" className={`${quick} w-11 text-bad`} aria-label={t('Вийти')} title={t('Вийти')} onClick={logout}><LogOut className="size-4" /></button>}
          </div>
          <div className="flex items-center justify-between pt-1 text-xs text-dim">
            <span>by NuBase_3D</span>
            <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-accent/60 bg-accent/15 px-3.5 font-semibold text-accent-ink transition-colors hover:bg-accent hover:text-on-accent"><Heart className="size-4 fill-current" /> {t('Підтримати')}</a>
          </div>
        </div>
      </nav>

      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 border-b border-line bg-page/90 pt-[env(safe-area-inset-top)] backdrop-blur-lg md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <span className="flex items-center gap-2.5 text-sm font-bold"><span className="flex size-8 items-center justify-center rounded-lg bg-accent text-on-accent"><Coffee className="size-4" /></span>BaristaFlow</span>
            <span className="flex items-center gap-1.5">
              <button type="button" className={`${quick} w-10`} aria-label={t('Встановити на телефон')} onClick={() => setSheet('install')}><Smartphone className="size-4 text-accent-ink" /></button>
              <button type="button" className={`${quick} w-10`} aria-label={t('Теми')} onClick={() => setSheet('look')}><Palette className="size-4 text-accent-ink" /></button>
              {langButton('w-10')}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl min-w-0 px-3 pt-4 pb-28 sm:px-4 md:py-5">
          {!online && <p role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-warn/40 bg-surface px-4 py-2.5 text-sm text-warn"><WifiOff className="size-4 shrink-0" /> {t('Немає інтернету. Записи збережуться на пристрої й надішлються пізніше.')}</p>}
          {!verified && <button type="button" className="mb-3 flex min-h-11 w-full items-center gap-2 rounded-xl border border-accent/50 bg-surface px-4 text-left text-sm font-semibold" onClick={() => setSheet('verify')}><MailCheck className="size-4 shrink-0 text-accent-ink" /> {t('Підтвердіть пошту')}</button>}
          {demo && (
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-accent/50 bg-surface p-3 pl-4">
              <p className="min-w-48 flex-1 text-sm"><b>{t('Це приклад із вигаданими цифрами.')}</b> <span className="text-dim">{t('Гортайте все. Для своїх записів потрібен акаунт.')}</span></p>
              <span className="flex gap-2">
                <button type="button" className="btn btn-primary" onClick={() => onAuth('register')}>{t('Створити акаунт')}</button>
                <button type="button" className="btn btn-quiet" onClick={() => onAuth('login')}>{t('Увійти')}</button>
              </span>
            </div>
          )}
          {open.length > 1 && !showDev && (
            <div role="radiogroup" aria-label={t("Кав'ярня")} className="no-scrollbar no-print mb-3 flex gap-2 overflow-x-auto">
              {open.map((b) => (
                <button key={b.id} type="button" role="radio" aria-checked={b.id === data.id} onClick={() => pickJob(b.id)} className={`inline-flex min-h-11 max-w-56 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${b.id === data.id ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface hover:border-accent'}`}><Store className="size-4 shrink-0" /><span className="truncate">{b.settings.coffeeShopName || t('Назву не вказано')}</span></button>
              ))}
            </div>
          )}
          {active === 'schedule' && missed.length > 0 && (
            <button type="button" className="mb-3 flex min-h-12 w-full items-center gap-3 rounded-2xl border border-warn/50 bg-surface px-4 py-2.5 text-left text-sm" onClick={() => { pickJob(missed[0].book.id); openDay(missed[0].key); }}>
              <BellRing className="size-5 shrink-0 text-warn" />
              <span className="min-w-0 flex-1"><b className="block">{t('Впишіть касу за {0}', dayLabel(missed[0].key))}{open.length > 1 && `, ${missed[0].book.settings.coffeeShopName}`}</b>{missed.length > 1 && <span className="text-dim">{t('Ще без каси: {0}', shiftsWord(missed.length - 1))}</span>}</span>
              <ChevronRight className="size-5 shrink-0 text-dim" />
            </button>
          )}
          <Suspense fallback={<p className="p-10 text-center text-dim">{t('Завантажую…')}</p>}>
            {active === 'schedule' && <Schedule {...shared} season={look.season} />}
            {active === 'salary' && <Salary {...shared} />}
            {active === 'cash' && <Cash {...shared} />}
            {active === 'game' && <Game />}
            {active === 'assistant' && <Assistant data={data} actions={actions} user={user} verified={verified} onVerified={checkVerified} today={today} messages={messages} setMessages={setMessages} onJoin={demo ? join : undefined} />}
            {active === 'settings' && <SettingsPage {...shared} prefs={prefs} onJoin={demo ? join : undefined} onLogout={logout} onDelete={demo || isAdmin ? null : () => setDeleting(true)} onDev={() => (devOpen && isAdmin ? goTo('admin') : setDevLogin(true))} />}
            {showDev && <Admin user={user} today={today} onExit={() => { setDevOpen(false); goTo('settings'); }} />}
          </Suspense>
          {active === 'settings' && <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs text-dim md:hidden"><button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink hover:border-accent" onClick={() => setSheet(demo ? 'join' : 'suggest')}><MessageSquarePlus className="size-4 text-accent-ink" /> {t('Пропозиція')}</button><a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-accent/60 bg-accent/15 px-5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent hover:text-on-accent"><Heart className="size-4 fill-current" /> {t('Підтримати')}</a><span className="w-full text-center">by NuBase_3D</span></div>}
        </main>
      </div>

      <nav aria-label={t('Розділи')} className="no-print fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface/95 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg md:hidden">
        {TABS.map((x) => (
          <button key={x.id} type="button" aria-current={highlighted === x.id ? 'page' : undefined} onClick={() => goTo(x.id)} className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.6875rem] font-medium ${highlighted === x.id ? 'bg-accent/12 text-accent-ink' : 'text-dim'}`}>
            <x.icon className="size-4.5" /> {t(x.short)}
          </button>
        ))}
      </nav>

      {sheet === 'join' && <Join onAuth={onAuth} onClose={() => setSheet(null)} />}
      {sheet === 'suggest' && <Suggest user={user} verified={verified} onVerified={checkVerified} onClose={() => setSheet(null)} />}
      {sheet === 'verify' && <Sheet title={user.email} onClose={() => setSheet(null)}><VerifyEmail user={user} onVerified={checkVerified} /></Sheet>}
      {sheet === 'lang' && <Sheet title={t('Мова')} onClose={() => setSheet(null)}><LangPicker value={lang} onChange={(next) => { setSheet(null); prefs.onLang(next); }} /></Sheet>}
      {sheet === 'look' && <Sheet title={t('Оформлення та мова')} onClose={() => setSheet(null)}><LookSettings {...prefs} today={today} /></Sheet>}
      {sheet === 'install' && (
        <Sheet title={t('На телефон як додаток')} onClose={() => setSheet(null)}>
          <div className="space-y-3 text-sm">
            <p>{t('iPhone (Safari): «Поділитися», потім «На початковий екран».')}</p>
            <p>{t('Android (Chrome): меню ⋮, потім «Встановити застосунок».')}</p>
            <p className="text-dim">{t('Застосунок приймає записи навіть без інтернету й надішле їх, щойно зʼявиться звʼязок.')}</p>
            <button type="button" className="btn btn-primary w-full" onClick={() => setSheet(null)}>{t('Зрозуміло')}</button>
          </div>
        </Sheet>
      )}
      {day && (
        <DayModal key={day.key} day={day.key} prefill={day.prefill} settings={settings} shifts={data.shifts} onClose={() => setDay(null)}
          onSave={(k, s) => { actions.saveShift(k, s); toast(t('Записано')); }}
          onReset={(k) => { actions.resetShift(k); toast(t('Запис стерто')); }} />
      )}
      {devLogin && <DevLogin user={user} isAdmin={isAdmin} onClose={() => setDevLogin(false)} onUnlock={() => { setDevLogin(false); setDevOpen(true); goTo('admin'); }} />}
      {unsynced && (
        <Sheet title={t('Є незбережені записи')} onClose={() => setUnsynced(false)}>
          <p className="mb-5 text-sm">{t('Частина записів ще не дійшла до сервера, бо немає звʼязку. Якщо вийти зараз, вони зникнуть.')}</p>
          <div className="space-y-2">
            <button type="button" className="btn btn-primary w-full" onClick={() => setUnsynced(false)}>{t('Залишитися')}</button>
            <button type="button" className="btn btn-danger w-full" onClick={logoutAndWipe}>{t('Вийти і втратити записи')}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export default function App() {
  const [lang, setLangState] = useState(null); // null, доки вантажиться словник
  setLang(lang || 'uk'); // t() читає мову під час показу, тож ставимо її до дочірніх компонентів
  const wanted = useRef(null);
  const onLang = useCallback(async (next) => {
    wanted.current = next;
    try {
      const id = await loadLang(next);
      if (wanted.current !== next) return false;
      setLang(id);
      localStorage.setItem('bf:lang', id);
      setLangState(id);
      return true;
    } catch {
      setLangState((now) => now || 'uk'); // без інтернету словник міг не завантажитися, вибір лишається
      return false;
    }
  }, []);
  useEffect(() => { onLang(localStorage.getItem('bf:lang') || 'uk'); }, [onLang]);
  useEffect(() => { if (lang) document.documentElement.lang = lang; auth.languageCode = lang || 'uk'; }, [lang]);
  const [user, setUser] = useState(undefined);
  // Хто вперше тут, бачить приклад. Хто вже входив на цьому пристрої, одразу форму входу.
  const [gate, setGate] = useState(() => (localStorage.getItem('bf:known') ? 'login' : null));
  const goAuth = useCallback((next) => { setGate(next); window.scrollTo(0, 0); }, []);
  const today = useToday();
  const [picked, setPicked] = useState(() => ({ theme: localStorage.getItem('bf:theme') || 'season', seasonOverride: localStorage.getItem('bf:season') || 'auto' }));
  const setLook = useCallback((patch) => setPicked((prev) => ({ ...prev, ...patch })), []);
  const look = useMemo(() => resolveLook(picked.theme, picked.seasonOverride, today), [picked, today]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = look.palette;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--c-page').trim());
    localStorage.setItem('bf:theme', look.theme);
    localStorage.setItem('bf:season', look.choice);
  }, [look]);

  useEffect(() => onAuthStateChanged(auth, (next) => setUser(leaving.now ? undefined : next)), []);

  return (
    <ToastProvider>
      <SeasonBackdrop season={look.season} />
      {user === undefined || !lang ? <Splash /> : user ? <Main key={user.uid} user={user} look={look} setLook={setLook} lang={lang} onLang={onLang} /> : gate ? <Auth key={gate} start={gate} lang={lang} onLang={onLang} onDemo={() => goAuth(null)} /> : <Main key="demo" look={look} setLook={setLook} lang={lang} onLang={onLang} onAuth={goAuth} />}
    </ToastProvider>
  );
}
