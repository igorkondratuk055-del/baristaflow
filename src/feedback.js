import { runTransaction, serverTimestamp } from 'firebase/firestore';
import { db, paths } from './firebase.js';

export const PER_DAY = 5;

// Номер у назві документа обмежує кількість повідомлень на день, це перевіряють правила бази.
// Транзакція йде одразу на сервер, тож людина бачить справжній результат, а не запис у кеші.
export async function sendFeedback(user, kind, text) {
  const day = Math.floor(Date.now() / 86_400_000);
  for (let n = 0; ; n += 1) {
    const id = `${user.uid}_${day}_${n}`;
    try {
      await runTransaction(db, async (tx) => {
        tx.set(paths.feedback(id), { uid: user.uid, kind, text, status: 'new', createdAt: serverTimestamp() });
      }, { maxAttempts: 1 });
      notify(user, id);
      return;
    } catch (err) {
      if (err.code !== 'permission-denied' || n + 1 >= PER_DAY) throw err;
    }
  }
}

// Сповіщення в Telegram. Повідомлення вже збережене, тож помилка тут нічого не псує.
async function notify(user, id) {
  try {
    await fetch('/api/feedback', {
      method: 'POST',
      keepalive: true,
      headers: { authorization: `Bearer ${await user.getIdToken()}`, 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  } catch (err) {
    console.warn('Сповіщення не надіслано:', err.name);
  }
}
