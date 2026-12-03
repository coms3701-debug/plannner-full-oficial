// Planner Full — Service Worker
// Estratégia "cache primeiro": o app abre na hora a partir do que já está salvo no celular
// (inclusive sem internet) e se atualiza em segundo plano. A versão nova aparece na próxima abertura.
const CACHE_NAME = 'planner-full-v4';
const APP_SHELL = ['/', '/index.html', '/manifest.json', '/icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const isFirebaseOrGoogle = (url) =>
  url.includes('firestore') ||
  url.includes('googleapis.com') ||
  url.includes('identitytoolkit') ||
  url.includes('securetoken') ||
  url.includes('firebase') ||
  url.includes('gstatic.com') ||
  url.includes('accounts.google.com') ||
  url.includes('apis.google.com');

// Busca na rede e guarda no cache (só respostas válidas do próprio app)
const fetchAndCache = (request, cacheKey) =>
  fetch(request).then((response) => {
    if (response && response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey || request, copy));
    }
    return response;
  });

// Baixa a página nova e TODOS os arquivos que ela usa antes de trocar a versão salva —
// assim o app nunca fica "meio atualizado" (e em branco) quando abrir sem internet.
const updateAppShell = async (request) => {
  const response = await fetch(request);
  if (!response || response.status !== 200 || response.type !== 'basic') return response;
  const html = await response.clone().text();
  const assets = Array.from(new Set((html.match(/\/assets\/[^"'\s)]+/g) || [])));
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(assets.map(async (a) => {
    if (!(await cache.match(a))) await cache.add(a);
  }));
  await cache.put('/index.html', response.clone());
  // Remove arquivos de versões antigas que a página atual não usa mais
  const keys = await cache.keys();
  await Promise.all(keys.map((req) => {
    const path = new URL(req.url).pathname;
    return path.startsWith('/assets/') && !assets.includes(path) ? cache.delete(req) : null;
  }));
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // BLINDAGEM: Firebase/Google seguem direto pela rede (login e sincronização)
  if (isFirebaseOrGoogle(request.url) || url.origin !== self.location.origin) return;

  // Abertura do app (navegação): devolve a página salva na hora e atualiza em segundo plano
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('/index.html').then((cached) => {
        const network = updateAppShell(request).catch(() => cached);
        if (cached) {
          event.waitUntil(network.catch(() => {}));
          return cached;
        }
        return network;
      })
    );
    return;
  }

  // Arquivos do app (JS/CSS/ícones): cache primeiro; os de /assets/ têm nome único por versão
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        if (!url.pathname.startsWith('/assets/')) {
          event.waitUntil(fetchAndCache(request).catch(() => {}));
        }
        return cached;
      }
      return fetchAndCache(request);
    })
  );
});
