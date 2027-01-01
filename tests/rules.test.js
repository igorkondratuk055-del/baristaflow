import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { createHash } from 'node:crypto';
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const ROOT = 'artifacts/barista-flow-app';
const reg = (uid) => `${ROOT}/public/data/users/${uid}`;
const settings = (uid) => `${ROOT}/users/${uid}/profile/settings`;
const shift = (uid, day = '2026-12-01') => `${ROOT}/users/${uid}/shifts/${day}`;
const payout = (uid, id = 'p1') => `${ROOT}/users/${uid}/payouts/${id}`;
const okShift = { type: 'work', revenue: 35000, tips: 200, note: '', customRate: '' };
const okPayout = { date: '2026-12-15', month: '2026-12', amount: 5000, kind: 'advance', note: '', by: 'self' };

let env;
const now = () => Math.floor(Date.now() / 1000);
const as = (uid, claims) => env.authenticatedContext(uid, { email_verified: true, auth_time: now(), ...claims }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-baristaflow',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, `${ROOT}/admins/boss`), { note: 'admin' });
    for (const uid of ['anna', 'bohdan']) {
      await setDoc(doc(db, reg(uid)), { userName: uid, phone: '1' });
      await setDoc(doc(db, settings(uid)), { userName: uid, baseRate: 1330 });
      await setDoc(doc(db, shift(uid)), okShift);
    }
    await setDoc(doc(db, reg('banned')), { userName: 'banned', blocked: true });
    await setDoc(doc(db, settings('banned')), { userName: 'banned' });
    await setDoc(doc(db, payout('anna', 'fromAdmin')), { ...okPayout, by: 'admin' });
  });
});

describe('без входу', () => {
  it('нічого не читає і не пише', async () => {
    await assertFails(getDocs(collection(anon(), `${ROOT}/public/data/users`)));
    await assertFails(getDoc(doc(anon(), settings('anna'))));
    await assertFails(getDocs(collection(anon(), `${ROOT}/users/anna/shifts`)));
    await assertFails(setDoc(doc(anon(), shift('anna')), okShift));
  });
});

describe('бариста', () => {
  it('працює зі своїми даними', async () => {
    const db = as('anna');
    await assertSucceeds(getDoc(doc(db, settings('anna'))));
    await assertSucceeds(setDoc(doc(db, settings('anna')), { baseRate: 1400 }, { merge: true }));
    await assertSucceeds(getDocs(collection(db, `${ROOT}/users/anna/shifts`)));
    await assertSucceeds(setDoc(doc(db, shift('anna', '2026-12-02')), okShift));
    await assertSucceeds(deleteDoc(doc(db, shift('anna'))));
    await assertSucceeds(setDoc(doc(db, reg('anna')), { userName: 'Анна' }, { merge: true }));
  });
  it('може зареєструватися', async () => {
    const db = as('new');
    await assertSucceeds(getDoc(doc(db, settings('new'))));
    await assertSucceeds(setDoc(doc(db, settings('new')), { userName: 'Нова', baseRate: 1330 }));
    await assertSucceeds(setDoc(doc(db, reg('new')), { userName: 'Нова' }, { merge: true }));
  });
  it('не бачить і не змінює чужого', async () => {
    const db = as('anna');
    await assertFails(getDocs(collection(db, `${ROOT}/public/data/users`)));
    await assertFails(getDoc(doc(db, reg('bohdan'))));
    await assertFails(getDoc(doc(db, settings('bohdan'))));
    await assertFails(getDoc(doc(db, shift('bohdan'))));
    await assertFails(setDoc(doc(db, shift('bohdan')), okShift));
    await assertFails(setDoc(doc(db, reg('bohdan')), { blocked: true }, { merge: true }));
  });
  it('не може призначити себе адміном', async () => {
    await assertFails(setDoc(doc(as('anna'), `${ROOT}/admins/anna`), { a: 1 }));
    await assertFails(getDocs(collection(as('anna'), `${ROOT}/admins`)));
  });
  it('не може записати хибні дані', async () => {
    const db = as('anna');
    await assertFails(setDoc(doc(db, shift('anna')), { ...okShift, revenue: -1 }));
    await assertFails(setDoc(doc(db, shift('anna')), { ...okShift, type: 'hack' }));
    await assertFails(setDoc(doc(db, shift('anna')), { ...okShift, extra: 1 }));
    await assertFails(setDoc(doc(db, shift('anna', 'abc')), okShift));
    await assertFails(setDoc(doc(db, settings('anna')), { baseRate: -5 }, { merge: true }));
  });
  it('веде лише власні записи виплат', async () => {
    const db = as('anna');
    await assertSucceeds(setDoc(doc(db, payout('anna')), okPayout));
    await assertSucceeds(deleteDoc(doc(db, payout('anna'))));
    await assertFails(setDoc(doc(db, payout('anna', 'x')), { ...okPayout, by: 'admin' }));
    await assertFails(deleteDoc(doc(db, payout('anna', 'fromAdmin'))));
  });
});

