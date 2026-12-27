import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

// Спроби зламати базу від імені звичайної баристи eve. Кожна має впасти.
const R = 'artifacts/barista-flow-app';
const S = { type: 'work', revenue: 1, tips: 0, note: 'secret', customRate: '' };
const P = { date: '2026-12-15', month: '2026-12', amount: 5, kind: 'advance', note: '', by: 'admin' };
const EMAIL = 'eve@x.ua';
const reg = (d, uid) => doc(d, `${R}/public/data/users/${uid}`);
const conf = (d, uid) => doc(d, `${R}/users/${uid}/profile/settings`);
const fresh = { email_verified: true, auth_time: Math.floor(Date.now() / 1000) };
let env;
const eve = () => env.authenticatedContext('eve', { email: EMAIL, ...fresh }).firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-attack', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, `${R}/admins/boss`), { a: 1 });
    for (const uid of ['bob', 'eve']) {
      // totalRevenue лишився від першої версії застосунку
      await setDoc(reg(d, uid), { userName: uid, email: `${uid}@x.ua`, totalRevenue: 5 });
      await setDoc(conf(d, uid), { userName: uid });
      await setDoc(doc(d, `${R}/users/${uid}/shifts/2026-12-01`), S);
      await setDoc(doc(d, `${R}/users/${uid}/payouts/p`), P);
    }
  });
});
afterAll(() => env?.cleanup());

const DENIED = {
  'усі зміни через collectionGroup': (d) => getDocs(collectionGroup(d, 'shifts')),
  'усі виплати через collectionGroup': (d) => getDocs(collectionGroup(d, 'payouts')),
  'усі профілі через collectionGroup': (d) => getDocs(query(collectionGroup(d, 'profile'), limit(1))),
  'пошук у реєстрі': (d) => getDocs(query(collection(d, `${R}/public/data/users`), where('userName', '==', 'bob'))),
  'чужі виплати': (d) => getDocs(collection(d, `${R}/users/bob/payouts`)),
  'чужі налаштування': (d) => getDoc(conf(d, 'bob')),
  'зміна чужих налаштувань': (d) => setDoc(conf(d, 'bob'), { userName: 'x' }),
  'зміна чужих контактів': (d) => setDoc(reg(d, 'bob'), { userName: 'x' }),
  'видалення чужої зміни': (d) => deleteDoc(doc(d, `${R}/users/bob/shifts/2026-12-01`)),
  'фальшива виплата іншому': (d) => setDoc(doc(d, `${R}/users/bob/payouts/z`), { ...P, by: 'self' }),
  'стати адміном': (d) => setDoc(doc(d, `${R}/admins/eve`), { role: 'admin' }),
  'адмін і чужа зміна одним пакетом': (d) => writeBatch(d).set(doc(d, `${R}/admins/eve`), { a: 1 }).set(doc(d, `${R}/users/bob/shifts/2026-12-02`), S).commit(),
  'правка запису адміна': (d) => updateDoc(doc(d, `${R}/users/eve/payouts/p`), { amount: 1 }),
  'чужа пошта у своїх контактах': (d) => setDoc(reg(d, 'eve'), { email: 'bob@x.ua' }, { merge: true }),
  'сміття у контактах': (d) => setDoc(reg(d, 'eve'), { junk: 'x'.repeat(1000) }, { merge: true }),
  'дата входу на мегабайт': (d) => setDoc(reg(d, 'eve'), { lastActive: 'x'.repeat(5000) }, { merge: true }),
  'зіпсована історія умов': (d) => setDoc(conf(d, 'eve'), { payHistory: 'x' }, { merge: true }),
};
for (const [name, attack] of Object.entries(DENIED)) it(`заборонено: ${name}`, () => assertFails(attack(eve())));

it('звичайний вхід і далі оновлює контакти, навіть зі старими полями', async () => {
  const profile = { userName: 'Єва', phone: '+380', coffeeShopName: 'К', age: '20', email: EMAIL, lastActive: new Date().toISOString() };
  await assertSucceeds(setDoc(reg(eve(), 'eve'), profile, { merge: true }));
  const novice = env.authenticatedContext('new', { email: 'new@x.ua', ...fresh }).firestore();
  await assertSucceeds(setDoc(reg(novice, 'new'), { ...profile, email: 'new@x.ua' }, { merge: true }));
  await assertSucceeds(setDoc(conf(eve(), 'eve'), { payHistory: [{ from: '2000-01-01', baseRate: 1 }], bonusTiers: [{ min: 0, percent: 0 }], anchorDate: '2026-12-01' }, { merge: true }));
  const boss = env.authenticatedContext('boss', { email: 'boss@x.ua', ...fresh }).firestore();
  await assertSucceeds(setDoc(reg(boss, 'eve'), { blocked: true }, { merge: true }));
});
