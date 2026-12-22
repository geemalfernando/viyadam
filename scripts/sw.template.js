/* The real file is made by scripts/build-sw.mjs. */
const APP = 'app-__VERSION__';
const OCR = 'ocr-v1'; // the big text-reading files, saved the first time a bill is read
const URLS = __URLS__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP).then((cache) => cache.addAll(URLS.map((url) => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('app-') && k !== APP).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function page(request) {
  // Pages: newest version first, saved copy when offline.
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(APP);
    const path = new URL(request.url).pathname;
    return (await cache.match(path)) ?? (await cache.match('/month')) ?? Response.error();
  }
}

async function saved(request, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && name === OCR) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else event.respondWith(saved(request, url.pathname.startsWith('/ocr/') ? OCR : APP));
});
