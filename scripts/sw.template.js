/* The real file is made by scripts/build-sw.mjs. */
const APP = 'app-__VERSION__';
const OCR = 'ocr-v1'; // the big text-reading files, saved the first time a bill is read
const URLS = __URLS__;

// A new version starts working right away. The version before it is kept too, because a page
// that is already open may still need its own old files for the next screen.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP).then((cache) => cache.addAll(URLS.map((url) => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys() // oldest first
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('app-') && k !== APP).slice(0, -1).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const SLOW = 3000;

async function page(request) {
  // Ask the site first, so a refresh always shows the newest version.
  // With no internet, or a very slow one, open the saved page.
  const cache = await caches.open(APP);
  const copy = (await cache.match(new URL(request.url).pathname)) ?? (await cache.match('/month'));
  const online = fetch(request);
  online.catch(() => {});
  if (!copy) return online;
  const slow = new Promise((done) => setTimeout(() => done(copy), SLOW));
  return Promise.race([online.catch(() => copy), slow]);
}

async function saved(request, name) {
  const cache = await caches.open(name);
  const hit = (await cache.match(request, { ignoreSearch: true })) ?? (await caches.match(request, { ignoreSearch: true }));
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
