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
    global.UI.showScreen('menu');
    if (A) A.setTrack('menu');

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
    version: 2,
    data: global.GAME_DATA,
    save: Save,
    ui: global.UI,
    uiv2: global.UIv2,
    battle: global.GameBattle,
    audio: A,
    gl: global.HeroGL
  };
})(window);
