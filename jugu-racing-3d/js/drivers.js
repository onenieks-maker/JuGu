/*! ══════════════════════════════════════════════════════════════════════════
   JuGu Drivers v2.0 — 오리지널 5인 레이싱 크루 (2027-01-01 고화질 2차 폴리싱)
   ──────────────────────────────────────────────────────────────────────────
   · v1.0 의 절차적 로우폴리 3D 피규어 빌더(build3D)는 제거 — 쇼룸은
     고해상도 투명 전신 스탠딩 일러스트(assets/drivers/stand/<id>.webp)를
     시네마틱 빌보드 레이어로 배치한다(js/showroom.js).
   · 포트레이트(assets/drivers/<id>.webp): 투명 배경 버스트 480×640 WebP —
     차고 카드·스테이지 카드·HUD 칩에서 다크 그라디언트 위에 표시.
   · 외부 IP 명칭/로고 없음 · 전 에셋 로컬 · 외부 CDN 0.
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  if (root.JGRDrivers && root.JGRDrivers.__jgr) return;

  var VERSION = '2.0.0';
  var BASE = './assets/drivers/';

  var DEFS = [
    { id: 'luna',  name: '루나',  role: '스트리트 튜너', tag: '밸런스', height: 1.70, accent: '#8f7cff', accent2: '#c9bfff' },
    { id: 'kairo', name: '카이로', role: '팀 후드 레이서', tag: '스퍼트', height: 1.79, accent: '#35c9dd', accent2: '#9ff0fb' },
    { id: 'rei',   name: '레이',  role: '제복 레이서',   tag: '테크',   height: 1.69, accent: '#d8b25a', accent2: '#ffe6a8' },
    { id: 'bruno', name: '볼트',  role: '파워 트레이너', tag: '파워',   height: 1.90, accent: '#39d2e6', accent2: '#b5f4ff' },
    { id: 'mika',  name: '미카',  role: '치프 메카닉',   tag: '서포트', height: 1.62, accent: '#e07a34', accent2: '#ffc28f' }
  ];

  function get(id) {
    for (var i = 0; i < DEFS.length; i++) if (DEFS[i].id === id) return DEFS[i];
    return DEFS[0];
  }
  function stand(id) { return BASE + 'stand/' + get(id).id + '.webp'; }
  function portrait(id) { return BASE + get(id).id + '.webp'; }

  root.JGRDrivers = { __jgr: true, version: VERSION, DEFS: DEFS, get: get, stand: stand, portrait: portrait };
})(typeof window !== 'undefined' ? window : this);
