// Конфігурація Firebase публічна за задумом: вона лише вказує на проєкт.
// Дані захищають правила у firestore.rules, а не ці значення.
export const firebaseConfig = {
  apiKey: 'AIzaSyDN9A82W924F4eHSEqojdITysdpQfJlxHQ',
  authDomain: 'baristaflow-9183f.firebaseapp.com',
  projectId: 'baristaflow-9183f',
  storageBucket: 'baristaflow-9183f.firebasestorage.app',
  messagingSenderId: '828704929286',
  appId: '1:828704929286:web:31d465ec10397c6cef7587',
};

export const APP_ID = 'barista-flow-app';

// Публічний ключ reCAPTCHA Enterprise для App Check. Вмикає Gemini в помічнику.
// Поки порожньо, помічник відповідає вбудованими розрахунками. Див. SETUP.md.
export const RECAPTCHA_SITE_KEY = '';
export const AI_MODEL = 'gemini-3.8-flash';

export const DONATE_URL = 'https://send.monobank.ua/jar/7uXT3vwLLv';
export const USE_EMULATORS = import.meta.env.MODE === 'emulator';