describe('кілька кав\'ярень і оплата за годину', () => {
  const job = (uid, id = '2') => `${ROOT}/users/${uid}/jobs/${id}`;
  it('людина веде другу кав\'ярню, а інші й адмін її не бачать', async () => {
    const db = as('anna');
    await assertSucceeds(setDoc(doc(db, job('anna')), { coffeeShopName: 'Друга', baseRate: 30, payType: 'hour', shiftHours: 8, currency: 'PLN', closeTime: '21:00' }));
    await assertSucceeds(getDocs(collection(db, `${ROOT}/users/anna/jobs`)));
    await assertSucceeds(setDoc(doc(db, `${job('anna')}/shifts/2026-12-02`), { ...okShift, hours: 6.5 }));
    await assertSucceeds(setDoc(doc(db, `${job('anna')}/payouts/p`), okPayout));
    for (const other of [as('bohdan'), as('boss'), anon()]) {
      await assertFails(getDoc(doc(other, job('anna'))));
      await assertFails(getDocs(collection(other, `${job('anna')}/shifts`)));
      await assertFails(setDoc(doc(other, `${job('anna')}/shifts/2026-12-03`), okShift));
      await assertFails(deleteDoc(doc(other, `${job('anna')}/payouts/p`)));
    }
    await assertFails(setDoc(doc(as('banned'), job('banned')), { baseRate: 1 }));
  });
  it('хибні години, номер і валюта не проходять', async () => {
    const db = as('anna');
    await assertSucceeds(setDoc(doc(db, shift('anna')), { ...okShift, hours: '' }));
    for (const hours of [25, -1, 'x']) await assertFails(setDoc(doc(db, shift('anna')), { ...okShift, hours }));
    await assertFails(setDoc(doc(db, job('anna', '7')), { baseRate: 1 }));
    await assertFails(setDoc(doc(db, `${job('anna', 'x')}/shifts/2026-12-02`), okShift));
    await assertFails(setDoc(doc(db, settings('anna')), { currency: 'ДОВГА' }, { merge: true }));
  });
  it('друга кав\'ярня зникає разом з акаунтом', async () => {
    const db = as('anna');
    await setDoc(doc(db, job('anna')), { baseRate: 1 });
    await assertFails(deleteDoc(doc(db, job('anna'))));
    await assertSucceeds(deleteDoc(doc(db, settings('anna'))));
    await assertSucceeds(deleteDoc(doc(db, job('anna'))));
  });
});

