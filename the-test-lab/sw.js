/* The Test Lab service worker.
   Caches the site so it keeps working without a network connection.
   Every file is fetched from the network first and checked against the server,
   so a new deploy shows up on the next load. The cache is only used offline. */
const VERSION = 'the-test-lab-v8';
const BASE = new URL('./', self.registration.scope).pathname;

const PAGES = ['forms', 'dropdowns', 'checkboxes', 'buttons', 'alerts', 'windows', 'frames', 'links', 'storage',
  'tables', 'files', 'drag-drop', 'hover', 'keyboard', 'scrolling', 'svg-canvas', 'waits', 'widgets', 'shadow-dom',
  'login', 'secure', 'new-window', 'frame-single', 'frame-outer', 'frame-inner'];
const SCRIPTS = ['home', 'forms', 'dropdowns', 'checkboxes', 'buttons', 'alerts', 'windows', 'frames', 'links',
  'storage', 'tables', 'files', 'drag-drop', 'hover', 'keyboard', 'scrolling', 'svg-canvas', 'waits', 'widgets',
  'shadow-dom', 'login'];
const FONTS = ['plus-jakarta-sans-latin-400-normal', 'plus-jakarta-sans-latin-500-normal',
  'plus-jakarta-sans-latin-600-normal', 'plus-jakarta-sans-latin-700-normal', 'plus-jakarta-sans-latin-800-normal',
  'jetbrains-mono-latin-400-normal', 'jetbrains-mono-latin-500-normal'];
const APPS = ['bank', 'cloud', 'pay', 'tax', 'studio', 'mart'];

const ASSETS = [
  BASE, BASE + 'index.html', BASE + 'manifest.webmanifest',
  BASE + 'assets/css/styles.css', BASE + 'assets/js/layout.js', BASE + 'assets/img/favicon.svg',
  BASE + 'assets/files/sample.txt', BASE + 'assets/files/sample.json', BASE + 'assets/files/upload-me.txt',
  ...PAGES.map(p => `${BASE}pages/${p}.html`),
  ...SCRIPTS.map(s => `${BASE}assets/js/pages/${s}.js`),
  ...FONTS.map(f => `${BASE}assets/fonts/${f}.woff2`),
  ...APPS.flatMap(a => [`${BASE}apps/${a}/index.html`, `${BASE}apps/${a}/${a}.css`, `${BASE}apps/${a}/${a}.js`])
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.all(ASSETS.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => { /* skip missing file */ }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';

  // 'no-cache' makes the browser check with the server instead of reusing a
  // copy it saved earlier, so an old stylesheet or script never sticks around.
  event.respondWith(
    fetch(isPage ? req : new Request(req, { cache: 'no-cache' }))
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: !isPage })
        .then(hit => hit || (isPage ? caches.match(BASE + 'index.html') : Response.error())))
  );
});
