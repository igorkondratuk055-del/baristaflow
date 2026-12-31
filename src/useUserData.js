import { useEffect, useState } from 'react';
import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { paths } from './firebase.js';
import { t } from './lib/i18n.js';
import { DEFAULT_TERMS } from './lib/payroll.js';

const FALLBACK = { ...DEFAULT_TERMS, userName: '', coffeeShopName: '', anchorDate: '', workStartDate: '' };
const asMap = (snap) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));

// Живі дані одного баристи. Адмін-панель використовує той самий хук для чужого uid.
export function useUserData(uid) {
  const [settings, setSettings] = useState({ status: 'loading', data: FALLBACK });
  const [shifts, setShifts] = useState(null);
  const [payouts, setPayouts] = useState([]);

  useEffect(() => {
    if (!uid) return undefined; // приклад без акаунта базу не чіпає
    const stops = [
      onSnapshot(
        paths.settings(uid),
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.exists()) setSettings({ status: 'ready', data: { ...FALLBACK, ...snap.data() } });
          // Порожній кеш без мережі не означає, що профілю немає.
          else setSettings({ status: snap.metadata.fromCache ? 'loading' : 'missing', data: FALLBACK });
        },
        () => setSettings({ status: 'denied', data: FALLBACK })
      ),
      onSnapshot(paths.shifts(uid), (snap) => setShifts(asMap(snap)), () => setShifts({})),
      onSnapshot(
        paths.payouts(uid),
        (snap) => setPayouts(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        () => setPayouts([])
      ),
    ];
    return () => stops.forEach((stop) => stop());
  }, [uid]);

  return {
    status: settings.status === 'ready' && shifts === null ? 'loading' : settings.status,
    settings: settings.data,
    shifts: shifts || {},
    payouts,
  };
}

// Записи не чекають на сервер: Firestore одразу оновлює екран і дошле дані, коли з'явиться мережа.
export function makeActions(uid, by, onError) {
  const run = (promise) => promise.catch((err) => {
    console.error(err);
    onError(err.code === 'permission-denied'
      ? t('База відхилила запис. Можливо, немає доступу.')
      : t('Не вдалося зберегти. Перевірте інтернет і спробуйте ще раз.'));
  });
  return {
    saveSettings: (patch) => run(setDoc(paths.settings(uid), patch, { merge: true })),
    saveShift: (day, shift) => run(setDoc(paths.shift(uid, day), shift)),
    resetShift: (day) => run(deleteDoc(paths.shift(uid, day))),
    addPayout: (payout) => run(setDoc(doc(paths.payouts(uid)), { ...payout, by })),
    removePayout: (id) => run(deleteDoc(paths.payout(uid, id))),
    canRemove: (payout) => by === 'admin' || payout.by === 'self',
  };
}
