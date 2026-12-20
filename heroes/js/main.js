/* =====================================================================
 * HEROES: RISE OF LEGENDS — BOOTSTRAP
 * ===================================================================== */
(function (global) {
  'use strict';

  const Save = global.GameSave;
  const A = global.GameAudio;

  function boot() {
    const info = Save.load();
    if (A) A.applySettings(Save.state.settings);
    global.UI.init();
    if (global.InfinityUI) { try { global.InfinityUI.init(); } catch (e) {} }
    global.UI.showScreen('menu');
    if (A) A.setTrack('menu');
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
    hero3d: global.Hero3D
  };
})(window);
