/* Service worker: abre o app sem internet. Gerado pelo build (não edite o arquivo em public/). */
const V = 'loja-__HASH__';
const SHELL = __SHELL__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  // API e funções: sempre pela rede, nunca do cache
  if (u.origin === location.origin && (u.pathname.startsWith('/api/') || u.pathname.startsWith('/.netlify/'))) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then((x) => { const c = x.clone(); caches.open(V).then((ch) => ch.put('/index.html', c)); return x; })
      .catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((x) => {
    if (x && (x.ok || x.type === 'opaque')) { const c = x.clone(); caches.open(V).then((ch) => ch.put(r, c)); }
    return x;
  })));
});
