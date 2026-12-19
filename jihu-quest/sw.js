/* JIHU QUEST 오프라인 지원 서비스 워커 (독립 웹 배포용) */
const CACHE = 'jihu-quest-v2'
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/audio/bgm_adventure.mp3',
  './assets/audio/bgm_battle.mp3',
  './assets/audio/bgm_adventure_epic.mp3',
  './assets/audio/bgm_battle_epic.mp3',
  './assets/audio/bgm_boss.mp3',
]

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => undefined))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit
      return fetch(req)
        .then((res) => {
          if (res.ok && (req.url.endsWith('.js') || req.url.endsWith('.css') || req.url.endsWith('.webp') || req.url.endsWith('.mp3'))) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined)
          }
          return res
        })
        .catch(() => caches.match('./index.html'))
    }),
  )
})
