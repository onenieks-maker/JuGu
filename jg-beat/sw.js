/* JG:BEAT PWA 서비스 워커 (정적 GitHub Pages 배포 전용)
   · HTML/내비게이션: 네트워크 우선(새 빌드 즉시 반영) → 실패 시 캐시
   · 이미지·매니페스트 등 정적 자산: 캐시 우선 + 백그라운드 갱신(stale-while-revalidate)
   · 오디오(.mp3)·동영상(.mp4)과 Range 요청은 절대 가로채지 않는다
     → 브라우저 기본 스트리밍(206 Partial Content)을 그대로 사용해 백그라운드 재생·시크를 보존 */
const CACHE = 'jg-beat-v3';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './media/icon-192.png',
  './media/icon-512.png',
  './media/icon-512-maskable.png',
];
const CACHEABLE_EXT = /\.(?:png|jpe?g|webp|gif|svg|ico|css|js|webmanifest|json)$/i;
const BYPASS_MEDIA_EXT = /\.(?:mp3|mp4|m4a|aac|wav|flac|ogg|oga|opus|webm|mov)$/i;

async function precache() {
  const cache = await caches.open(CACHE);
  // 항목별로 실패를 흡수해 하나가 빠져도 전체 프리캐시가 무효화되지 않게 한다
  await Promise.all(CORE.map((u) => cache.add(u).catch(() => undefined)));
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // 미디어 스트리밍은 Service Worker가 가로채지 않는다 (Range/206 보존 → 백그라운드 재생·시크 안전)
  if (req.headers.has('range')) return;
  if (req.destination === 'audio' || req.destination === 'video') return;
  if (BYPASS_MEDIA_EXT.test(url.pathname)) return;

  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHTML) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  if (!CACHEABLE_EXT.test(url.pathname)) return;
  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
