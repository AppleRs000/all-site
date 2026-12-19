// 楽しく考えよう！ Service Worker
const CACHE = 'all-site-v4';
const PRECACHE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ネット優先、だめならキャッシュ（?t=... を無視して同じ1つのキャッシュに保存）
function networkFirst(req, key) {
  return fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
    return res;
  }).catch(() => caches.match(key).then(r => r || Response.error()));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // sites.json / oyasumi.json（おやすみ設定）/ kinenbi.json（今日は何の日）/ gyoji.json（今日の行事）は、いつも最新を読みにいく
  if (/\/(sites|oyasumi|kinenbi|gyoji)\.json$/.test(url.pathname)) {
    e.respondWith(networkFirst(req, url.origin + url.pathname));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, req).then(r => r.type === 'error' ? caches.match('./') : r));
    return;
  }
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
