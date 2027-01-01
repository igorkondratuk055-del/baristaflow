// Кешує лише файли самого застосунку. Дані барист сюди не потрапляють:
// їх зберігає Firestore і стирає при виході.
const CACHE = 'baristaflow-v4';

self.addEventListener('install', (event) => {
  // Одразу зберігаємо сторінку та її скрипти, щоб офлайн працював уже після першого візиту.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch('/', { cache: 'no-cache' });
    const html = await page.clone().text();
    await cache.put('/', page);
    await cache.addAll([...new Set(html.match(/\/assets\/[\w.-]+/g) || [])]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/game/')) return; // гра окрема: її сторінка не повинна замінити збережений застосунок

  const save = (key) => (response) => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)));
    }
    return response;
  };

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(save('/')).catch(() => caches.match('/')));
  } else if (url.pathname.startsWith('/assets/')) {
    // Імена файлів містять хеш, тож кеш завжди актуальний.
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then(save(request))));
  } else {
    event.respondWith(fetch(request).then(save(request)).catch(() => caches.match(request)));
  }
});
