import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  signOut,
} from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  collection,
  connectFirestoreEmulator,
  doc,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  waitForPendingWrites,
} from 'firebase/firestore';
import { APP_ID, firebaseConfig, USE_EMULATORS } from './config.js';
import { MAIN_JOB } from './lib/payroll.js';

export const app = initializeApp(
  USE_EMULATORS ? { ...firebaseConfig, projectId: 'demo-baristaflow' } : firebaseConfig
);

// Те саме, що getAuth, але без входу через спливні вікна: він тягнув би на сторінку сторонній скрипт Google.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});

// Локальний кеш: у кав'ярні без інтернету записи не губляться.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (USE_EMULATORS) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

const ROOT = ['artifacts', APP_ID];
// Перша кав'ярня лежить прямо в людини, інші в jobs/{номер}.
const home = (uid, job = MAIN_JOB) => [...ROOT, 'users', uid, ...(job === MAIN_JOB ? [] : ['jobs', job])];
export const paths = {
  admin: (uid) => doc(db, ...ROOT, 'admins', uid),
  registry: (uid) => doc(db, ...ROOT, 'public', 'data', 'users', uid),
  registryAll: () => collection(db, ...ROOT, 'public', 'data', 'users'),
  feedback: (id) => doc(db, ...ROOT, 'public', 'data', 'feedback', id),
  feedbackAll: () => collection(db, ...ROOT, 'public', 'data', 'feedback'),
  settings: (uid) => doc(db, ...ROOT, 'users', uid, 'profile', 'settings'),
  jobs: (uid) => collection(db, ...ROOT, 'users', uid, 'jobs'),
  job: (uid, job) => doc(db, ...ROOT, 'users', uid, 'jobs', job),
  shifts: (uid, job) => collection(db, ...home(uid, job), 'shifts'),
  shift: (uid, day, job) => doc(db, ...home(uid, job), 'shifts', day),
  payouts: (uid, job) => collection(db, ...home(uid, job), 'payouts'),
  payout: (uid, id, job) => doc(db, ...home(uid, job), 'payouts', id),
};

// Коли акаунти з'явилися в реєстрі. Дату ставить сам сервер, тож підробити її не можна,
// але браузерна бібліотека її не показує, тому беремо через REST. Пускає лише адміна.
export async function registrySince(user) {
  const host = USE_EMULATORS ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com';
  const base = `${host}/v1/projects/${app.options.projectId}/databases/(default)/documents/${ROOT.join('/')}/public/data/users?pageSize=300&mask.fieldPaths=lastActive`;
  const joined = {}; // uid: час створення
  let next = '';
  do {
    const res = await fetch(base + (next && `&pageToken=${encodeURIComponent(next)}`), { headers: { authorization: `Bearer ${await user.getIdToken()}` } });
    if (!res.ok) throw new Error(`http ${res.status}`);
    const page = await res.json();
    for (const d of page.documents || []) joined[d.name.split('/').pop()] = d.createTime;
    next = page.nextPageToken || '';
  } while (next);
  return joined;
}

// true, якщо всі локальні записи дійшли до сервера.
export async function allSynced(ms = 4000) {
  return Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), ms)),
  ]);
}

// Вихід прибирає з пристрою всі дані, щоб їх не побачив наступний користувач.
export const leaving = { now: false };
export async function logoutAndWipe() {
  leaving.now = true; // до перезавантаження форму входу не показуємо
  await signOut(auth);
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (err) {
    console.warn('Кеш не очищено (можливо, відкрита інша вкладка):', err.code);
  }
  sessionStorage.clear();
  Object.keys(localStorage)
    .filter((k) => k.startsWith('bf:') && k !== 'bf:theme' && k !== 'bf:season' && k !== 'bf:lang')
    .forEach((k) => localStorage.removeItem(k));
  localStorage.setItem('bf:known', '1'); // тут уже входили, тож замість прикладу покажемо вхід
  window.location.reload();
}
