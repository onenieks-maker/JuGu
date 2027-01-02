/* 삼국지: 천하무쌍 — 오프라인 캐시 서비스 워커
   · HTML/내비게이션: 네트워크 우선(새 빌드 즉시 반영) → 실패 시 캐시
   · 해시된 정적 자산: 캐시 우선
   · install: CORE + index.html 이 참조하는 해시 자산(js/css)까지 프리캐시 */
const CACHE = 'tkd-v17'
const CORE = [
  './',
  './index.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/bg/battlefield-dusk.webp',
  './assets/bg/war-room.webp',
  './assets/bg/battlefield-charge.webp',
  './assets/bg/fortress-siege.webp',
  './assets/bg/naval-yangtze.webp',
  './assets/bg/war-council.webp',
  './assets/audio/bgm_main.mp3',
  './assets/audio/bgm_battle.mp3',
  './assets/audio/bgm_boss.mp3',
  './assets/audio/vo_guanyu_eleven.mp3',
  './assets/audio/vo_cutscene_eleven.mp3',
  './story/story-engine.js',
  './story/story-data.js',
  './assets/tk-five-tigers.css',
  './assets/tk-five-tigers.js',
  './assets/tk-five-tigers-intro.mp4',
  './assets/generals/guanyu.webp',
  './assets/generals/zhangfei.webp',
  './assets/generals/zhaoyun.webp',
  './assets/generals/machao.webp',
  './assets/generals/huangzhong.webp',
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
  event.waitUntil(precache().then(() => self.skipWaiting()))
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

  // [v16] 영상·오디오 Range 요청은 가로채지 않는다 — 브라우저가 206 부분 응답을 직접 받게(캐시된 200 응답을 Range 요청에 돌려주면 일부 브라우저에서 재생 실패)
  if (request.headers.has('range')) return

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