describe('пропозиції', () => {
  const today = Math.floor(Date.now() / 86_400_000);
  const fb = (id) => `${ROOT}/public/data/feedback/${id}`;
  const msg = (uid, over = {}) => ({ uid, kind: 'idea', text: 'Темна тема', status: 'new', createdAt: serverTimestamp(), ...over });
  it('бариста пише одне на день від свого імені й бачить лише своє', async () => {
    const db = as('anna');
    await assertFails(setDoc(doc(as('anna', { email_verified: false }), fb(`anna_${today}_0`)), msg('anna')));
    await assertSucceeds(setDoc(doc(db, fb(`anna_${today}_0`)), msg('anna')));
    await assertFails(setDoc(doc(db, fb(`anna_${today}_1`)), msg('anna')));
    await assertFails(setDoc(doc(db, fb(`anna_${today}_0`)), msg('anna', { text: 'заміна' })));
    await assertFails(setDoc(doc(db, fb(`anna_${today + 1}_0`)), msg('anna')));
    await assertFails(setDoc(doc(db, fb(`bohdan_${today}_0`)), msg('bohdan')));
    await assertSucceeds(getDoc(doc(db, fb(`anna_${today}_0`))));
    await assertFails(getDoc(doc(as('bohdan'), fb(`anna_${today}_0`))));
    await assertFails(getDocs(collection(db, `${ROOT}/public/data/feedback`)));
    await assertFails(deleteDoc(doc(db, fb(`anna_${today}_0`))));
  });
  it('хибне, анонімне й від заблокованого не приймається', async () => {
    const at = fb(`anna_${today}_0`);
    for (const bad of [{ text: '' }, { text: 'x'.repeat(1001) }, { kind: 'x' }, { status: 'done' }, { extra: 1 }, { createdAt: new Date(0) }]) await assertFails(setDoc(doc(as('anna'), at), msg('anna', bad)));
    await assertFails(setDoc(doc(anon(), at), msg('anna')));
    await assertFails(setDoc(doc(as('banned'), fb(`banned_${today}_0`)), msg('banned')));
  });
  it('адмін читає всі й міняє лише статус', async () => {
    const at = fb(`anna_${today}_0`);
    await setDoc(doc(as('anna'), at), msg('anna'));
    const db = as('boss');
    await assertSucceeds(getDocs(collection(db, `${ROOT}/public/data/feedback`)));
    await assertSucceeds(updateDoc(doc(db, at), { status: 'done' }));
    await assertFails(updateDoc(doc(db, at), { text: 'інше' }));
    await assertFails(updateDoc(doc(as('anna'), at), { status: 'done' }));
  });
});

describe('заблокований', () => {
  it('бачить лише свій статус і не може його зняти', async () => {
    const db = as('banned');
    await assertSucceeds(getDoc(doc(db, reg('banned'))));
    await assertFails(setDoc(doc(db, reg('banned')), { blocked: false }, { merge: true }));
    await assertFails(setDoc(doc(db, reg('banned')), { userName: 'x' }));
    await assertFails(deleteDoc(doc(db, reg('banned'))));
    await assertFails(getDoc(doc(db, settings('banned'))));
    await assertFails(setDoc(doc(db, shift('banned')), okShift));
  });
});

describe('адмін', () => {
  it('бачить усіх, блокує, редагує зміни та виплати', async () => {
    const db = as('boss');
    await assertSucceeds(getDoc(doc(db, `${ROOT}/admins/boss`)));
    await assertSucceeds(getDocs(collection(db, `${ROOT}/public/data/users`)));
    await assertSucceeds(getDocs(collection(db, `${ROOT}/users/anna/shifts`)));
    await assertSucceeds(setDoc(doc(db, reg('anna')), { blocked: true }, { merge: true }));
    await assertSucceeds(setDoc(doc(db, shift('bohdan')), okShift));
    await assertSucceeds(setDoc(doc(db, settings('bohdan')), { baseRate: 1500 }, { merge: true }));
    await assertSucceeds(setDoc(doc(db, payout('anna', 'y')), { ...okPayout, by: 'admin' }));
    await assertSucceeds(deleteDoc(doc(db, payout('anna', 'fromAdmin'))));
  });
});

