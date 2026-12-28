/* HEROES: SKY WAR — core.js : 상수 · 유틸 · 세이브(localStorage) · 뷰포트 계측 */
(function () {
  'use strict';
  var SW = window.SW = window.SW || {};

  SW.VERSION = '0.8.0-balance-boss-1229';
  SW.TAU = Math.PI * 2;
  SW.VIEW_H = 100;                 // 화면 세로 = 100 월드 유닛 (가로는 화면 비율에 따라)
  SW.DEG = Math.PI / 180;

  SW.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  SW.lerp = function (a, b, t) { return a + (b - a) * t; };
  SW.rand = function (a, b) { return a + Math.random() * (b - a); };
  SW.randInt = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  SW.pick = function (arr) { return arr[(Math.random() * arr.length) | 0]; };
  SW.fmt = function (n) { return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  SW.pad = function (n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; };
  SW.dist = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); };
  SW.dist2 = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
  SW.easeOut = function (t) { t = SW.clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };
  SW.now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };

  /* ============ 햅틱(진동) — HEROES: RISE OF LEGENDS 계열 ×0.60 (v0.5.2 진동 -40%) ============
   * · v0.5.1 의 HEROES VIB_PATTERNS(6단계) 각 펄스 길이를 ×0.60(진동 -40%) 한 값이다.
   *     HEROES tier0 [8] → [5] · tier1 [14,10,12] → [8,6,7] · tier2 [24,14,24] → [14,8,14]
   *     tier3 [34,20,40] → [20,12,24] · tier4 [55,30,90,30,140] → [33,18,54,18,84]
   *     tier5 [80,50,160,50,240,60,320] → [48,30,96,30,144,36,192]
   * · 특수기(전술/지원/필살)는 발동 순간마다 반드시 1회 재생한다(micro · 스로틀 없음).
   * · 명중·격파·피격·게이지 알림 같은 잦은 이벤트는 event(kind) 로 gap(ms) 스로틀 +
   *   특수기 여운(G.calmT) 동안 억제해 강한 패턴을 잔진동이 덮어쓰지 않게 한다.
   * · 미지원 환경/차단된 경우 조용히 무시하고, QA 검증용 호출 기록을 남긴다.
   * ===================================================================== */
  SW.HAPTIC_PATTERNS = {
    hit:       [5],                                /* HEROES tier0 ×0.60 — 일반 명중 */
    combo:     [8, 6, 7],                          /* HEROES tier1 ×0.60 — 연속 격파 */
    damage:    [8, 6, 7],                          /* HEROES tier1 ×0.60 — 피격(vibrate(1,60)) */
    ready:     [8, 6, 7],                          /* HEROES tier1 ×0.60 — 궁극기 게이지 100%(vibrate(1,50)) */
    tac:       [14, 8, 14],                        /* HEROES tier2 ×0.60 — 전술 EMP */
    heavy:     [14, 8, 14],                        /* HEROES tier2 ×0.60 — 강타격 */
    sup:       [20, 12, 24],                       /* HEROES tier3 ×0.60 — 지원 드론·회복·방어막 */
    crit:      [20, 12, 24],                       /* HEROES tier3 ×0.60 — 크리티컬·보스 강타 */
    ult:       [33, 18, 54, 18, 84],               /* HEROES tier4 ×0.60 — 필살(궁극기) 발동 */
    bossIn:    [33, 18, 54, 18, 84],               /* HEROES tier4 ×0.60 — 보스 등장 */
    clear:     [48, 30, 96, 30, 144, 36, 192],     /* HEROES tier5 ×0.60 — 보스 처치·페이즈 전환 */
    cinematic: [48, 30, 96, 30, 144, 36, 192]      /* HEROES tier5 ×0.60 — 5% 초레어 시네마틱 */
  };
  SW.HAPTIC_LABELS = {
    hit: '일반 명중', combo: '연속 격파', damage: '피격', ready: '궁극기 준비', tac: '전술 EMP', heavy: '강타격',
    sup: '지원 드론', crit: '크리티컬', ult: '필살기', bossIn: '보스 등장', clear: '보스 처치·페이즈', cinematic: '초레어 시네마틱'
  };
  SW.VIBE_SCALE = 0.60;                                                                      /* v0.5.2 진동 -40% (HEROES 펄스·tremor 진폭 ×0.60) */
  SW.HAPTIC_GAP = { hit: 200, combo: 90, damage: 120, ready: 500, heavy: 160, crit: 200 };   /* 잦은 이벤트 스로틀(ms) */
  SW.HAPTIC_MINOR = { hit: 1, combo: 1, damage: 1, ready: 1, heavy: 1, crit: 1 };            /* 여운(calmT) 중 억제 대상 */
  SW.haptic = {
    log: [], lastAt: {},
    micro: function (kind) { return SW.haptic.fire(kind || 'tac', 0, 'special'); },
    event: function (kind, gapMs) {
      var gap = (gapMs != null) ? gapMs : (SW.HAPTIC_GAP[kind] || 0);
      return SW.haptic.fire(kind, gap, 'event');
    },
    fire: function (kind, gapMs, src) {
      kind = kind || 'tac';
      var now = SW.now();
      if (SW.HAPTIC_MINOR[kind]) {
        var g = SW.game && SW.game.G;
        if (g && g.calmT > 0) return null;                 /* 특수기·필살기 패턴이 울리는 동안은 잔진동을 내지 않는다 */
        if (gapMs && SW.haptic.lastAt[kind] && (now - SW.haptic.lastAt[kind]) < gapMs) return null;
      }
      SW.haptic.lastAt[kind] = now;
      var pattern = SW.HAPTIC_PATTERNS[kind] || SW.HAPTIC_PATTERNS.hit;
      var total = 0;
      if (typeof pattern === 'number') total = pattern;
      else for (var i = 0; i < pattern.length; i++) total += pattern[i];
      var supported = (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function');
      var rec = { t: Math.round(now), kind: kind, label: SW.HAPTIC_LABELS[kind] || kind, pattern: pattern, totalMs: total, src: src || 'special', supported: supported, ok: false };
      if (supported) { try { rec.ok = navigator.vibrate(pattern) !== false; } catch (e) { rec.ok = false; } }
      SW.haptic.log.push(rec);
      if (SW.haptic.log.length > 48) SW.haptic.log.shift();
      return rec;
    },
    reset: function () { SW.haptic.log.length = 0; SW.haptic.lastAt = {}; }
  };

  /* 날짜 문자열 (랭킹 기록용) */
  SW.stamp = function (d) {
    d = d || new Date();
    return d.getFullYear() + '.' + SW.pad(d.getMonth() + 1, 2) + '.' + SW.pad(d.getDate(), 2) + ' ' + SW.pad(d.getHours(), 2) + ':' + SW.pad(d.getMinutes(), 2);
  };

  /* ============ 세이브 (localStorage) ============ */
  var KEY = 'skw_save_v1';
  SW.KEY = KEY;

  /* ============ 3-프로필 저장 슬롯 (지후 · 아빠 · 게스트) ============
   * · 지후 = 기존 키(skw_save_v1) 그대로 승계 → 기존 세이브 100% 보존(마이그레이션 불필요)
   * · 아빠·게스트 = 독립 키 · 활성 프로필은 skw_active_profile_v1 에 저장(없으면 '지후')
   * ============================================================ */
  SW.ACTIVE_PROFILE_KEY = 'skw_active_profile_v1';
  SW.PROFILES = [
    { id: 'jihu',  name: '지후',   badge: '👤 지후',   avatar: '지', color: '#ff3b5c', key: KEY },
    { id: 'dad',   name: '아빠',   badge: '👤 아빠',   avatar: '아', color: '#38bdf8', key: 'skw_save_profile_dad_v1' },
    { id: 'guest', name: '게스트', badge: '👤 게스트', avatar: '게', color: '#4ade80', key: 'skw_save_profile_guest_v1' }
  ];
  var activeProfileId = null;
  SW.findProfile = function (id) {
    for (var i = 0; i < SW.PROFILES.length; i++) if (SW.PROFILES[i].id === id) return SW.PROFILES[i];
    return SW.PROFILES[0];
  };
  SW.initProfile = function () {
    var saved = null;
    try { saved = localStorage.getItem(SW.ACTIVE_PROFILE_KEY); } catch (e) { }
    activeProfileId = SW.findProfile(saved).id;
    return activeProfileId;
  };
  SW.currentProfile = function () {
    if (!activeProfileId) SW.initProfile();
    return SW.findProfile(activeProfileId);
  };
  SW.profileKey = function (id) { return SW.findProfile(id || activeProfileId || SW.initProfile()).key; };
  SW.switchProfile = function (id) {
    var target = SW.findProfile(id);
    if (!target || target.id !== id) return { ok: false, changed: false, msg: '프로필을 찾을 수 없습니다.' };
    if (!activeProfileId) SW.initProfile();
    if (target.id === activeProfileId) return { ok: true, changed: false, profile: target };
    SW.writeSave();                    /* 현재 프로필을 먼저 저장한 뒤 전환 */
    activeProfileId = target.id;
    try { localStorage.setItem(SW.ACTIVE_PROFILE_KEY, target.id); } catch (e) { }
    var s = SW.loadSave();
    SW.writeSave();                    /* 새 프로필이면 기본 세이브를 즉시 생성해 둔다 */
    return { ok: true, changed: true, profile: target, save: s };
  };
  SW.profileSummaries = function () {
    if (!activeProfileId) SW.initProfile();
    return SW.PROFILES.map(function (p) {
      var o = null;
      if (p.id === activeProfileId && SW.save) o = SW.save;
      else {
        try { var raw = localStorage.getItem(p.key); if (raw) o = JSON.parse(raw); } catch (e) { o = null; }
      }
      if (o && typeof o !== 'object') o = null;
      var hasData = !!(o && ((Number(o.runs) || 0) > 0 || (Number(o.best) || 0) > 0 || (Array.isArray(o.clearedStages) && o.clearedStages.length > 0) || (Array.isArray(o.unlockedShips) && o.unlockedShips.length > 1)));
      return {
        id: p.id, name: p.name, badge: p.badge, avatar: p.avatar, color: p.color, key: p.key,
        active: p.id === activeProfileId, hasData: hasData,
        best: o ? Math.max(0, Number(o.best) || 0) : 0,
        runs: o ? Math.max(0, Number(o.runs) || 0) : 0,
        kills: o ? Math.max(0, Number(o.kills) || 0) : 0,
        bestStage: o ? Math.max(0, Number(o.bestStage) || 0) : 0,
        cleared: o && Array.isArray(o.clearedStages) ? o.clearedStages.length : 0,
        ships: o && Array.isArray(o.unlockedShips) && o.unlockedShips.length ? o.unlockedShips.length : 1
      };
    });
  };

  SW.defaultSave = function () {
    return {
      v: 1, best: 0, totalScore: 0, runs: 0, kills: 0, bestStage: 0, playSec: 0,
      unlockedShips: ['arc'], clearedStages: [], ranking: [],
      sfx: true, bgm: true, storySeen: [], lastShip: 'arc', lastStage: 0,
      quality: 'auto'   /* [v0.7.0 Phase 2] Mini3D 화질: auto | high | medium | low — 기존 세이브에는 없어도 기본 auto 로 호환 */
    };
  };

  SW.loadSave = function () {
    if (!activeProfileId) SW.initProfile();
    var s = SW.defaultSave();
    try {
      var raw = localStorage.getItem(SW.profileKey());
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          ['best', 'totalScore', 'runs', 'kills', 'bestStage', 'playSec', 'lastStage'].forEach(function (k) {
            if (typeof o[k] === 'number' && isFinite(o[k]) && o[k] >= 0) s[k] = o[k];
          });
          if (Array.isArray(o.unlockedShips)) {
            s.unlockedShips = o.unlockedShips.filter(function (x) { return typeof x === 'string'; });
          }
          if (typeof s.bestStage === 'number') s.bestStage = Math.min((SW.STAGE_COUNT || 200) - 1, s.bestStage);
          if (Array.isArray(o.clearedStages)) {
            /* 200스테이지 확장: 기존 0~49(50스테이지) 클리어 기록은 인덱스 그대로 STAGE 01~50 클리어로 100% 보존된다 */
            var seenCleared = {};
            s.clearedStages = o.clearedStages.filter(function (x) {
              if (typeof x !== 'number' || x < 0 || x >= (SW.STAGE_COUNT || 200) || !isFinite(x)) return false;
              x = Math.floor(x); if (seenCleared[x]) return false; seenCleared[x] = 1; return true;
            });
          }
          if (Array.isArray(o.ranking)) {
            s.ranking = o.ranking.filter(function (r) { return r && typeof r.score === 'number'; }).slice(0, 10);
          }
          if (typeof o.sfx === 'boolean') s.sfx = o.sfx;
          if (typeof o.bgm === 'boolean') s.bgm = o.bgm;
          if (typeof o.quality === 'string' && ['auto', 'high', 'medium', 'low'].indexOf(o.quality) >= 0) s.quality = o.quality;
          if (Array.isArray(o.storySeen)) {
            /* storySeen: 시청한 스토리(챕터 0~4) 인덱스 — 구버전(스테이지 0~4)과 값 체계가 같다 */
            s.storySeen = o.storySeen.filter(function (x) { return typeof x === 'number' && x >= 0 && x < 5; });
          }
          if (typeof o.lastShip === 'string') s.lastShip = o.lastShip;
        }
      }
    } catch (e) { /* 사생활 보호 모드 등 저장 불가 → 기본값으로 계속 */ }
    if (s.unlockedShips.indexOf('arc') < 0) s.unlockedShips.unshift('arc');
    SW.save = s;
    SW.profile = SW.currentProfile();
    return s;
  };

  SW.writeSave = function () {
    if (!SW.save) return;
    try { localStorage.setItem(SW.profileKey(), JSON.stringify(SW.save)); } catch (e) { /* 무시 */ }
  };

  /* 누적 점수·클리어 기록으로 기체 해금 판정 */
  SW.refreshUnlocks = function (silent) {
    var s = SW.save; if (!s) return [];
    var newly = [];
    var ships = SW.SHIPS || [];
    for (var i = 0; i < ships.length; i++) {
      var d = ships[i];
      if (s.unlockedShips.indexOf(d.id) >= 0) continue;
      var u = d.unlock || {}, ok = false;
      if (u.stage != null && s.clearedStages.indexOf(u.stage) >= 0) ok = true;
      if (u.score != null && s.totalScore >= u.score) ok = true;
      if (ok) { s.unlockedShips.push(d.id); newly.push(d); }
    }
    if (newly.length) SW.writeSave();
    return newly;
  };

  SW.stageUnlocked = function (idx) {
    var s = SW.save;
    if (idx <= 0) return true;
    if (idx >= SW.STAGE_COUNT) return false;
    return s.clearedStages.indexOf(idx - 1) >= 0 || s.bestStage >= idx;
  };

  /* 챕터(전선) 해금: 그 챕터의 첫 스테이지(10스테이지 단위 · 20전선 0~19)가 개방됐는지 */
  SW.chapterUnlocked = function (c) { return SW.stageUnlocked(c * 10); };

  /* 랭킹 등록: 상위 8개 유지 */
  SW.addRanking = function (entry) {
    var s = SW.save;
    s.ranking.push(entry);
    s.ranking.sort(function (a, b) { return b.score - a.score; });
    s.ranking = s.ranking.slice(0, 8);
    var rank = s.ranking.indexOf(entry);
    SW.writeSave();
    return rank + 1; // 1-based, 0이면 순위 밖
  };

  /* ============ Phase 2 · Mini3D 품질 프로파일(High/Medium/Low) ============
   * DPR 상한 · 파티클 상한은 Mini3D 예산(2.0/1.5/1.0 · 500/250/100)을 따른다. */
  SW.dprCap = 2.0;
  SW.particleCap = 500;
  SW.quality = 'high';
  SW.QUALITY_LABELS = { auto: '자동', high: '높음', medium: '보통', low: '낮음' };

  /* ============ 뷰포트 계측 ============ */
  SW.view = {
    w: 390, h: 844, scale: 8.44, halfW: 23.1, playHalf: 20.6, dpr: 1,
    topU: 9, botU: 10, minX: -18, maxX: 18, minY: -37, maxY: 40, px: 8.44
  };

  SW.measure = function () {
    var v = SW.view;
    var w = Math.max(240, window.innerWidth || 390);
    var h = Math.max(320, window.innerHeight || 844);
    v.w = w; v.h = h;
    v.scale = h / SW.VIEW_H;            // 1 월드 유닛 = scale CSS px
    v.px = v.scale;
    v.halfW = (w / 2) / v.scale;         // 화면 절반 가로 (월드 유닛)
    v.dpr = Math.min(window.devicePixelRatio || 1, SW.dprCap || 2);
    var topEl = document.getElementById('hudTop'), botEl = document.getElementById('hudBottom');
    var topPx = topEl ? topEl.getBoundingClientRect().height : 0;
    var botPx = botEl ? botEl.getBoundingClientRect().height : 0;
    v.topU = topPx / v.scale;
    v.botU = botPx / v.scale;
    v.playHalf = Math.max(10, Math.min(v.halfW - 2.0, 30));
    v.minX = -(v.playHalf - 2.2);
    v.maxX = (v.playHalf - 2.2);
    v.maxY = 50 - v.topU - 4.0;
    v.minY = -50 + v.botU + 3.6;
    return v;
  };

  /* 월드 좌표 → 화면(CSS px) */
  SW.toScreen = function (x, y) {
    var v = SW.view;
    return { x: v.w / 2 + x * v.scale, y: v.h / 2 - y * v.scale };
  };
  /* 화면(CSS px) → 월드 좌표 */
  SW.toWorld = function (px, py) {
    var v = SW.view;
    return { x: (px - v.w / 2) / v.scale, y: (v.h / 2 - py) / v.scale };
  };
})();
