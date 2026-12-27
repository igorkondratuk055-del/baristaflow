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

Пароль у «Інтерфейсі розробника» діє 4 години, потім база просить його знову.

Щоб забрати права, видаліть документ. Із застосунку змінити список неможливо.

## 3. Підключити ШІ-помічника (Gemini)
Ключ живе лише на сервері Vercel. У код чи на GitHub його не вставляйте ніколи.

1. https://aistudio.google.com/apikey: видаліть старі ключі, створіть новий.
2. Vercel → проєкт `baristaflow` → Settings → Environment Variables:
   назва `GEMINI_API_KEY`, значення: новий ключ. Save.
3. Deployments → останній → Redeploy.

Перевірка: https://baristaflow-flame.vercel.app/api/assistant має показати `ok`.
`not_connected`: ключа немає або не було Redeploy.

Помічник працює лише для тих, хто підтвердив пошту й 18 років, і не працює в ЄЕЗ,
Швейцарії та Британії: цього вимагають умови безкоштовного Gemini
(https://ai.google.dev/gemini-api/terms). Суми й графік барист до ШІ не йдуть.
Локально (`npm run dev`) сервера помічника немає, тож відповідає вбудована пам'ять.

## 4. Сповіщення про пропозиції в Telegram (за бажанням)
Без цього кроку пропозиції все одно видно в адмін-панелі.

1. У Telegram відкрийте @BotFather, надішліть `/newbot`, дайте боту назву. Він видасть токен.
2. Відкрийте свого бота й натисніть Start, інакше він не зможе вам писати.
3. Дізнайтеся свій номер чату, наприклад у @userinfobot.
4. Vercel → `baristaflow` → Settings → Environment Variables: `TELEGRAM_BOT_TOKEN` (токен)
   і `TELEGRAM_CHAT_ID` (номер чату). Потім Redeploy.

Токен нікому не надсилайте й не вставляйте в код. Імен і контактів бот не передає.

## 5. Опублікувати
Сайт на Vercel оновлюється сам після кожної зміни в гілці `main` на GitHub.
Інші гілки отримують окреме посилання для перегляду.

Правила бази Vercel не публікує. Їх вставляють у Firebase Console (розділ 1) або командою:

    npx firebase-tools login
    npx firebase-tools deploy --only firestore:rules --project baristaflow-9183f
