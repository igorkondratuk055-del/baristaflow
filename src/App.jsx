import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { onSnapshot, setDoc } from 'firebase/firestore';
import { Ban, Calculator, CalendarDays, Coffee, MessageCircle, Settings, Wallet, WifiOff } from 'lucide-react';
import { allSynced, appCheckReady, auth, leaving, logoutAndWipe, paths } from './firebase.js';
import { makeActions, useUserData } from './useUserData.js';
import { monthOf, toKey } from './lib/dates.js';
import { resolveLook } from './lib/themes.js';
import { SeasonBackdrop } from './components/Season.jsx';
import { Sheet, ToastProvider, useToast } from './components/ui.jsx';
import DevLogin from './components/DevLogin.jsx';
import DayModal from './components/DayModal.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Schedule from './pages/Schedule.jsx';
import Salary from './pages/Salary.jsx';
import Cash from './pages/Cash.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

const Assistant = lazy(() => import('./pages/Assistant.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));

const TABS = [
  { id: 'schedule', label: 'Графік', icon: CalendarDays },
  { id: 'salary', label: 'Зарплата', icon: Wallet },
  { id: 'cash', label: 'Каса', icon: Calculator },
  { id: 'assistant', label: 'Помічник', icon: MessageCircle },
  { id: 'settings', label: 'Меню', icon: Settings },
];

function Splash({ text = 'Заварюємо…', children }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <Coffee className="size-10 text-accent-ink" />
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

function Main({ user, look, setLook }) {
  const toast = useToast();
  const today = useToday();
  const online = useOnline();
  const data = useUserData(user.uid);
  const [blocked, setBlocked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [devLogin, setDevLogin] = useState(false);
  const [devOpen, setDevOpen] = useState(false); // скидається після перезавантаження
  const [tab, setTab] = useState('schedule');
  const [month, setMonth] = useState(() => monthOf(today));
  const [day, setDay] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unsynced, setUnsynced] = useState(false);

  const actions = useMemo(() => makeActions(user.uid, 'self', (m) => toast(m, 'error')), [user.uid, toast]);
  const { settings, status } = data;

  // Права визначає сервер. Ці підписки лише вирішують, що показати.
  useEffect(() => {
    const stopRegistry = onSnapshot(paths.registry(user.uid), (snap) => {
      const now = snap.data()?.blocked === true;
      // Після розблокування підписки на дані треба відкрити заново.
      setBlocked((before) => { if (before && !now) window.location.reload(); return now; });
    }, () => {});
    const stopAdmin = onSnapshot(paths.admin(user.uid), (snap) => setIsAdmin(snap.exists()), () => setIsAdmin(false));
    return () => { stopRegistry(); stopAdmin(); };
  }, [user.uid]);

  useEffect(() => {
    if (status === 'ready' && settings.theme) setLook({ theme: settings.theme, seasonOverride: settings.seasonOverride || 'auto' });
  }, [status, settings.theme, settings.seasonOverride, setLook]);

  // Контакти для адміна. Суми сюди не пишемо: адмін-панель рахує їх із самих змін.
  const contact = JSON.stringify([settings.userName, settings.phone || '', settings.coffeeShopName || '']);
  useEffect(() => {
    if (status !== 'ready' || !settings.userName || blocked) return;
    const [userName, phone, coffeeShopName] = JSON.parse(contact);
    setDoc(paths.registry(user.uid), { userName, phone, coffeeShopName, email: user.email || '', lastActive: new Date().toISOString() }, { merge: true })
      .catch((err) => console.warn('Реєстр не оновлено:', err.code));
  }, [status, contact, blocked, settings.userName, user]);

  const logout = useCallback(async () => {
    if (await allSynced()) return logoutAndWipe();
    return setUnsynced(true);
  }, []);
  const openDay = (key, prefill) => setDay({ key, prefill });
  const goTo = (id) => { setTab(id); window.scrollTo(0, 0); };

  if (blocked) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
        <Ban className="size-10 text-bad" />
        <h1 className="text-xl font-bold">Доступ призупинено</h1>
        <p className="max-w-xs text-sm text-dim">Адміністратор заблокував цей акаунт. Ваші записи збережені. Щоб повернути доступ, зверніться до адміністратора.</p>
        <button type="button" className="btn btn-quiet mt-2" onClick={logoutAndWipe}>Вийти</button>
      </main>
    );
  }
  if (status === 'loading') return <Splash text={online ? undefined : 'Немає інтернету. Чекаю на зв’язок, щоб завантажити дані.'} />;
  if (status === 'denied') return <Splash text="База не дала доступу до вашого профілю. Оновіть сторінку або увійдіть ще раз."><button type="button" className="btn btn-quiet" onClick={logoutAndWipe}>Вийти</button></Splash>;
  if (status === 'missing' || !settings.userName) return <Onboarding user={user} today={today} onSave={actions.saveSettings} onLogout={logoutAndWipe} />;

  const showDev = tab === 'admin' && devOpen && isAdmin;
  const active = showDev || TABS.some((t) => t.id === tab) ? tab : 'settings';
  const highlighted = showDev ? 'settings' : active;
  const shared = { data, actions, today, month, setMonth, openDay, goTo };

  return (
    <div className="md:flex">
      <nav aria-label="Розділи" className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line p-4 md:flex">
        <div className="mb-6 flex items-center gap-3 px-2 pt-1">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent"><Coffee className="size-5" /></span>
          <span className="min-w-0"><b className="block leading-tight">BaristaFlow</b><span className="block truncate text-sm text-dim">{settings.userName}</span></span>
        </div>
        <div className="space-y-1">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-current={highlighted === t.id ? 'page' : undefined} onClick={() => goTo(t.id)} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${highlighted === t.id ? 'bg-accent text-on-accent' : 'text-dim hover:bg-surface hover:text-ink'}`}>
              <t.icon className="size-5" /> {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto w-full max-w-6xl min-w-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-28 sm:px-5 md:py-5">
        {!online && <p role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-warn/40 px-4 py-2.5 text-sm text-warn"><WifiOff className="size-4 shrink-0" /> Немає інтернету. Записи збережуться на пристрої й надішлються пізніше.</p>}
        <Suspense fallback={<p className="p-10 text-center text-dim">Завантажую…</p>}>
          {active === 'schedule' && <Schedule {...shared} season={look.season} />}
          {active === 'salary' && <Salary {...shared} />}
          {active === 'cash' && <Cash {...shared} />}
          {active === 'assistant' && <Assistant data={data} today={today} messages={messages} setMessages={setMessages} />}
          {active === 'settings' && <SettingsPage {...shared} user={user} look={look} onLook={(patch) => { setLook(patch); actions.saveSettings({ theme: look.theme, seasonOverride: look.choice, ...patch }); }} onLogout={logout} onDev={() => (devOpen && isAdmin ? goTo('admin') : setDevLogin(true))} />}
          {showDev && <Admin user={user} today={today} onExit={() => { setDevOpen(false); goTo('settings'); }} />}
        </Suspense>
      </main>

      <nav aria-label="Розділи" className="no-print fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={highlighted === t.id ? 'page' : undefined} onClick={() => goTo(t.id)} className={`flex min-h-13 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium ${highlighted === t.id ? 'text-accent-ink' : 'text-dim'}`}>
            <t.icon className="size-5" strokeWidth={highlighted === t.id ? 2.4 : 1.8} /> {t.label}
          </button>
        ))}
      </nav>

      {day && (
        <DayModal key={day.key} day={day.key} prefill={day.prefill} settings={settings} shifts={data.shifts} onClose={() => setDay(null)}
          onSave={(k, s) => { actions.saveShift(k, s); toast('Записано'); }}
          onReset={(k) => { actions.resetShift(k); toast('Запис стерто'); }} />
      )}
      {devLogin && <DevLogin user={user} isAdmin={isAdmin} onClose={() => setDevLogin(false)} onUnlock={() => { setDevLogin(false); setDevOpen(true); goTo('admin'); }} />}
      {unsynced && (
        <Sheet title="Є незбережені записи" onClose={() => setUnsynced(false)}>
          <p className="mb-5 text-sm">Частина записів ще не дійшла до сервера, бо немає зв'язку. Якщо вийти зараз, вони зникнуть.</p>
          <div className="space-y-2">
            <button type="button" className="btn btn-primary w-full" onClick={() => setUnsynced(false)}>Залишитися</button>
            <button type="button" className="btn btn-danger w-full" onClick={logoutAndWipe}>Вийти і втратити записи</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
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

  useEffect(() => {
    let stop = () => {};
    let live = true;
    appCheckReady.catch((err) => console.warn('App Check:', err.message)).then(() => {
      if (live) stop = onAuthStateChanged(auth, (next) => setUser(leaving.now ? undefined : next));
    });
    return () => { live = false; stop(); };
  }, []);

  return (
    <ToastProvider>
      <SeasonBackdrop season={look.season} />
      {user === undefined ? <Splash /> : user ? <Main key={user.uid} user={user} look={look} setLook={setLook} /> : <Auth />}
    </ToastProvider>
  );
}
