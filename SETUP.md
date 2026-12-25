# BaristaFlow: запуск і налаштування

## Запуск на комп'ютері
Потрібен Node.js 20.19 або новіший.

    npm install
    npm run dev        # відкрити локально
    npm run build      # готовий сайт у папці dist
    npm test           # перевірка розрахунків

`npm run dev` працює зі справжньою базою. Для тестової бази: `npm run emulators`
в одному вікні (потрібні firebase-tools і Java), `npm run dev:local` в іншому.
`npm run test:rules` перевіряє правила доступу.

## 1. Закрити базу (обов'язково)
Firebase Console → Firestore Database → Rules. Замініть усе вмістом
`firestore.rules` і натисніть Publish.

## 2. Призначити адміна
1. Firebase Console → Authentication → Users → скопіюйте User UID потрібної людини.
2. Firestore Database → Data → `artifacts` → `barista-flow-app` → колекція `admins`
   → документ із цим UID → поле `role` = `admin`.
3. Людина входить у свій звичайний акаунт, відкриває «Меню», унизу натискає
   «Інтерфейс розробника» і вводить пароль від цього ж акаунта.

Щоб забрати права, видаліть документ. Із застосунку змінити список неможливо.

## 3. Увімкнути Gemini в помічнику (за бажанням)
Без цього помічник рахує зарплату й відповідає на типові питання про каву сам.
З Gemini він розуміє довільні запитання.

1. Видаліть старий ключ Gemini в Google AI Studio: він був у коді сайту.
2. Firebase Console → AI Services → AI Logic → Get started → Gemini Developer API.
3. Security → App Check → зареєструйте вебзастосунок із reCAPTCHA Enterprise.
   Інструкція: https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider
4. Вставте отриманий site key у `src/config.js`, поле `RECAPTCHA_SITE_KEY`.
   Цей ключ публічний. Ключ Gemini в код не вставляйте ніколи.

## 4. Опублікувати
Сайт на Vercel оновлюється сам після кожної зміни в гілці `main` на GitHub.
Інші гілки отримують окреме посилання для перегляду.

Правила бази Vercel не публікує. Їх вставляють у Firebase Console (розділ 1) або командою:

    npx firebase-tools login
    npx firebase-tools deploy --only firestore:rules --project baristaflow-9183f
