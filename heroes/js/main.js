/* =====================================================================
 * HEROES: RISE OF LEGENDS — BOOTSTRAP
 * ===================================================================== */
(function (global) {
  'use strict';

  const Save = global.GameSave;
  const A = global.GameAudio;

  // [FREEZE HARDENING] 전역 에러/미처리 Promise 경계 — 게임 루프를 멈추지 않고 진단용으로 기록
  const ERRLOG = { errors: [], rejections: [] };
  try {
    window.addEventListener('error', function (ev) {
      try {
        const msg = String((ev && (ev.message || (ev.error && ev.error.message))) || 'error').slice(0, 220);
        if (ERRLOG.errors.length < 20) ERRLOG.errors.push(msg);
      } catch (e) {}
    });
    window.addEventListener('unhandledrejection', function (ev) {
      try {
        const r = ev && ev.reason;
        const msg = String((r && r.message) || r || 'rejection').slice(0, 220);
        if (ERRLOG.rejections.length < 20) ERRLOG.rejections.push(msg);
        if (ev && ev.preventDefault) ev.preventDefault();
      } catch (e) {}
    });
  } catch (e) {}

  function boot() {
    const info = Save.load();
    if (A) A.applySettings(Save.state.settings);
    global.UI.init();
    if (global.InfinityUI) { try { global.InfinityUI.init(); } catch (e) {} }
    // [v7.2] 숨김 개발자 샌드박스 초기화 (평소 완전 숨김 · 버전 배지 2회 탭 → 코드 0001)
    if (global.HeroSandbox) { try { global.HeroSandbox.init(); } catch (e) {} }
    if (global.CinemaUI) { try { global.CinemaUI.init(); } catch (e) {} }
    global.UI.showScreen('menu');
    if (A) A.setTrack('menu');
    // [v4.1→v4.2] GLB 모델 비동기 워밍업 — 부팅 시 80개 일괄 파싱 제거(기본 영웅 7 + 적 5만 유휴 시간,
    //  나머지는 온디맨드). 3D 렌더 OFF/WebGL 미지원(2D 폴백)이면 프리로드 자체를 생략한다.
    if (global.GLBModels) {
      try {
        const st0 = global.GameSave && global.GameSave.state;
        const render3d = !(st0 && st0.settings && st0.settings.render3d === false);
        global.GLBModels.init('./assets/models/', { threeD: render3d });
      } catch (e) {}
    }
    if (info && info.resetV3 && info.message) setTimeout(function () { if (global.UI && global.UI.toast) global.UI.toast(info.message, 'ok'); }, 650);

    // v2: 신규 영웅 4종 해금 이벤트 (최초 1회)
    if (global.UIv2 && global.UIv2.showWelcome) setTimeout(function () { global.UIv2.showWelcome(); }, 450);

    // 저장 안전장치
    window.addEventListener('pagehide', function () { Save.commit(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) Save.commit(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // 테스트/디버그 훅
  global.__HEROES__ = {
    version: 3,
    data: global.GAME_DATA,
    save: Save,
    ui: global.UI,
    uiv2: global.UIv2,
    battle: global.GameBattle,
    audio: A,
    gl: global.HeroGL,
    infinity: global.InfinityUI,
    universe: global.UniverseUI,
    battle3d: global.Battle3D,
    hero3d: global.Hero3D,
    stone3d: global.Stone3D,
    glb: global.GLBModels,
    gsap: global.gsap,
    sandbox: global.HeroSandbox,
    cinema: global.CinemaUI,
    errors: ERRLOG
  };
})(window);
