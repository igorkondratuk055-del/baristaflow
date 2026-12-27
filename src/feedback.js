import { runTransaction, serverTimestamp } from 'firebase/firestore';
import { db, paths } from './firebase.js';

// Одне повідомлення на день: номер дня є в назві документа, і правила бази не дають створити другий.
// Транзакція йде одразу на сервер, тож людина бачить справжній результат, а не запис у кеші.
export async function sendFeedback(user, kind, text) {
  const id = `${user.uid}_${Math.floor(Date.now() / 86_400_000)}_0`;
  await runTransaction(db, async (tx) => {
    tx.set(paths.feedback(id), { uid: user.uid, kind, text, status: 'new', createdAt: serverTimestamp() });
  }, { maxAttempts: 1 });
  notify(user, id);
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
