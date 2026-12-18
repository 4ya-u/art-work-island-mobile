// 오프라인에서도 열리게 — 앱 파일만 보관(구글 · 드라이브 요청은 건드리지 않음)
// 앱 파일을 바꾸면 VERSION을 올릴 것(그래야 폰이 새 파일을 받음)
const VERSION = 'awi-20261218-191954';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/sync.js', 'js/drive.js', 'js/config.js', 'js/theme.js', 'js/util.js', 'js/icons.js', 'js/demo.js', 'js/motion.js', 'js/friends.js',
  'js/views/main.js', 'js/views/calendar.js', 'js/views/memo.js', 'js/views/stats.js', 'js/views/panels.js', 'js/views/zoom.js', 'js/views/friends.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'awi-art').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// 같은 주소의 앱 파일: 먼저 인터넷에서(새 것), 안 되면 보관본
// GitHub Pages는 파일을 10분까지 브라우저에 두게 하므로(max-age=600) 늘 서버에 바뀌었는지 물어봄(no-cache — 안 바뀌었으면 304로 가벼움)
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
