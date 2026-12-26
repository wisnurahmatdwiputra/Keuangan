// Membuat web tetap bisa dibuka saat tidak ada internet.
const NAMA = 'keuangan-2', ISI = ['./', 'index.html', 'pengaturan.js', 'simpan.js', 'firebase.js', 'manifest.webmanifest', 'ikon-192.png', 'ikon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAMA).then(c => c.addAll(ISI)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('keuangan-') && x !== NAMA).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const s = r.clone(); caches.open(NAMA).then(c => c.put(e.request, s)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
