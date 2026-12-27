import { EmailAuthProvider, deleteUser, reauthenticateWithCredential } from 'firebase/auth';
import { deleteDoc, getDocsFromServer } from 'firebase/firestore';
import { leaving, logoutAndWipe, paths } from './firebase.js';

// Стирає все, що належить людині, а тоді сам вхід. Якщо щось обірвалося, можна просто повторити.
// Профіль іде перед виплатами й реєстром: правила віддають їх лише тоді, коли профілю вже немає.
export async function deleteAccount(user, password) {
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  await user.getIdToken(true);
  const [shifts, payouts] = await Promise.all([paths.shifts(user.uid), paths.payouts(user.uid)].map((c) => getDocsFromServer(c)));
  const wipe = async (docs) => {
    for (let i = 0; i < docs.length; i += 20) await Promise.all(docs.slice(i, i + 20).map((d) => deleteDoc(d.ref)));
  };
  await wipe(shifts.docs);
  await deleteDoc(paths.settings(user.uid));
  await wipe(payouts.docs);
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
