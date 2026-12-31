/* JIHU QUEST 오프라인 지원 서비스 워커 (독립 웹 배포용)
   · HTML/내비게이션: 네트워크 우선(새 빌드 즉시 반영) → 실패 시 캐시
   · 정적 자산: 캐시 우선 → 없으면 네트워크 후 캐시
   · install: CORE + index.html 이 참조하는 해시 자산(js/css)까지 프리캐시 */
const CACHE = 'jihu-quest-v8'
const CORE = [
  './',
  './index.html',
  './assets/audio/bgm_adventure.mp3',
  './assets/audio/bgm_battle.mp3',
  './assets/audio/bgm_adventure_epic.mp3',
  './assets/audio/bgm_battle_epic.mp3',
  './assets/audio/bgm_boss.mp3',
  './assets/audio/speech_ko.mp3',
  './assets/audio/speech_en.mp3',
  './assets/jq-speech-data.js',
  './story/story-engine.js',
  './story/story-data.js',
]

async function precache() {
  const cache = await caches.open(CACHE)
  // 항목별로 실패를 흡수해 하나가 빠져도 전체 프리캐시가 무효화되지 않게 한다
  await Promise.all(CORE.map((u) => cache.add(u).catch(() => undefined)))
  try {
    const res = await fetch('./index.html', { cache: 'reload' })
    if (res && res.ok) {
      const html = await res.clone().text()
      const refs = html.match(/\.\/assets\/[^"')\s]+\.(?:js|css)/g) || []
      await Promise.all(refs.map((u) => cache.add(u).catch(() => undefined)))
    }
  } catch (e) {}
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(precache())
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
  const isHTML =
    req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')

  if (isHTML) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined)
          return res
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))),
    )
    return
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit
      return fetch(req)
        .then((res) => {
          if (res.ok && (req.url.endsWith('.js') || req.url.endsWith('.css') || req.url.endsWith('.webp') || req.url.endsWith('.mp3') || req.url.endsWith('.svg') || req.url.endsWith('.png'))) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined)
          }
          return res
        })
        .catch(() => caches.match('./index.html'))
    }),
  )
})
