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
export const paths = {
  admin: (uid) => doc(db, ...ROOT, 'admins', uid),
  registry: (uid) => doc(db, ...ROOT, 'public', 'data', 'users', uid),
  registryAll: () => collection(db, ...ROOT, 'public', 'data', 'users'),
  feedback: (id) => doc(db, ...ROOT, 'public', 'data', 'feedback', id),
  feedbackAll: () => collection(db, ...ROOT, 'public', 'data', 'feedback'),
  settings: (uid) => doc(db, ...ROOT, 'users', uid, 'profile', 'settings'),
  shifts: (uid) => collection(db, ...ROOT, 'users', uid, 'shifts'),
  shift: (uid, day) => doc(db, ...ROOT, 'users', uid, 'shifts', day),
  payouts: (uid) => collection(db, ...ROOT, 'users', uid, 'payouts'),
  payout: (uid, id) => doc(db, ...ROOT, 'users', uid, 'payouts', id),
};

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
  window.location.reload();
}
