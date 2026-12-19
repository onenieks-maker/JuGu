/* 삼국지: 천하무쌍 — 오프라인 캐시 서비스 워커
   · HTML/내비게이션: 네트워크 우선(새 빌드 즉시 반영) → 실패 시 캐시
   · 해시된 정적 자산: 캐시 우선
*/
const CACHE = 'tkd-v3'
const CORE = [
  './',
  './index.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/bg/battlefield-dusk.webp',
  './assets/bg/war-room.webp',
  './assets/audio/bgm_main.mp3',
  './assets/audio/bgm_battle.mp3',
  './assets/audio/bgm_boss.mp3',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE).catch(() => undefined))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith('http')) return
  const isHTML =
    request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')

  if (isHTML) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
          return response
        })
        .catch(() => caches.match(request).then((r) => r || caches.match('./index.html'))),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request)
        .then((response) => {
          if (response.ok && new URL(request.url).origin === location.origin) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => Response.error())
    }),
  )
})
