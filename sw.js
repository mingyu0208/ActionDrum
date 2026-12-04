// ActionDrum service worker
// - 앱 화면(index.html)은 인터넷이 되면 항상 새 버전을 받고, 끊기면 저장해 둔 것을 쓴다.
// - 드럼 소리(kits/)와 아이콘은 한 번 받으면 저장해 두고 다시 받지 않는다.
// - 유튜브·글꼴 같은 다른 사이트 요청은 건드리지 않는다.
const VERSION = 'actiondrum-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 소리 파일·아이콘: 저장본 우선
  if (url.pathname.includes('/kits/') || url.pathname.includes('/icons/')) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // 화면과 나머지: 인터넷 우선, 안 되면 저장본
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
