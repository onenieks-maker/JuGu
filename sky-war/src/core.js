/* HEROES: SKY WAR — core.js : 상수 · 유틸 · 세이브(localStorage) · 뷰포트 계측 */
(function () {
  'use strict';
  var SW = window.SW = window.SW || {};

  SW.VERSION = '0.4.0-50stage-3specials-multi-1226';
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

  /* 날짜 문자열 (랭킹 기록용) */
  SW.stamp = function (d) {
    d = d || new Date();
    return d.getFullYear() + '.' + SW.pad(d.getMonth() + 1, 2) + '.' + SW.pad(d.getDate(), 2) + ' ' + SW.pad(d.getHours(), 2) + ':' + SW.pad(d.getMinutes(), 2);
  };

  /* ============ 세이브 (localStorage) ============ */
  var KEY = 'skw_save_v1';
  SW.KEY = KEY;

  SW.defaultSave = function () {
    return {
      v: 1, best: 0, totalScore: 0, runs: 0, kills: 0, bestStage: 0, playSec: 0,
      unlockedShips: ['arc'], clearedStages: [], ranking: [],
      sfx: true, bgm: true, storySeen: [], lastShip: 'arc', lastStage: 0
    };
  };

  SW.loadSave = function () {
    var s = SW.defaultSave();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          ['best', 'totalScore', 'runs', 'kills', 'bestStage', 'playSec', 'lastStage'].forEach(function (k) {
            if (typeof o[k] === 'number' && isFinite(o[k]) && o[k] >= 0) s[k] = o[k];
          });
          if (Array.isArray(o.unlockedShips)) {
            s.unlockedShips = o.unlockedShips.filter(function (x) { return typeof x === 'string'; });
          }
          if (typeof s.bestStage === 'number') s.bestStage = Math.min(49, s.bestStage);
          if (Array.isArray(o.clearedStages)) {
            /* 50스테이지 확장: 기존 0~4 인덱스는 그대로 STAGE 01~05 클리어로 유지된다 */
            var seenCleared = {};
            s.clearedStages = o.clearedStages.filter(function (x) {
              if (typeof x !== 'number' || x < 0 || x >= 50 || !isFinite(x)) return false;
              x = Math.floor(x); if (seenCleared[x]) return false; seenCleared[x] = 1; return true;
            });
          }
          if (Array.isArray(o.ranking)) {
            s.ranking = o.ranking.filter(function (r) { return r && typeof r.score === 'number'; }).slice(0, 10);
          }
          if (typeof o.sfx === 'boolean') s.sfx = o.sfx;
          if (typeof o.bgm === 'boolean') s.bgm = o.bgm;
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
    return s;
  };

  SW.writeSave = function () {
    if (!SW.save) return;
    try { localStorage.setItem(KEY, JSON.stringify(SW.save)); } catch (e) { /* 무시 */ }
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

  /* 챕터(전선) 해금: 그 챕터의 첫 스테이지(0/10/20/30/40)가 개방됐는지 */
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
    v.dpr = Math.min(window.devicePixelRatio || 1, 2);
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
