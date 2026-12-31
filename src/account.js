import { EmailAuthProvider, deleteUser, reauthenticateWithCredential } from 'firebase/auth';
import { deleteDoc, getDocsFromServer } from 'firebase/firestore';
import { leaving, logoutAndWipe, paths } from './firebase.js';
import { MAIN_JOB } from './lib/payroll.js';

// Стирає все, що належить людині, а тоді сам вхід. Якщо щось обірвалося, можна просто повторити.
// Профіль іде перед виплатами й реєстром: правила віддають їх лише тоді, коли профілю вже немає.
export async function deleteAccount(user, password) {
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  await user.getIdToken(true);
  const { uid } = user;
  const jobs = await getDocsFromServer(paths.jobs(uid));
  const read = async (path) => (await Promise.all([MAIN_JOB, ...jobs.docs.map((d) => d.id)].map((job) => getDocsFromServer(path(uid, job))))).flatMap((s) => s.docs);
  const [shifts, payouts] = await Promise.all([read(paths.shifts), read(paths.payouts)]);
  const wipe = async (docs) => {
    for (let i = 0; i < docs.length; i += 20) await Promise.all(docs.slice(i, i + 20).map((d) => deleteDoc(d.ref)));
  };
  await wipe(shifts);
  await deleteDoc(paths.settings(user.uid));
  await wipe(payouts);
  await wipe(jobs.docs);
  await deleteDoc(paths.registry(user.uid));
  leaving.now = true;
  try {
    await deleteUser(user);
  } catch (err) {
    leaving.now = false;
    throw err;
  }
  await logoutAndWipe();
}
