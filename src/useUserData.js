import { useEffect, useMemo, useState } from 'react';
import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { paths } from './firebase.js';
import { t } from './lib/i18n.js';
import { DEFAULT_TERMS, MAIN_JOB, PERSONAL, pickPersonal } from './lib/payroll.js';

const FALLBACK = { ...DEFAULT_TERMS, userName: '', coffeeShopName: '', anchorDate: '', workStartDate: '' };
const asMap = (snap) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));

// Зміни й виплати кожної кав'ярні зі списку: { номер: значення }.
function useRecords(uid, ids, path, read, empty) {
  const [records, setRecords] = useState({});
  useEffect(() => {
    if (!uid) return undefined;
    const stops = ids.split(',').map((job) => {
      const put = (value) => setRecords((prev) => ({ ...prev, [job]: value }));
      return onSnapshot(path(uid, job), (snap) => put(read(snap)), () => put(empty));
    });
    return () => stops.forEach((stop) => stop());
  }, [uid, ids, path, read, empty]);
  return records;
}
const NO_SHIFTS = {};
const NO_PAYOUTS = [];
const asList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

// Живі дані одного баристи: books це всі його кав'ярні, а решта полів це вибрана кав'ярня.
// Адмін-панель використовує той самий хук для чужого uid і бачить лише першу кав'ярню.
export function useUserData(uid, wanted = MAIN_JOB, allJobs = false) {
  const [profile, setProfile] = useState({ status: 'loading', data: FALLBACK });
  const [jobs, setJobs] = useState({});

  useEffect(() => {
    if (!uid) return undefined; // приклад без акаунта базу не чіпає
    return onSnapshot(
      paths.settings(uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.exists()) setProfile({ status: 'ready', data: { ...FALLBACK, ...snap.data() } });
        // Порожній кеш без мережі не означає, що профілю немає.
        else setProfile({ status: snap.metadata.fromCache ? 'loading' : 'missing', data: FALLBACK });
      },
      () => setProfile({ status: 'denied', data: FALLBACK })
    );
  }, [uid]);
  useEffect(() => {
    if (!uid || !allJobs) return undefined;
    return onSnapshot(paths.jobs(uid), (snap) => setJobs(asMap(snap)), () => setJobs({}));
  }, [uid, allJobs]);

  const ids = [MAIN_JOB, ...Object.keys(jobs).sort()].join(',');
  const shifts = useRecords(uid, ids, paths.shifts, asMap, NO_SHIFTS);
  const payouts = useRecords(uid, ids, paths.payouts, asList, NO_PAYOUTS);

  return useMemo(() => {
    const books = ids.split(',').map((id) => ({
      id,
      settings: id === MAIN_JOB ? profile.data : { ...FALLBACK, ...jobs[id], ...pickPersonal(profile.data) },
      shifts: shifts[id] || NO_SHIFTS,
      payouts: payouts[id] || NO_PAYOUTS,
    }));
    const active = pickBook(books, wanted);
    return { ...active, books, status: profile.status === 'ready' && !shifts[active.id] ? 'loading' : profile.status };
  }, [ids, profile, jobs, shifts, payouts, wanted]);
}

// Закриту кав'ярню не показуємо, доки є хоч одна відкрита.
export function pickBook(books, wanted) {
  const open = books.filter((b) => !b.settings.archived);
  return open.find((b) => b.id === wanted) || open[0] || books[0];
}

// Записи не чекають на сервер: Firestore одразу оновлює екран і дошле дані, коли з'явиться мережа.
export function makeActions(uid, by, onError, job = MAIN_JOB) {
  const run = (promise) => promise.catch((err) => {
    console.error(err);
    onError(err.code === 'permission-denied'
      ? t('База відхилила запис. Можливо, немає доступу.')
      : t('Не вдалося зберегти. Перевірте інтернет і спробуйте ще раз.'));
  });
  const saveJob = (id, patch) => run(setDoc(id === MAIN_JOB ? paths.settings(uid) : paths.job(uid, id), patch, { merge: true }));
  return {
    // Ім'я, тема й мова спільні для всіх кав'ярень, решта належить вибраній.
    saveSettings: (patch) => {
      if (job === MAIN_JOB) return saveJob(job, patch);
      const own = pickPersonal(patch);
      const rest = Object.fromEntries(Object.entries(patch).filter(([k]) => !PERSONAL.includes(k)));
      return Promise.all([Object.keys(own).length && saveJob(MAIN_JOB, own), Object.keys(rest).length && saveJob(job, rest)]);
    },
    saveJob,
    saveShift: (day, shift) => run(setDoc(paths.shift(uid, day, job), shift)),
    resetShift: (day) => run(deleteDoc(paths.shift(uid, day, job))),
    addPayout: (payout) => run(setDoc(doc(paths.payouts(uid, job)), { ...payout, by })),
    removePayout: (id) => run(deleteDoc(paths.payout(uid, id, job))),
    canRemove: (payout) => by === 'admin' || payout.by === 'self',
  };
}
