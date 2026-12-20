import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  collection,
} from 'firebase/firestore';
import {
  Calendar as CalendarIcon,
  BarChart3,
  Sparkles,
  Settings,
  Coffee,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Send,
  TrendingUp,
  Wallet,
  Clock,
  RefreshCw,
  LogOut,
  User,
  Coins,
  AlertCircle,
  Smartphone,
  ShieldCheck,
  Lock,
  Mail,
  Phone,
  Share,
  MoreVertical,
  Shield,
  Users,
  Ban,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

// --- Ініціалізація Firebase ---
const firebaseConfig = {
  apiKey: 'AIzaSyDN9A82W924F4eHSEqojdITysdpQfJlxHQ',
  authDomain: 'baristaflow-9183f.firebaseapp.com',
  projectId: 'baristaflow-9183f',
  storageBucket: 'baristaflow-9183f.firebasestorage.app',
  messagingSenderId: '828704929286',
  appId: '1:828704929286:web:31d465ec10397c6cef7587',
  measurementId: 'G-0J91VB9EKM',
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'barista-flow-app';

// Секретний код для входу в адмін-панель (змініть на свій за бажанням)
const ADMIN_SECRET_CODE = 'BF#Admin2026!';

// --- Допоміжні функції для дат ---
const UA_MONTHS = [
  'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
  'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень',
];

const UA_MONTHS_GEN = [
  'січня', 'лютого', 'березня', 'квітня', 'травня', 'червня',
  'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня',
];

const UA_WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatUAH(amount) {
  return new Intl.NumberFormat('uk-UA', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0)) + ' ₴';
}

function diffDays(dateA, dateB) {
  const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
  const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
  return Math.floor((utcB - utcA) / (1000 * 60 * 60 * 24));
}

// --- Розрахунок бонусу за правилами ---
function calculateBonus(revenue, settings) {
  const rev = Number(revenue) || 0;
  if (rev <= 0) return { percent: 0, bonus: 0 };
  if (settings.bonusMode === 'none') return { percent: 0, bonus: 0 };
  if (settings.bonusMode === 'single') {
    const p = Number(settings.singlePercent) || 0;
    return { percent: p, bonus: (rev * p) / 100 };
  }
  if (settings.bonusMode === 'ladder') {
    const tiers = Array.isArray(settings.bonusTiers) && settings.bonusTiers.length > 0
      ? [...settings.bonusTiers].sort((a, b) => (Number(a.min) || 0) - (Number(b.min) || 0))
      : [
          { min: 0, percent: 0 },
          { min: 30000, percent: 0.5 },
          { min: 40000, percent: 1 },
        ];
    let matchedPercent = 0;
    for (const tier of tiers) {
      if (rev >= (Number(tier.min) || 0)) {
        matchedPercent = Number(tier.percent) || 0;
      }
    }
    return { percent: matchedPercent, bonus: (rev * matchedPercent) / 100 };
  }
  const threshold = Number(settings.tierThreshold) || 0;
  if (settings.bonusMode === 'overThreshold') {
    if (rev <= threshold) return { percent: 0, bonus: 0 };
    const p = Number(settings.tierHighPercent) || 0;
    return { percent: p, bonus: ((rev - threshold) * p) / 100 };
  }
  const p = rev >= threshold ? Number(settings.tierHighPercent) || 0 : Number(settings.tierLowPercent) || 0;
  return { percent: p, bonus: (rev * p) / 100 };
}

function isWorkDayByPattern(date, anchorDateStr) {
  if (!anchorDateStr) return false;
  const anchor = parseDateKey(anchorDateStr);
  const diff = diffDays(anchor, date);
  const mod = ((diff % 4) + 4) % 4;
  return mod === 0 || mod === 1;
}

// --- Експоненційний відступ для запитів до Gemini API ---
async function callGeminiAPI(systemPrompt, contents, retries = 3) {
  const apiKey = '';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          systemInstruction: { parts: [{ text: systemPrompt }] },
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text;
      throw new Error('Порожня відповідь від АІ');
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((res) => setTimeout(res, 1000 * Math.pow(2, i)));
    }
  }
}