describe('захист адмінки', () => {
  it('через 4 години після пароля чужі дані закриті, свої відкриті', async () => {
    const db = as('boss', { auth_time: now() - 5 * 3600 });
    await assertFails(getDocs(collection(db, `${ROOT}/public/data/users`)));
    await assertFails(getDocs(collection(db, `${ROOT}/users/anna/shifts`)));
    await assertFails(setDoc(doc(db, reg('anna')), { blocked: true }, { merge: true }));
    await assertSucceeds(getDoc(doc(db, settings('boss'))));
    await assertSucceeds(getDoc(doc(db, `${ROOT}/admins/boss`)));
  });
  it('новий акаунт без підтвердженої пошти не потрапляє до списку, але працює зі своїм', async () => {
    const db = as('fake', { email_verified: false });
    await assertFails(setDoc(doc(db, reg('fake')), { userName: 'Спам' }, { merge: true }));
    await assertSucceeds(setDoc(doc(db, settings('fake')), { userName: 'Нова', baseRate: 1330 }));
    await assertSucceeds(setDoc(doc(db, shift('fake')), okShift));
  });
});

describe('рейтинг гри', () => {
  const key = 'phone-1-aaaaaaaaaaaa:раф';
  const id = createHash('sha256').update(key).digest('hex');
  const score = { nick: 'Раф', cash: 500, tips: 40, laps: 1 };
  const send = (db, data = score, secret = key, at = id) => {
    const batch = writeBatch(db);
    if (secret) batch.set(doc(db, `${ROOT}/public/data/gameKeys/${at}`), { key: secret, at: serverTimestamp() });
    batch.set(doc(db, `${ROOT}/public/data/gameScores/${at}`), { ...data, at: serverTimestamp() });
    return batch.commit();
  };
  const top = (db, n) => getDocs(query(collection(db, `${ROOT}/public/data/gameScores`), orderBy('cash', 'desc'), ...(n ? [limit(n)] : [])));
  it('рекорд без входу записується, росте й видно всім', async () => {
    await assertSucceeds(send(anon()));
    await assertSucceeds(send(anon(), { ...score, cash: 900 }));
    await assertFails(send(anon(), { ...score, cash: 100 }));
    await assertSucceeds(top(anon(), 20));
    await assertFails(top(anon()));
  });
  it('чужий рядок без таємниці не змінити', async () => {
    await assertSucceeds(send(anon()));
    await assertFails(send(anon(), { ...score, cash: 9000 }, null));
    await assertFails(send(anon(), { ...score, cash: 9000 }, 'phone-2-bbbbbbbbbbbb:раф'));
    await assertFails(getDoc(doc(anon(), `${ROOT}/public/data/gameKeys/${id}`)));
    await assertFails(getDocs(collection(as('anna'), `${ROOT}/public/data/gameKeys`)));
  });
  it('хибне не приймає, прибирає рядок лише адмін', async () => {
    for (const bad of [{ cash: -1 }, { cash: 1000001 }, { cash: '5' }, { nick: '' }, { nick: 'я'.repeat(21) }, { extra: 1 }]) await assertFails(send(anon(), { ...score, ...bad }));
    await assertSucceeds(send(anon()));
    const row = `${ROOT}/public/data/gameScores/${id}`;
    await assertFails(deleteDoc(doc(as('anna'), row)));
    await assertSucceeds(deleteDoc(doc(as('boss'), row)));
  });
});

describe('видалення свого акаунта', () => {
  it('стирає все у правильному порядку', async () => {
    const db = as('anna');
    await assertFails(deleteDoc(doc(db, reg('anna'))));
    await assertFails(deleteDoc(doc(db, payout('anna', 'fromAdmin'))));
    await assertFails(deleteDoc(doc(as('anna', { auth_time: now() - 3600 }), settings('anna'))));
    await assertSucceeds(deleteDoc(doc(db, shift('anna'))));
    await assertSucceeds(deleteDoc(doc(db, settings('anna'))));
    await assertSucceeds(deleteDoc(doc(db, payout('anna', 'fromAdmin'))));
    await assertSucceeds(deleteDoc(doc(db, reg('anna'))));
  });
  it('чужого не стерти, а заблокований не зніме блокування', async () => {
    for (const path of [settings('bohdan'), reg('bohdan')]) await assertFails(deleteDoc(doc(as('anna'), path)));
    for (const path of [settings('banned'), reg('banned')]) await assertFails(deleteDoc(doc(as('banned'), path)));
  });
});