// --- Дефолтні налаштування ---
const DEFAULT_SETTINGS = {
  userName: '',
  age: '',
  phone: '',
  email: '',
  coffeeShopName: "Улюблена Кав'ярня",
  baseRate: 1330,
  bonusMode: 'ladder', // 'ladder' | 'tiered' | 'overThreshold' | 'single' | 'none'
  bonusTiers: [
    { min: 0, percent: 0 },
    { min: 30000, percent: 0.5 },
    { min: 40000, percent: 1 },
  ],
  singlePercent: 1,
  tierThreshold: 30000,
  tierLowPercent: 0,
  tierHighPercent: 0.5,
  workStartDate: toDateKey(new Date()),
  anchorDate: toDateKey(new Date()), // Перший з двох робочих днів циклу 2/2
  theme: 'dark', // 'dark' (еспресо-графіт) | 'light' (крем-лате)
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Стан даних
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [shifts, setShifts] = useState({});
  const [loadingData, setLoadingData] = useState(true);

  // Стан UI
  const [activeTab, setActiveTab] = useState('calendar'); // 'calendar' | 'stats' | 'ai' | 'settings' | 'admin'
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState(null);
  const [statsPeriod, setStatsPeriod] = useState('month'); // 'month' | 'halfYear' | 'year'
  const [showAutoFillModal, setShowAutoFillModal] = useState(false);
  const [showPwaModal, setShowPwaModal] = useState(false);
  const [toast, setToast] = useState(null);

  // Стан Адмін-панелі
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [adminCodeInput, setAdminCodeInput] = useState('');
  const [allUsersRegistry, setAllUsersRegistry] = useState([]);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminFilter, setAdminFilter] = useState('all'); // 'all' | 'active' | 'blocked'
  const [adminSort, setAdminSort] = useState('earned'); // 'earned' | 'revenue' | 'shifts' | 'name'
  const [selectedAdminUser, setSelectedAdminUser] = useState(null);
  const [isBlocked, setIsBlocked] = useState(false);

  // Стан авторизації (Вхід / Реєстрація)
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [onboardingName, setOnboardingName] = useState('');
  const [onboardingAge, setOnboardingAge] = useState('');
  const [onboardingPhone, setOnboardingPhone] = useState('');
  const [onboardingRate, setOnboardingRate] = useState('1330');
  const [onboardingAnchor, setOnboardingAnchor] = useState(toDateKey(new Date()));

  // Стан модального вікна зміни
  const [modalRevenue, setModalRevenue] = useState('');
  const [modalTips, setModalTips] = useState('');
  const [modalNote, setModalNote] = useState('');
  const [modalType, setModalType] = useState('work');
  const [modalCustomRate, setModalCustomRate] = useState('');

  // Стан АІ-чату
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'model',
      text: 'Привіт! Я твій АІ-помічник ☕ Запитуй про графік 2/2, найближчі вихідні, касу або підрахунок зарплати.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // --- Ініціалізація Auth ---
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      setLoadingData(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setLoadingData(false);
      }
    });
    return () => unsub();
  }, []);

  // --- Підписка на дані користувача з Firestore ---
  useEffect(() => {
    if (!user || !db) {
      setLoadingData(false);
      return;
    }
    setLoadingData(true);
    const settingsRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'settings');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          setSettings((prev) => ({ ...prev, ...snap.data() }));
        }
        setLoadingData(false);
      },
      (err) => {
        console.error('Settings snapshot error:', err);
        setLoadingData(false);
      }
    );

    const shiftsCol = collection(db, 'artifacts', appId, 'users', user.uid, 'shifts');
    const unsubShifts = onSnapshot(
      shiftsCol,
      (snap) => {
        const data = {};
        snap.forEach((docSnap) => {
          data[docSnap.id] = docSnap.data();
        });
        setShifts(data);
      },
      (err) => console.error('Shifts snapshot error:', err)
    );

    // Перевірка статусу блокування поточного користувача
    const myRegistryRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', user.uid);
    const unsubMyRegistry = onSnapshot(
      myRegistryRef,
      (snap) => {
        if (snap.exists()) {
          setIsBlocked(Boolean(snap.data().blocked));
        }
      },
      (err) => console.error('Registry status error:', err)
    );

    return () => {
      unsubSettings();
      unsubShifts();
      unsubMyRegistry();
    };
  }, [user]);

  // --- Підписка на список усіх акаунтів для Адмін-панелі ---
  useEffect(() => {
    if (!isAdmin || !db) return;
    const usersCol = collection(db, 'artifacts', appId, 'public', 'data', 'users');
    const unsub = onSnapshot(
      usersCol,
      (snap) => {
        const list = [];
        snap.forEach((docSnap) => {
          list.push({ uid: docSnap.id, ...docSnap.data() });
        });
        list.sort((a, b) => (b.totalEarned || 0) - (a.totalEarned || 0));
        setAllUsersRegistry(list);
      },
      (err) => console.error('Admin users snapshot error:', err)
    );
    return () => unsub();
  }, [isAdmin]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  // --- Обробка входу та реєстрації ---
  const handleEmailAuth = async (e) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPassword.trim()) {
      showToast('Заповни email та пароль', 'error');
      return;
    }
    if (authPassword.length < 6) {
      showToast('Пароль має містити щонайменше 6 символів', 'error');
      return;
    }

    if (authMode === 'register') {
      if (!onboardingName.trim()) {
        showToast("Вкажи своє ім'я", 'error');
        return;
      }
      if (onboardingPhone.trim() && onboardingPhone.replace(/\D/g, '').length < 9) {
        showToast('Перевір формат номера телефону', 'error');
        return;
      }
    }

    setAuthLoading(true);
    try {
      if (!auth) {
        throw new Error('Firebase Auth не підключено');
      }
      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        const newProfile = {
          ...DEFAULT_SETTINGS,
          userName: onboardingName.trim(),
          age: onboardingAge ? Number(onboardingAge) : '',
          phone: onboardingPhone.trim(),
          email: authEmail.trim(),
          baseRate: Number(onboardingRate) || 1330,
          anchorDate: onboardingAnchor || toDateKey(new Date()),
        };
        if (db) {
          const ref = doc(db, 'artifacts', appId, 'users', cred.user.uid, 'profile', 'settings');
          await setDoc(ref, newProfile, { merge: true });
        }
        setSettings(newProfile);
        showToast(`Акаунт створено! Вітаємо, ${newProfile.userName} ☕`);
      } else {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        showToast('Успішний вхід! ☕');
      }
    } catch (err) {
      let msg = 'Помилка авторизації. Перевір дані.';
      if (err.code === 'auth/email-already-in-use') msg = 'Цей email вже зареєстрований';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        msg = 'Невірний email або пароль';
      }
      if (err.code === 'auth/weak-password') msg = 'Пароль занадто слабкий (мінімум 6 символів)';
      showToast(msg, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      setSettings(DEFAULT_SETTINGS);
      setShifts({});
      setAuthEmail('');
      setAuthPassword('');
      showToast('Ви вийшли з акаунту');
    } catch (err) {
      showToast('Помилка при виході', 'error');
    }
  };

  // --- Функції збереження в хмару ---
  const saveSettings = async (newSettings) => {
    setSettings(newSettings);
    if (!user || !db) return;
    try {
      const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'settings');
      await setDoc(ref, newSettings, { merge: true });
    } catch (err) {
      console.error('Save settings error:', err);
      showToast('Помилка збереження налаштувань', 'error');
    }
  };

  const saveShift = async (dateKey, shiftData) => {
    setShifts((prev) => ({ ...prev, [dateKey]: shiftData }));
    if (!user || !db) return;
    try {
      const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'shifts', dateKey);
      await setDoc(ref, shiftData);
    } catch (err) {
      console.error('Save shift error:', err);
      showToast('Помилка збереження зміни', 'error');
    }
  };

  // --- Логіка визначення статусу дня ---
  const getDayInfo = (date, isCurrentMonth = true) => {
    const key = toDateKey(date);
    const shift = shifts[key] || null;
    const patternWork = isWorkDayByPattern(date, settings.anchorDate);
    const effectiveType = shift?.type || (patternWork ? 'work' : 'off');
    const isWorking = effectiveType === 'work' || effectiveType === 'extra';
    const revenue = Number(shift?.revenue) || 0;
    const tips = Number(shift?.tips) || 0;
    const rate =
      shift?.customRate !== undefined && shift?.customRate !== ''
        ? Number(shift.customRate)
        : Number(settings.baseRate) || 0;
    const { percent, bonus } = isWorking ? calculateBonus(revenue, settings) : { percent: 0, bonus: 0 };
    const total = isWorking ? rate + bonus + tips : 0;
    return {
      key,
      date,
      isCurrentMonth,
      effectiveType,
      isWorking,
      revenue,
      hasRevenue: revenue > 0,
      tips,
      rate,
      percent,
      bonus,
      total,
      note: shift?.note || '',
    };
  };

  // --- Генерація днів календаря ---
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startWeekday = (firstDay.getDay() + 6) % 7; // 0 = Пн
    const days = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      days.push(getDayInfo(d, false));
    }
    for (let dNum = 1; dNum <= lastDay.getDate(); dNum++) {
      const d = new Date(year, month, dNum);
      days.push(getDayInfo(d, true));
    }
    while (days.length % 7 !== 0) {
      const nextIdx = days.length - startWeekday - lastDay.getDate() + 1;
      const d = new Date(year, month + 1, nextIdx);
      days.push(getDayInfo(d, false));
    }
    return days;
  }, [currentMonth, shifts, settings]);

  // --- Підрахунок статистики ---
  const statsData = useMemo(() => {
    const now = new Date();
    let startDate;
    let endDate;
    if (statsPeriod === 'month') {
      startDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
      endDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    } else if (statsPeriod === 'halfYear') {
      startDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else {
      startDate = new Date(now.getFullYear(), 0, 1);
      endDate = new Date(now.getFullYear(), 11, 31);
    }

    let totalEarned = 0;
    let totalBonus = 0;
    let totalRevenue = 0;
    let totalBase = 0;
    let totalTips = 0;
    let workedShifts = 0;
    const detailedList = [];
    const monthlyMap = {};

    const cursor = new Date(startDate);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    const workStart = settings.workStartDate ? parseDateKey(settings.workStartDate) : null;
    while (cursor <= endDate) {
      const info = getDayInfo(new Date(cursor), true);
      const isPastOrToday = cursor <= todayEnd;
      const isBeforeStart = workStart ? cursor < workStart : false;
      if (!isBeforeStart && info.isWorking && (info.hasRevenue || info.tips > 0 || isPastOrToday)) {
        workedShifts += 1;
        totalBase += info.rate;
        totalBonus += info.bonus;
        totalRevenue += info.revenue;
        totalTips += info.tips;
        totalEarned += info.total;
        detailedList.push(info);

        const mKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
        if (!monthlyMap[mKey]) {
          monthlyMap[mKey] = {
            name: statsPeriod === 'month' ? `${cursor.getDate()}` : UA_MONTHS[cursor.getMonth()].slice(0, 3),
            base: 0,
            bonus: 0,
            tips: 0,
          };
        }
        if (statsPeriod !== 'month') {
          monthlyMap[mKey].base += info.rate;
          monthlyMap[mKey].bonus += info.bonus;
          monthlyMap[mKey].tips += info.tips;
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    const chartData =
      statsPeriod === 'month'
        ? detailedList.map((d) => ({
            name: `${d.date.getDate()}`,
            base: Math.round(d.rate),
            bonus: Math.round(d.bonus),
            tips: Math.round(d.tips),
          }))
        : Object.values(monthlyMap).map((m) => ({
            ...m,
            base: Math.round(m.base),
            bonus: Math.round(m.bonus),
            tips: Math.round(m.tips),
          }));

    detailedList.sort((a, b) => b.date - a.date);

    return {
      totalEarned,
      totalBonus,
      totalRevenue,
      totalBase,
      totalTips,
      workedShifts,
      avgPerShift: workedShifts > 0 ? totalEarned / workedShifts : 0,
      chartData,
      detailedList,
    };
  }, [statsPeriod, currentMonth, shifts, settings]);

  // --- Синхронізація зведеної статистики в реєстр для Адмін-панелі ---
  useEffect(() => {
    if (!user || !db || !settings.userName) return;
    const syncRegistry = async () => {
      try {
        const ref = doc(db, 'artifacts', appId, 'public', 'data', 'users', user.uid);
        await setDoc(
          ref,
          {
            userName: settings.userName,
            email: settings.email || user.email || '',
            phone: settings.phone || '',
            age: settings.age || '',
            coffeeShopName: settings.coffeeShopName || '',
            baseRate: Number(settings.baseRate) || 1330,
            workedShifts: statsData.workedShifts,
            totalRevenue: Math.round(statsData.totalRevenue),
            totalEarned: Math.round(statsData.totalEarned),
            totalTips: Math.round(statsData.totalTips),
            lastActive: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Sync registry error:', err);
      }
    };
    syncRegistry();
  }, [user, settings, statsData.workedShifts, statsData.totalEarned, statsData.totalRevenue, statsData.totalTips]);

  // --- Вхід в Адмін-панель ---
  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (adminCodeInput.trim() === ADMIN_SECRET_CODE) {
      setIsAdmin(true);
      setShowAdminLoginModal(false);
      setAdminCodeInput('');
      setActiveTab('admin');
      showToast('Вітаємо в Адмін-панелі! 🛡️');
    } else {
      showToast('Невірний секретний код адміна', 'error');
    }
  };

  // --- Блокування / розблокування акаунту ---
  const toggleBlockUser = async (targetUid, currentBlocked) => {
    if (!db) return;
    try {
      const ref = doc(db, 'artifacts', appId, 'public', 'data', 'users', targetUid);
      await setDoc(ref, { blocked: !currentBlocked }, { merge: true });
      if (selectedAdminUser?.uid === targetUid) {
        setSelectedAdminUser((prev) => (prev ? { ...prev, blocked: !currentBlocked } : null));
      }
      showToast(!currentBlocked ? 'Акаунт заблоковано' : 'Акаунт розблоковано');
    } catch (err) {
      showToast('Не вдалося змінити статус акаунту', 'error');
    }
  };

  // --- Експорт CSV для адміна ---
  const handleExportAdminCSV = () => {
    const headers = ['Імʼя', 'Email', 'Телефон', 'Вік', 'Кавʼярня', 'Ставка', 'Змін', 'Каса', 'Чайові', 'Зароблено', 'Статус'];
    const rows = allUsersRegistry.map((u) => [
      u.userName || '',
      u.email || '',
      u.phone || '',
      u.age || '',
      u.coffeeShopName || '',
      u.baseRate || 0,
      u.workedShifts || 0,
      u.totalRevenue || 0,
      u.totalTips || 0,
      u.totalEarned || 0,
      u.blocked ? 'Заблоковано' : 'Активний',
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baristaflow-users-${toDateKey(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Таблицю експортовано в CSV!');
  };

  // --- Модальне вікно дня ---
  const openDayModal = (dayInfo) => {
    const existing = shifts[dayInfo.key];
    setSelectedDayKey(dayInfo.key);
    setModalType(dayInfo.effectiveType);
    setModalRevenue(existing?.revenue ? String(existing.revenue) : '');
    setModalTips(existing?.tips ? String(existing.tips) : '');
    setModalNote(existing?.note || '');
    setModalCustomRate(
      existing?.customRate !== undefined && existing?.customRate !== ''
        ? String(existing.customRate)
        : ''
    );
  };

  const handleSaveDayModal = async () => {
    if (!selectedDayKey) return;
    await saveShift(selectedDayKey, {
      type: modalType,
      revenue: Number(modalRevenue) || 0,
      tips: Number(modalTips) || 0,
      note: modalNote.trim(),
      customRate: modalCustomRate !== '' ? Number(modalCustomRate) : '',
    });
    setSelectedDayKey(null);
    showToast('Дані за день збережено ☕');
  };

  // --- Відправка повідомлення до АІ-помічника ---
  const handleSendChat = async (presetText) => {
    const text = (presetText ?? chatInput).trim();
    if (!text || chatLoading) return;
    setChatInput('');
    const newMessages = [...chatMessages, { role: 'user', text }];
    setChatMessages(newMessages);
    setChatLoading(true);

    const today = new Date();
    const systemPrompt = `Ти — дружній, турботливий та розумний АІ-помічник для баристи на ім'я ${settings.userName || 'подруга'}${settings.age ? ` (${settings.age} р.)` : ''}, яка працює у кав'ярні «${settings.coffeeShopName}» за графіком 2 через 2.
Відповідай ВИКЛЮЧНО українською мовою, лаконічно, тепло і з точними підрахунками (можеш використовувати доречні емодзі кави ☕, грошей 💰, календаря 📅).

Актуальні дані користувача на ${toDateKey(today)}:
- Базова ставка за зміну: ${settings.baseRate} грн.
- Правило бонусу: ${
      settings.bonusMode === 'single'
        ? `${settings.singlePercent}% від каси`
        : `${settings.tierLowPercent}% до ${settings.tierThreshold} грн каси та ${settings.tierHighPercent}% від ${settings.tierThreshold} грн`
    }.
- Статистика за обраний період (${statsPeriod}):
  * Відпрацьовано змін: ${statsData.workedShifts}
  * Загальна каса: ${Math.round(statsData.totalRevenue)} грн
  * Ставка разом: ${Math.round(statsData.totalBase)} грн
  * Бонус від каси: ${Math.round(statsData.totalBonus)} грн
  * Чайові: ${Math.round(statsData.totalTips)} грн
  * Всього зароблено: ${Math.round(statsData.totalEarned)} грн.`;

    try {
      const contents = newMessages.map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      }));
      const reply = await callGeminiAPI(systemPrompt, contents);
      setChatMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      // Локальний розумний fallback, щоб помічник завжди працював без помилки HTTP 401
      const q = text.toLowerCase();
      let localReply = '';
      if (q.includes('зароб') || q.includes('зп') || q.includes('зарплат') || q.includes('скільки')) {
        localReply =
          `За обраний період (${statsPeriod === 'month' ? UA_MONTHS[currentMonth.getMonth()] : statsPeriod}):\n` +
          `• Відпрацьовано змін: **${statsData.workedShifts}**\n` +
          `• Базова ставка: **${formatUAH(statsData.totalBase)}**\n` +
          `• Бонус від каси (${formatUAH(statsData.totalRevenue)}): **${formatUAH(statsData.totalBonus)}**\n` +
          `• Чайові: **${formatUAH(statsData.totalTips)}**\n` +
          `• **Всього зароблено: ${formatUAH(statsData.totalEarned)}** ☕`;
      } else if (q.includes('вихідн') || q.includes('графік')) {
        const nextOff = [];
        const probe = new Date(today);
        for (let i = 0; i < 14 && nextOff.length < 4; i++) {
          const info = getDayInfo(new Date(probe), true);
          if (!info.isWorking) {
            nextOff.push(`${probe.getDate()} ${UA_MONTHS_GEN[probe.getMonth()]}`);
          }
          probe.setDate(probe.getDate() + 1);
        }
        localReply = `Твої найближчі вихідні за графіком 2/2: 📅\n• ${nextOff.join('\n• ')}`;
      } else if (q.includes('30') || q.includes('40') || q.includes('каси') || q.includes('бонус')) {
        localReply =
          `За твоїми поточними правилами бонусу:\n` +
          `• До **30 000 ₴** — ставка без %\n` +
          `• Від **30 000 ₴** — **0.5%** (наприклад, з 35 000 ₴ це **175 ₴**)\n` +
          `• Від **40 000 ₴** — **1%** (наприклад, з 45 000 ₴ це **450 ₴**)\n` +
          `Зараз твоя загальна каса за період: **${formatUAH(statsData.totalRevenue)}**.`;
      } else {
        localReply =
          `Я на звʼязку! Ось коротка зводка по твоїх даних:\n` +
          `• Змін: **${statsData.workedShifts}**\n` +
          `• Каса: **${formatUAH(statsData.totalRevenue)}**\n` +
          `• Зароблено всього: **${formatUAH(statsData.totalEarned)}**\n\n` +
          `Запитай мене про **зарплату**, **найближчі вихідні** або **бонус від каси** ☕`;
      }
      setChatMessages((prev) => [...prev, { role: 'model', text: localReply }]);
    } finally {
      setChatLoading(false);
    }
  };

  const isDark = settings.theme !== 'light';

  // --- Кольори теми ---
  const themeClasses = {
    bg: isDark ? 'bg-[#121110] text-[#ede7e1]' : 'bg-[#f8f5f0] text-[#2a221d]',
    sidebar: isDark ? 'bg-[#181614] border-[#2c2723]' : 'bg-[#ffffff] border-[#e8dfd5]',
    card: isDark
      ? 'bg-[#1c1a17]/95 border-[#302b26] shadow-sm'
      : 'bg-white border-[#e8dfd5] shadow-sm',
    cardMuted: isDark ? 'bg-[#161412] border-[#2a2520]' : 'bg-[#f2ece4] border-[#e3d8cb]',
    textMuted: isDark ? 'text-[#a3968a]' : 'text-[#7b6b5e]',
    accentBg: 'bg-gradient-to-r from-[#c07a45] to-[#d99559] text-white',
    input: isDark
      ? 'bg-[#141210] border-[#38322c] text-[#ede7e1] placeholder-[#73685e] focus:border-[#c9874e]'
      : 'bg-[#fcfaf7] border-[#d9cec1] text-[#2a221d] placeholder-[#9c8c7e] focus:border-[#b8733b]',
  };

  // --- Екран завантаження ---
  if (loadingData || !authReady) {
    return (
      <div className="min-h-screen bg-[#121110] flex flex-col items-center justify-center text-[#ede7e1] p-4">
        <Coffee className="w-12 h-12 text-[#c9874e] animate-bounce mb-4" />
        <p className="text-lg font-medium tracking-wide">Заварюємо BaristaFlow...</p>
      </div>
    );
  }

  // --- Екран входу / реєстрації ---
  if (!settings.userName) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${themeClasses.bg}`}>
        <div className={`w-full max-w-md rounded-3xl border p-6 sm:p-8 shadow-2xl ${themeClasses.card}`}>
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#c07a45] to-[#8c5228] flex items-center justify-center shadow-lg mb-4">
              <Coffee className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">BaristaFlow</h1>
            <p className={`text-sm mt-1 ${themeClasses.textMuted}`}>
              Графік 2/2, каса та зарплата з АІ-помічником
            </p>
          </div>

          <div className={`grid grid-cols-2 p-1 rounded-2xl border mb-5 ${themeClasses.cardMuted}`}>
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`py-2 rounded-xl text-sm font-medium transition ${
                authMode === 'login' ? 'bg-[#c07a45] text-white shadow' : themeClasses.textMuted
              }`}
            >
              Вхід
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`py-2 rounded-xl text-sm font-medium transition ${
                authMode === 'register' ? 'bg-[#c07a45] text-white shadow' : themeClasses.textMuted
              }`}
            >
              Реєстрація
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Email (логін)</label>
              <div className="relative">
                <Mail className={`w-4 h-4 absolute left-3.5 top-3.5 ${themeClasses.textMuted}`} />
                <input
                  type="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="barista@example.com"
                  className={`w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm outline-none transition ${themeClasses.input}`}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Пароль</label>
              <div className="relative">
                <Lock className={`w-4 h-4 absolute left-3.5 top-3.5 ${themeClasses.textMuted}`} />
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Мінімум 6 символів"
                  className={`w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm outline-none transition ${themeClasses.input}`}
                  required
                />
              </div>
            </div>

            {authMode === 'register' && (
              <>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium mb-1">Ім'я</label>
                    <input
                      type="text"
                      value={onboardingName}
                      onChange={(e) => setOnboardingName(e.target.value)}
                      placeholder="Наприклад, Аня"
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${themeClasses.input}`}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Вік</label>
                    <input
                      type="number"
                      min="14"
                      max="99"
                      value={onboardingAge}
                      onChange={(e) => setOnboardingAge(e.target.value)}
                      placeholder="20"
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none transition ${themeClasses.input}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Номер телефону</label>
                  <div className="relative">
                    <Phone className={`w-4 h-4 absolute left-3.5 top-3.5 ${themeClasses.textMuted}`} />
                    <input
                      type="tel"
                      value={onboardingPhone}
                      onChange={(e) => setOnboardingPhone(e.target.value)}
                      placeholder="+380 XX XXX XX XX"
                      className={`w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm outline-none transition ${themeClasses.input}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium mb-1">Ставка (₴ / зміна)</label>
                    <input
                      type="number"
                      value={onboardingRate}
                      onChange={(e) => setOnboardingRate(e.target.value)}
                      placeholder="1330"
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${themeClasses.input}`}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">1-й робочий день</label>
                    <input
                      type="date"
                      value={onboardingAnchor}
                      onChange={(e) => setOnboardingAnchor(e.target.value)}
                      className={`w-full rounded-xl border px-2.5 py-2.5 text-sm outline-none transition ${themeClasses.input}`}
                      required
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className={`w-full py-3 rounded-xl font-semibold shadow-lg hover:opacity-95 active:scale-[0.99] transition mt-2 disabled:opacity-60 ${themeClasses.accentBg}`}
            >
              {authLoading
                ? 'Зачекайте...'
                : authMode === 'register'
                ? 'Створити акаунт ☕'
                : 'Увійти в BaristaFlow'}
            </button>
          </form>

          <div className={`mt-5 pt-4 border-t text-center ${isDark ? 'border-[#2c2723]' : 'border-[#e8dfd5]'}`}>
            <p className={`text-[11px] flex items-center justify-center gap-1.5 ${themeClasses.textMuted}`}>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Особисті дані надійно ізольовані за вашим акаунтом
            </p>
          </div>
        </div>
      </div>
    );
  }

  // --- Якщо акаунт заблоковано адміністратором ---
  if (isBlocked && !isAdmin) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${themeClasses.bg}`}>
        <div className={`w-full max-w-sm rounded-3xl border p-6 text-center shadow-2xl ${themeClasses.card}`}>
          <div className="w-16 h-16 rounded-2xl bg-red-500/15 flex items-center justify-center mx-auto mb-4">
            <Ban className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">Акаунт заблоковано</h2>
          <p className={`text-sm mb-6 ${themeClasses.textMuted}`}>
            Доступ до цього профілю тимчасово обмежено адміністратором. Зверніться до власника системи.
          </p>
          <button
            onClick={handleLogout}
            className="w-full py-2.5 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-500 transition"
          >
            Вийти
          </button>
        </div>
      </div>
    );
  }

  // --- Попередній розрахунок у модальному вікні ---
  const previewRate =
    modalCustomRate !== '' ? Number(modalCustomRate) : Number(settings.baseRate) || 0;
  const previewBonusObj = calculateBonus(modalRevenue, settings);
  const previewTips = Number(modalTips) || 0;
  const previewTotal =
    modalType === 'work' || modalType === 'extra'
      ? previewRate + previewBonusObj.bonus + previewTips
      : 0;

  return (
    <div className={`min-h-screen transition-colors duration-300 flex ${themeClasses.bg}`}>
      {/* Toast-сповіщення */}
      {toast && (
        <div className="fixed top-4 right-4 z-50">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-red-600 text-white border-red-500'
                : 'bg-[#c07a45] text-white border-[#a86634]'
            }`}
          >
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <Check className="w-4 h-4" />}
            {toast.message}
          </div>
        </div>
      )}

      {/* Бічна панель для ПК */}
      <aside className={`hidden md:flex flex-col w-64 border-r shrink-0 sticky top-0 h-screen p-4 ${themeClasses.sidebar}`}>
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#c07a45] to-[#8c5228] flex items-center justify-center shadow-md">
            <Coffee className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight">BaristaFlow</h1>
            <p className={`text-xs truncate max-w-[140px] ${themeClasses.textMuted}`}>
              {settings.userName}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5">
          {[
            { id: 'calendar', label: 'Календар', icon: CalendarIcon },
            { id: 'stats', label: 'Статистика', icon: BarChart3 },
            { id: 'ai', label: 'АІ-помічник', icon: Sparkles },
            { id: 'settings', label: 'Налаштування', icon: Settings },
            ...(isAdmin ? [{ id: 'admin', label: 'Адмін-панель', icon: Shield }] : []),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                activeTab === tab.id
                  ? 'bg-[#c07a45] text-white shadow-sm'
                  : `${themeClasses.textMuted} hover:bg-[#c07a45]/10`
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </nav>

        <div className={`pt-4 border-t space-y-2 ${isDark ? 'border-[#2c2723]' : 'border-[#e8dfd5]'}`}>
          <button
            onClick={() => setShowPwaModal(true)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium border transition ${themeClasses.cardMuted}`}
          >
            <Smartphone className="w-4 h-4 text-[#c9874e]" />
            Встановити на телефон
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => saveSettings({ ...settings, theme: isDark ? 'light' : 'dark' })}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl border text-xs font-medium transition ${themeClasses.cardMuted}`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-[#8c5228]" />}
              {isDark ? 'Світла' : 'Темна'}
            </button>
            <button
              onClick={handleLogout}
              className={`p-2 rounded-xl border text-red-400 hover:bg-red-500/10 transition ${themeClasses.cardMuted}`}
              title="Вийти"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Права частина (Контент) */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-8">
        <header
          className={`md:hidden sticky top-0 z-30 border-b backdrop-blur-lg ${
            isDark ? 'bg-[#121110]/90 border-[#2c2723]' : 'bg-[#f8f5f0]/90 border-[#e8dfd5]'
          }`}
        >
          <div className="px-4 h-14 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#c07a45] to-[#8c5228] flex items-center justify-center">
                <Coffee className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-sm">BaristaFlow</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowPwaModal(true)}
                className={`p-2 rounded-lg border ${themeClasses.cardMuted}`}
                title="Як встановити на телефон"
              >
                <Smartphone className="w-4 h-4 text-[#c9874e]" />
              </button>
              <button
                onClick={() => saveSettings({ ...settings, theme: isDark ? 'light' : 'dark' })}
                className={`p-2 rounded-lg border ${themeClasses.cardMuted}`}
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#8c5228]" />}
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-5xl w-full mx-auto px-4 py-5 space-y-5">
          {/* ================= Вкладка 1: КАЛЕНДАР ================= */}
          {activeTab === 'calendar' && (
            <div className={`rounded-3xl border p-4 sm:p-6 ${themeClasses.card}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      setCurrentMonth(
                        new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
                      )
                    }
                    className={`p-2 rounded-xl border transition hover:border-[#c9874e] ${themeClasses.cardMuted}`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="text-lg sm:text-xl font-bold min-w-[155px] text-center">
                    {UA_MONTHS[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                  </h2>
                  <button
                    onClick={() =>
                      setCurrentMonth(
                        new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
                      )
                    }
                    className={`p-2 rounded-xl border transition hover:border-[#c9874e] ${themeClasses.cardMuted}`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => setShowAutoFillModal(true)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition hover:opacity-95 ${themeClasses.accentBg}`}
                >
                  <RefreshCw className="w-4 h-4" />
                  Графік 2/2
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
                {UA_WEEKDAYS.map((wd) => (
                  <div
                    key={wd}
                    className={`text-center text-xs font-semibold py-1 ${themeClasses.textMuted}`}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {calendarDays.map((dayInfo) => {
                  const isToday = dayInfo.key === toDateKey(new Date());
                  let cellStyle = themeClasses.cardMuted;

                  if (dayInfo.isCurrentMonth) {
                    if (dayInfo.effectiveType === 'extra') {
                      cellStyle = isDark
                        ? 'bg-[#282230] border-[#524366] text-[#e5ddf0]'
                        : 'bg-[#f4effa] border-[#cbbce0] text-[#352647]';
                    } else if (dayInfo.hasRevenue) {
                      cellStyle = isDark
                        ? 'bg-[#1d2a24] border-[#385748] text-[#dcebe3]'
                        : 'bg-[#edf7f2] border-[#b7dcc9] text-[#1d3b2e]';
                    } else if (dayInfo.effectiveType === 'work') {
                      cellStyle = isDark
                        ? 'bg-[#292119] border-[#5c432d] text-[#f0e3d5]'
                        : 'bg-[#fbf3eb] border-[#e2c6aa] text-[#4a321e]';
                    } else {
                      cellStyle = isDark
                        ? 'bg-[#151311] border-[#231f1c] text-[#756b62]'
                        : 'bg-[#f6f2ec] border-[#e6ddd2] text-[#8f8072]';
                    }
                  } else {
                    cellStyle = 'opacity-25 border-transparent';
                  }

                  return (
                    <button
                      key={dayInfo.key}
                      onClick={() => openDayModal(dayInfo)}
                      className={`relative min-h-[68px] sm:min-h-[84px] p-1.5 sm:p-2 rounded-2xl border flex flex-col items-start justify-between text-left transition hover:scale-[1.02] active:scale-[0.98] ${cellStyle} ${
                        isToday ? 'ring-2 ring-[#c9874e]' : ''
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className={`text-xs sm:text-sm font-bold ${isToday ? 'text-[#c9874e]' : ''}`}>
                          {dayInfo.date.getDate()}
                        </span>
                        {dayInfo.effectiveType === 'extra' && (
                          <span className="text-[10px] px-1 rounded bg-purple-400/20 text-purple-300 font-bold">
                            +
                          </span>
                        )}
                      </div>

                      {dayInfo.isCurrentMonth && dayInfo.isWorking && (
                        <div className="w-full">
                          {dayInfo.hasRevenue ? (
                            <>
                              <div className="text-[10px] sm:text-xs font-bold text-emerald-500 truncate">
                                {Math.round(dayInfo.total)} ₴
                              </div>
                              <div className={`hidden sm:block text-[10px] truncate ${themeClasses.textMuted}`}>
                                Каса: {Math.round(dayInfo.revenue)}
                              </div>
                            </>
                          ) : (
                            <span className="text-[10px] sm:text-xs opacity-75">Зміна</span>
                          )}
                        </div>
                      )}
                      {dayInfo.isCurrentMonth && !dayInfo.isWorking && (
                        <span className="text-[10px] opacity-55">Вих</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className={`flex flex-wrap items-center gap-4 mt-5 pt-4 border-t text-xs ${isDark ? 'border-[#2c2723]' : 'border-[#e8dfd5]'}`}>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#c9874e]/80" />
                  <span>Робоча зміна (2/2)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  <span>Зміна з касою</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-purple-400/80" />
                  <span>Заміна / дод.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-stone-500/30 border border-stone-500/40" />
                  <span>Вихідний</span>
                </div>
              </div>
            </div>
          )}

          {/* ================= Вкладка 2: СТАТИСТИКА ================= */}
          {activeTab === 'stats' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-amber-500" />
                  Статистика та прибуток
                </h2>
                <div className={`inline-flex p-1 rounded-2xl border ${themeClasses.card}`}>
                  {[
                    { id: 'month', label: 'Місяць' },
                    { id: 'halfYear', label: 'Пів року' },
                    { id: 'year', label: 'Рік' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setStatsPeriod(p.id)}
                      className={`px-4 py-1.5 rounded-xl text-sm font-medium transition ${
                        statsPeriod === p.id ? 'bg-amber-600 text-white shadow' : themeClasses.textMuted
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                  <div className="flex items-center gap-2 text-xs mb-2 text-amber-500 font-medium">
                    <Wallet className="w-4 h-4" /> Зароблено всього
                  </div>
                  <p className="text-2xl font-bold">{formatUAH(statsData.totalEarned)}</p>
                  <p className={`text-xs mt-1 ${themeClasses.textMuted}`}>
                    За всі {statsData.workedShifts} змін (Ставка + % + Чайові)
                  </p>
                </div>

                <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                  <div className="flex items-center gap-2 text-xs mb-2 text-emerald-500 font-medium">
                    <TrendingUp className="w-4 h-4" /> Бонус від каси
                  </div>
                  <p className="text-2xl font-bold">{formatUAH(statsData.totalBonus)}</p>
                  <p className={`text-xs mt-1 ${themeClasses.textMuted}`}>
                    З каси {formatUAH(statsData.totalRevenue)}
                  </p>
                </div>

                <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                  <div className="flex items-center gap-2 text-xs mb-2 text-sky-500 font-medium">
                    <Clock className="w-4 h-4" /> Базова ставка
                  </div>
                  <p className="text-2xl font-bold">{formatUAH(statsData.totalBase)}</p>
                  <p className={`text-xs mt-1 ${themeClasses.textMuted}`}>
                    За {statsData.workedShifts} змін
                  </p>
                </div>

                <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                  <div className="flex items-center gap-2 text-xs mb-2 text-purple-500 font-medium">
                    <Coins className="w-4 h-4" /> Чайові
                  </div>
                  <p className="text-2xl font-bold">{formatUAH(statsData.totalTips)}</p>
                  <p className={`text-xs mt-1 ${themeClasses.textMuted}`}>
                    Приємний бонус ☕
                  </p>
                </div>
              </div>

              <div className={`rounded-3xl border p-4 sm:p-6 ${themeClasses.card}`}>
                <h3 className="font-bold mb-4">Динаміка заробітку (Ставка + Бонус + Чайові)</h3>
                {statsData.chartData.length > 0 ? (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statsData.chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#33241c' : '#e6d7c8'} />
                        <XAxis dataKey="name" stroke={isDark ? '#b59e8d' : '#7a6150'} fontSize={12} />
                        <YAxis stroke={isDark ? '#b59e8d' : '#7a6150'} fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#211813' : '#fff',
                            borderColor: isDark ? '#3d2c22' : '#e6d7c8',
                            borderRadius: '12px',
                          }}
                        />
                        <Legend />
                        <Bar dataKey="base" name="Ставка" stackId="a" fill="#d97706" radius={[0, 0, 4, 4]} />
                        <Bar dataKey="bonus" name="Бонус (%)" stackId="a" fill="#10b981" />
                        <Bar dataKey="tips" name="Чайові" stackId="a" fill="#a855f7" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className={`text-sm py-12 text-center ${themeClasses.textMuted}`}>
                    За цей період ще немає записаних змін.
                  </p>
                )}
              </div>

              <div className={`rounded-3xl border overflow-hidden ${themeClasses.card}`}>
                <div className="p-4 sm:p-6 border-b border-inherit">
                  <h3 className="font-bold">Деталі відпрацьованих змін</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className={themeClasses.cardMuted}>
                      <tr>
                        <th className="px-4 py-3 font-medium">Дата</th>
                        <th className="px-4 py-3 font-medium">Каса</th>
                        <th className="px-4 py-3 font-medium">% бонус</th>
                        <th className="px-4 py-3 font-medium">Чайові</th>
                        <th className="px-4 py-3 font-medium text-right">Разом</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDark ? 'divide-[#2e2119]' : 'divide-[#ebe0d5]'}`}>
                      {statsData.detailedList.slice(0, 30).map((item) => (
                        <tr
                          key={item.key}
                          onClick={() => openDayModal(item)}
                          className="hover:bg-amber-500/5 cursor-pointer transition"
                        >
                          <td className="px-4 py-3 font-medium">
                            {item.date.getDate()} {UA_MONTHS_GEN[item.date.getMonth()]}
                            {item.note && (
                              <span className={`block text-xs font-normal ${themeClasses.textMuted}`}>
                                {item.note}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">{item.revenue > 0 ? formatUAH(item.revenue) : '—'}</td>
                          <td className="px-4 py-3 text-emerald-500">
                            {item.bonus > 0 ? `+${formatUAH(item.bonus)} (${item.percent}%)` : '—'}
                          </td>
                          <td className="px-4 py-3 text-purple-400">
                            {item.tips > 0 ? formatUAH(item.tips) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-amber-500">
                            {formatUAH(item.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= Вкладка 3: АІ-ПОМІЧНИК ================= */}
          {activeTab === 'ai' && (
            <div className={`rounded-3xl border flex flex-col h-[70vh] overflow-hidden ${themeClasses.card}`}>
              <div className={`p-4 border-b flex items-center gap-3 ${isDark ? 'border-[#33241c]' : 'border-[#e6d7c8]'}`}>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="font-bold">АІ-помічник баристи</h2>
                  <p className={`text-xs ${themeClasses.textMuted}`}>Знає твій графік, касу та зарплату</p>
                </div>
              </div>

              <div className="px-4 pt-3 flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {[
                  'Скільки я вже заробила цього місяця?',
                  'Які мої найближчі вихідні?',
                  'Скільки треба зробити каси, щоб вийти на 30 000 ₴?',
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSendChat(q)}
                    className={`whitespace-nowrap text-xs px-3 py-1.5 rounded-full border transition hover:border-amber-500 ${themeClasses.cardMuted}`}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-amber-600 text-white rounded-br-sm'
                          : `${themeClasses.cardMuted} border rounded-bl-sm`
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className={`px-4 py-2.5 rounded-2xl border text-sm ${themeClasses.cardMuted}`}>
                      Думаю... ☕
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className={`p-3 border-t flex items-center gap-2 ${isDark ? 'border-[#33241c]' : 'border-[#e6d7c8]'}`}
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Запитай про графік, касу або зарплату..."
                  className={`flex-1 rounded-xl border px-4 py-2.5 text-sm outline-none ${themeClasses.input}`}
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="p-2.5 rounded-xl bg-amber-600 text-white hover:bg-amber-500 disabled:opacity-50 transition"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </div>
          )}

          {/* ================= Вкладка 4: НАЛАШТУВАННЯ ================= */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className={`rounded-3xl border p-6 space-y-4 ${themeClasses.card}`}>
                <h2 className="text-xl font-bold flex items-center gap-2 mb-2">
                  <User className="w-5 h-5 text-[#c9874e]" />
                  Профіль та умови оплати
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Базова ставка за зміну (грн)</label>
                    <input
                      type="number"
                      value={settings.baseRate}
                      onChange={(e) => setSettings({ ...settings, baseRate: Number(e.target.value) })}
                      className={`w-full rounded-xl border px-3.5 py-2.5 outline-none ${themeClasses.input}`}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Дата початку роботи</label>
                    <input
                      type="date"
                      value={settings.workStartDate || ''}
                      onChange={(e) => setSettings({ ...settings, workStartDate: e.target.value })}
                      className={`w-full rounded-xl border px-3.5 py-2.5 outline-none ${themeClasses.input}`}
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="block text-sm font-medium mb-2">Режим бонусу від каси</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'ladder', label: 'Шкала (драбинка)' },
                      { id: 'none', label: 'Без % (тільки ставка)' },
                      { id: 'single', label: 'Фіксований %' },
                      { id: 'tiered', label: 'Два рівні' },
                      { id: 'overThreshold', label: '% понад поріг' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSettings({ ...settings, bonusMode: m.id })}
                        className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-medium transition ${
                          settings.bonusMode === m.id
                            ? 'bg-amber-600/20 border-amber-500 text-amber-500'
                            : themeClasses.cardMuted
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {settings.bonusMode === 'ladder' ? (
                  <div className={`rounded-2xl border p-4 space-y-3 ${themeClasses.cardMuted}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Рівні відсотка від каси:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const current = Array.isArray(settings.bonusTiers) ? settings.bonusTiers : [];
                          setSettings({
                            ...settings,
                            bonusTiers: [...current, { min: 50000, percent: 1.5 }],
                          });
                        }}
                        className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#c07a45] text-white"
                      >
                        + Додати рівень
                      </button>
                    </div>
                    {(Array.isArray(settings.bonusTiers) ? settings.bonusTiers : []).map((tier, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-5">
                          <label className="block text-[11px] mb-1 opacity-75">Від каси (₴)</label>
                          <input
                            type="number"
                            value={tier.min}
                            onChange={(e) => {
                              const next = [...settings.bonusTiers];
                              next[idx] = { ...next[idx], min: Number(e.target.value) };
                              setSettings({ ...settings, bonusTiers: next });
                            }}
                            className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${themeClasses.input}`}
                          />
                        </div>
                        <div className="col-span-5">
                          <label className="block text-[11px] mb-1 opacity-75">Бонус (%)</label>
                          <input
                            type="number"
                            step="0.1"
                            value={tier.percent}
                            onChange={(e) => {
                              const next = [...settings.bonusTiers];
                              next[idx] = { ...next[idx], percent: Number(e.target.value) };
                              setSettings({ ...settings, bonusTiers: next });
                            }}
                            className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${themeClasses.input}`}
                          />
                        </div>
                        <div className="col-span-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              const next = settings.bonusTiers.filter((_, i) => i !== idx);
                              setSettings({ ...settings, bonusTiers: next });
                            }}
                            className="p-2 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <p className={`text-[11px] pt-1 ${themeClasses.textMuted}`}>
                      Приклад: каса 25 000 ₴ → {calculateBonus(25000, settings).percent}% ({formatUAH(calculateBonus(25000, settings).bonus)}),{' '}
                      35 000 ₴ → {calculateBonus(35000, settings).percent}% ({formatUAH(calculateBonus(35000, settings).bonus)}),{' '}
                      45 000 ₴ → {calculateBonus(45000, settings).percent}% ({formatUAH(calculateBonus(45000, settings).bonus)}).
                    </p>
                  </div>
                ) : settings.bonusMode === 'none' ? (
                  <p className={`text-xs ${themeClasses.textMuted}`}>
                    Бонус від каси вимкнено — рахується лише базова ставка та чайові.
                  </p>
                ) : settings.bonusMode === 'single' ? (
                  <div>
                    <label className="block text-sm font-medium mb-1">Відсоток від каси (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={settings.singlePercent}
                      onChange={(e) => setSettings({ ...settings, singlePercent: Number(e.target.value) })}
                      className={`w-full rounded-xl border px-3.5 py-2.5 outline-none ${themeClasses.input}`}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Поріг каси (грн)</label>
                      <input
                        type="number"
                        value={settings.tierThreshold}
                        onChange={(e) => setSettings({ ...settings, tierThreshold: Number(e.target.value) })}
                        className={`w-full rounded-xl border px-3 py-2 outline-none ${themeClasses.input}`}
                      />
                    </div>
                    {settings.bonusMode === 'tiered' && (
                      <div>
                        <label className="block text-xs font-medium mb-1">% до порогу</label>
                        <input
                          type="number"
                          step="0.1"
                          value={settings.tierLowPercent}
                          onChange={(e) => setSettings({ ...settings, tierLowPercent: Number(e.target.value) })}
                          className={`w-full rounded-xl border px-3 py-2 outline-none ${themeClasses.input}`}
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        {settings.bonusMode === 'overThreshold' ? '% понад поріг' : '% від порогу і вище'}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={settings.tierHighPercent}
                        onChange={(e) => setSettings({ ...settings, tierHighPercent: Number(e.target.value) })}
                        className={`w-full rounded-xl border px-3 py-2 outline-none ${themeClasses.input}`}
                      />
                    </div>
                  </div>
                )}

                <button
                  onClick={async () => {
                    await saveSettings(settings);
                    showToast('Налаштування збережено в хмарі! ☁️');
                  }}
                  className={`w-full py-3 rounded-xl font-semibold shadow-lg transition hover:opacity-95 ${themeClasses.accentBg}`}
                >
                  Зберегти налаштування
                </button>

                <div className={`pt-4 border-t flex flex-wrap gap-2 justify-between ${isDark ? 'border-[#2c2723]' : 'border-[#e8dfd5]'}`}>
                  <button
                    onClick={() => setShowPwaModal(true)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium ${themeClasses.cardMuted}`}
                  >
                    <Smartphone className="w-4 h-4 text-[#c9874e]" />
                    Як встановити на телефон
                  </button>
                  <button
                    onClick={() => (isAdmin ? setActiveTab('admin') : setShowAdminLoginModal(true))}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium ${
                      isAdmin
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                        : themeClasses.cardMuted
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    {isAdmin ? 'Відкрити Адмін-панель' : 'Адмін-вхід'}
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 text-sm font-medium hover:bg-red-500/20 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    Вийти з акаунту
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= Вкладка 5: АДМІН-ПАНЕЛЬ ================= */}
          {activeTab === 'admin' && isAdmin && (() => {
            const filteredAdminUsers = allUsersRegistry
              .filter((u) => {
                if (adminFilter === 'active' && u.blocked) return false;
                if (adminFilter === 'blocked' && !u.blocked) return false;
                const q = adminSearch.trim().toLowerCase();
                if (!q) return true;
                return (
                  (u.userName || '').toLowerCase().includes(q) ||
                  (u.email || '').toLowerCase().includes(q) ||
                  (u.phone || '').toLowerCase().includes(q) ||
                  (u.coffeeShopName || '').toLowerCase().includes(q)
                );
              })
              .sort((a, b) => {
                if (adminSort === 'revenue') return (b.totalRevenue || 0) - (a.totalRevenue || 0);
                if (adminSort === 'shifts') return (b.workedShifts || 0) - (a.workedShifts || 0);
                if (adminSort === 'name') return (a.userName || '').localeCompare(b.userName || '', 'uk');
                return (b.totalEarned || 0) - (a.totalEarned || 0);
              });

            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold flex items-center gap-2">
                      <Shield className="w-5 h-5 text-[#c9874e]" />
                      Адмін-панель керування
                    </h2>
                    <p className={`text-xs mt-0.5 ${themeClasses.textMuted}`}>
                      Аналітика, експорт, фільтри та повне керування акаунтами барист
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportAdminCSV}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-semibold hover:border-[#c9874e] transition ${themeClasses.cardMuted}`}
                    >
                      Експорт CSV
                    </button>
                    <button
                      onClick={() => {
                        setIsAdmin(false);
                        setActiveTab('calendar');
                        showToast('Ви вийшли з режиму адміна');
                      }}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-medium ${themeClasses.cardMuted}`}
                    >
                      Вийти з адмінки
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                    <div className="flex items-center gap-2 text-xs mb-1.5 text-[#c9874e] font-medium">
                      <Users className="w-4 h-4" /> Акаунтів
                    </div>
                    <p className="text-2xl font-bold">{allUsersRegistry.length}</p>
                  </div>
                  <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                    <div className="flex items-center gap-2 text-xs mb-1.5 text-emerald-500 font-medium">
                      <TrendingUp className="w-4 h-4" /> Сумарна каса
                    </div>
                    <p className="text-2xl font-bold">
                      {formatUAH(allUsersRegistry.reduce((s, u) => s + (u.totalRevenue || 0), 0))}
                    </p>
                  </div>
                  <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                    <div className="flex items-center gap-2 text-xs mb-1.5 text-amber-500 font-medium">
                      <Wallet className="w-4 h-4" /> Виплачено ЗП
                    </div>
                    <p className="text-2xl font-bold">
                      {formatUAH(allUsersRegistry.reduce((s, u) => s + (u.totalEarned || 0), 0))}
                    </p>
                  </div>
                  <div className={`rounded-2xl border p-4 ${themeClasses.card}`}>
                    <div className="flex items-center gap-2 text-xs mb-1.5 text-red-400 font-medium">
                      <Ban className="w-4 h-4" /> Заблоковано
                    </div>
                    <p className="text-2xl font-bold">
                      {allUsersRegistry.filter((u) => u.blocked).length}
                    </p>
                  </div>
                </div>

                <div className={`rounded-3xl border overflow-hidden ${themeClasses.card}`}>
                  <div className={`p-4 sm:p-5 border-b space-y-3 ${isDark ? 'border-[#2c2723]' : 'border-[#e8dfd5]'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5">
                        {[
                          { id: 'all', label: `Усі (${allUsersRegistry.length})` },
                          { id: 'active', label: `Активні (${allUsersRegistry.filter((u) => !u.blocked).length})` },
                          { id: 'blocked', label: `Блок (${allUsersRegistry.filter((u) => u.blocked).length})` },
                        ].map((f) => (
                          <button
                            key={f.id}
                            onClick={() => setAdminFilter(f.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                              adminFilter === f.id
                                ? 'bg-[#c07a45] text-white border-[#c07a45]'
                                : themeClasses.cardMuted
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <input
                          type="text"
                          value={adminSearch}
                          onChange={(e) => setAdminSearch(e.target.value)}
                          placeholder="Пошук за ім'ям, email, телефоном..."
                          className={`flex-1 sm:w-60 rounded-xl border px-3.5 py-2 text-xs outline-none ${themeClasses.input}`}
                        />
                        <select
                          value={adminSort}
                          onChange={(e) => setAdminSort(e.target.value)}
                          className={`rounded-xl border px-2.5 py-2 text-xs outline-none ${themeClasses.input}`}
                        >
                          <option value="earned">За ЗП</option>
                          <option value="revenue">За касою</option>
                          <option value="shifts">За змінами</option>
                          <option value="name">За ім'ям</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className={themeClasses.cardMuted}>
                        <tr>
                          <th className="px-4 py-3 font-medium">Бариста / Контакти</th>
                          <th className="px-4 py-3 font-medium">Кав'ярня</th>
                          <th className="px-4 py-3 font-medium">Ставка</th>
                          <th className="px-4 py-3 font-medium">Змін</th>
                          <th className="px-4 py-3 font-medium">Каса</th>
                          <th className="px-4 py-3 font-medium">Чайові</th>
                          <th className="px-4 py-3 font-medium">Зароблено</th>
                          <th className="px-4 py-3 font-medium text-right">Статус / Дія</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDark ? 'divide-[#2e2119]' : 'divide-[#ebe0d5]'}`}>
                        {filteredAdminUsers.map((u) => (
                          <tr
                            key={u.uid}
                            onClick={() => setSelectedAdminUser(u)}
                            className="hover:bg-[#c07a45]/5 cursor-pointer transition"
                          >
                            <td className="px-4 py-3">
                              <div className="font-bold flex items-center gap-1.5">
                                {u.userName || 'Без імені'}
                                {u.age ? <span className={`text-[11px] font-normal ${themeClasses.textMuted}`}>({u.age} р.)</span> : null}
                                {u.blocked && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 font-semibold">
                                    Блок
                                  </span>
                                )}
                              </div>
                              <div className={`text-xs ${themeClasses.textMuted}`}>
                                {u.email || '—'} {u.phone ? `• ${u.phone}` : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs">{u.coffeeShopName || '—'}</td>
                            <td className="px-4 py-3">{formatUAH(u.baseRate)}</td>
                            <td className="px-4 py-3">{u.workedShifts || 0}</td>
                            <td className="px-4 py-3">{formatUAH(u.totalRevenue)}</td>
                            <td className="px-4 py-3 text-purple-400">{formatUAH(u.totalTips)}</td>
                            <td className="px-4 py-3 font-bold text-[#c9874e]">
                              {formatUAH(u.totalEarned)}
                            </td>
                            <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => toggleBlockUser(u.uid, u.blocked)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                                  u.blocked
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500 hover:bg-emerald-500/20'
                                    : 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'
                                }`}
                              >
                                {u.blocked ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Розблокувати
                                  </>
                                ) : (
                                  <>
                                    <Ban className="w-3.5 h-3.5" /> Заблокувати
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        ))}
                        {filteredAdminUsers.length === 0 && (
                          <tr>
                            <td colSpan="8" className={`px-4 py-8 text-center ${themeClasses.textMuted}`}>
                              За цими фільтрами акаунтів не знайдено.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      </div>

      {/* Модальне вікно детальної картки користувача (Адмін) */}
      {selectedAdminUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl ${themeClasses.card}`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold">{selectedAdminUser.userName || 'Без імені'}</h3>
                <p className={`text-xs ${themeClasses.textMuted}`}>{selectedAdminUser.coffeeShopName || "Кав'ярня не вказана"}</p>
              </div>
              <button onClick={() => setSelectedAdminUser(null)} className="p-1.5 rounded-lg hover:bg-amber-500/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className={`rounded-2xl p-4 border space-y-2 text-sm mb-4 ${themeClasses.cardMuted}`}>
              <div className="flex justify-between"><span className={themeClasses.textMuted}>Email:</span><span>{selectedAdminUser.email || '—'}</span></div>
              <div className="flex justify-between"><span className={themeClasses.textMuted}>Телефон:</span><span>{selectedAdminUser.phone || '—'}</span></div>
              <div className="flex justify-between"><span className={themeClasses.textMuted}>Вік:</span><span>{selectedAdminUser.age ? `${selectedAdminUser.age} р.` : '—'}</span></div>
              <div className="flex justify-between"><span className={themeClasses.textMuted}>Ставка:</span><span>{formatUAH(selectedAdminUser.baseRate)}</span></div>
              <div className="flex justify-between"><span className={themeClasses.textMuted}>Відпрацьовано змін:</span><span>{selectedAdminUser.workedShifts || 0}</span></div>
              <div className="flex justify-between"><span className={themeClasses.textMuted}>Каса:</span><span>{formatUAH(selectedAdminUser.totalRevenue)}</span></div>
              <div className="flex justify-between"><span className={themeClasses.textMuted}>Чайові:</span><span className="text-purple-400">{formatUAH(selectedAdminUser.totalTips)}</span></div>
              <div className="flex justify-between font-bold pt-2 border-t border-inherit">
                <span>Зароблено:</span>
                <span className="text-[#c9874e]">{formatUAH(selectedAdminUser.totalEarned)}</span>
              </div>
            </div>
            <button
              onClick={() => toggleBlockUser(selectedAdminUser.uid, selectedAdminUser.blocked)}
              className={`w-full py-2.5 rounded-xl font-semibold border transition ${
                selectedAdminUser.blocked
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500 hover:bg-emerald-500/25'
                  : 'bg-red-500/15 border-red-500/40 text-red-400 hover:bg-red-500/25'
              }`}
            >
              {selectedAdminUser.blocked ? 'Розблокувати акаунт' : 'Заблокувати акаунт'}
            </button>
          </div>
        </div>
      )}

      {/* Модальне вікно входу в Адмін-панель */}
      {showAdminLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 shadow-2xl ${themeClasses.card}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#c9874e]" />
                Вхід адміністратора
              </h3>
              <button
                onClick={() => setShowAdminLoginModal(false)}
                className="p-1.5 rounded-lg hover:bg-amber-500/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className={`text-xs mb-4 ${themeClasses.textMuted}`}>
              Введіть секретний код для доступу до загальної статистики та керування акаунтами.
            </p>
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <input
                type="password"
                value={adminCodeInput}
                onChange={(e) => setAdminCodeInput(e.target.value)}
                placeholder="Секретний код"
                className={`w-full rounded-xl border px-4 py-2.5 outline-none text-sm ${themeClasses.input}`}
                autoFocus
              />
              <button
                type="submit"
                className={`w-full py-2.5 rounded-xl font-semibold shadow-lg ${themeClasses.accentBg}`}
              >
                Увійти в адмінку
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Модальне вікно інструкції PWA */}
      {showPwaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 shadow-2xl ${themeClasses.card}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#c9874e]" />
                На телефон як додаток
              </h3>
              <button onClick={() => setShowPwaModal(false)} className="p-1.5 rounded-lg hover:bg-amber-500/10">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4 text-sm">
              <div className={`p-3.5 rounded-2xl border ${themeClasses.cardMuted}`}>
                <p className="font-bold mb-1 flex items-center gap-1.5">
                  <Share className="w-4 h-4 text-[#c9874e]" /> iPhone (Safari)
                </p>
                <p className={themeClasses.textMuted}>
                  Натисніть кнопку <b>«Поділитися»</b> внизу екрана → виберіть <b>«На початковий екран»</b>.
                </p>
              </div>
              <div className={`p-3.5 rounded-2xl border ${themeClasses.cardMuted}`}>
                <p className="font-bold mb-1 flex items-center gap-1.5">
                  <MoreVertical className="w-4 h-4 text-[#c9874e]" /> Android (Chrome)
                </p>
                <p className={themeClasses.textMuted}>
                  Натисніть <b>три крапки (⋮)</b> у правому верхньому куті → виберіть <b>«Встановити застосунок»</b> або <b>«Додати на головний екран»</b>.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowPwaModal(false)}
              className={`w-full mt-5 py-2.5 rounded-xl font-semibold ${themeClasses.accentBg}`}
            >
              Зрозуміло
            </button>
          </div>
        </div>
      )}

      {/* Модальне вікно редагування дня / каси */}
      {selectedDayKey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-md rounded-3xl border p-5 sm:p-6 shadow-2xl ${themeClasses.card}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">
                {parseDateKey(selectedDayKey).getDate()}{' '}
                {UA_MONTHS_GEN[parseDateKey(selectedDayKey).getMonth()]}{' '}
                {parseDateKey(selectedDayKey).getFullYear()}
              </h3>
              <button
                onClick={() => setSelectedDayKey(null)}
                className="p-1.5 rounded-lg hover:bg-amber-500/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-4">
              {[
                { id: 'work', label: 'Робочий' },
                { id: 'off', label: 'Вихідний' },
                { id: 'extra', label: 'Заміна +' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setModalType(t.id)}
                  className={`py-2 rounded-xl border text-sm font-medium transition ${
                    modalType === t.id
                      ? 'bg-amber-600 text-white border-amber-500'
                      : themeClasses.cardMuted
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(modalType === 'work' || modalType === 'extra') && (
              <div className="space-y-3 mb-5">
                <div>
                  <label className="block text-xs font-medium mb-1">Каса за день (грн)</label>
                  <input
                    type="number"
                    value={modalRevenue}
                    onChange={(e) => setModalRevenue(e.target.value)}
                    placeholder="Наприклад, 18500"
                    className={`w-full rounded-xl border px-3.5 py-2.5 outline-none text-lg font-bold ${themeClasses.input}`}
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Чайові (грн)</label>
                    <input
                      type="number"
                      value={modalTips}
                      onChange={(e) => setModalTips(e.target.value)}
                      placeholder="0"
                      className={`w-full rounded-xl border px-3 py-2 outline-none ${themeClasses.input}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Інша ставка (необов'язково)
                    </label>
                    <input
                      type="number"
                      value={modalCustomRate}
                      onChange={(e) => setModalCustomRate(e.target.value)}
                      placeholder={`${settings.baseRate}`}
                      className={`w-full rounded-xl border px-3 py-2 outline-none ${themeClasses.input}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Нотатка</label>
                  <input
                    type="text"
                    value={modalNote}
                    onChange={(e) => setModalNote(e.target.value)}
                    placeholder="Наприклад, ранкова зміна / заміна"
                    className={`w-full rounded-xl border px-3 py-2 outline-none text-sm ${themeClasses.input}`}
                  />
                </div>

                <div className={`rounded-2xl p-3.5 border ${themeClasses.cardMuted}`}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className={themeClasses.textMuted}>Ставка:</span>
                    <span>{formatUAH(previewRate)}</span>
                  </div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className={themeClasses.textMuted}>
                      Бонус ({previewBonusObj.percent}% від каси):
                    </span>
                    <span className="text-emerald-500">+{formatUAH(previewBonusObj.bonus)}</span>
                  </div>
                  {previewTips > 0 && (
                    <div className="flex justify-between text-xs mb-1">
                      <span className={themeClasses.textMuted}>Чайові:</span>
                      <span className="text-purple-400">+{formatUAH(previewTips)}</span>
                    </div>
                  )}
                  <div className={`flex justify-between font-bold text-base pt-2 mt-1 border-t ${isDark ? 'border-[#33241c]' : 'border-[#e6d7c8]'}`}>
                    <span>Разом за зміну:</span>
                    <span className="text-amber-500">{formatUAH(previewTotal)}</span>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={handleSaveDayModal}
              className={`w-full py-3 rounded-xl font-semibold shadow-lg transition hover:opacity-95 ${themeClasses.accentBg}`}
            >
              Зберегти
            </button>
          </div>
        </div>
      )}

      {/* Модальне вікно автозаповнення графіку 2/2 */}
      {showAutoFillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 shadow-2xl ${themeClasses.card}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold">Графік 2 через 2</h3>
              <button
                onClick={() => setShowAutoFillModal(false)}
                className="p-1.5 rounded-lg hover:bg-amber-500/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className={`text-sm mb-4 ${themeClasses.textMuted}`}>
              Обери перший робочий день із пари. Увесь календар автоматично заповниться за шаблоном 2 робочих / 2 вихідних.
            </p>
            <input
              type="date"
              value={settings.anchorDate}
              onChange={(e) => setSettings({ ...settings, anchorDate: e.target.value })}
              className={`w-full rounded-xl border px-4 py-3 outline-none mb-4 ${themeClasses.input}`}
            />
            <button
              onClick={async () => {
                await saveSettings(settings);
                setShowAutoFillModal(false);
                showToast('Графік 2/2 оновлено! 📅');
              }}
              className={`w-full py-3 rounded-xl font-semibold shadow-lg ${themeClasses.accentBg}`}
            >
              Застосувати графік
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
