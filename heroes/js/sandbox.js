/* =====================================================================
 * HEROES: RISE OF LEGENDS — [v7.2] HIDDEN DEV SANDBOX
 * 평소에는 메인/전투 화면 어디에도 보이지 않는다.
 * 메인 화면 버전 배지 2회 탭 → 접근 코드(0001) → 샌드박스 해제.
 * 샌드박스 동안 실제 세이브(localStorage)는 절대 수정/저장되지 않는다.
 * 잠금/종료 또는 새로고침 시 즉시 원래 세이브·일반 모드로 복귀.
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  const Save = global.GameSave;
  const SB = Save && Save.sandbox;
  const PASS_CODE = '0001';
  const EVO_LABEL = { 1: '기본', 2: '강화', 3: '각성', 4: '궁극' };

  const S = {
    active: false, panel: false, god: false,
    tapT: 0, tapCount: 0, poll: null, ready: false, built: false
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(msg, type) { try { if (global.UI && global.UI.toast) global.UI.toast(msg, type || ''); } catch (e) {} }
  function sfx(n) { try { if (global.GameAudio && global.GameAudio.sfx) global.GameAudio.sfx(n); } catch (e) {} }
  function debug() { try { return global.GameBattle && global.GameBattle.debug ? global.GameBattle.debug : null; } catch (e) { return null; } }
  function B() { try { return global.GameBattle ? global.GameBattle.state : null; } catch (e) { return null; } }

  function isBattleActive() { const b = B(); return !!(b && b.active); }
  function isFighting() { const b = B(); return !!(b && b.active && b.phase === 'fight' && !b.resultShown); }

  /* ===================== 진입: 버전 배지 2회 탭 ===================== */
  function onBadgeTap(ev) {
    if (ev) { try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {} }
    if (S.active) { togglePanel(); return; }
    const now = Date.now();
    if (now - S.tapT > 750) S.tapCount = 0;
    S.tapT = now;
    S.tapCount += 1;
    if (S.tapCount >= 2) { S.tapCount = 0; openPassword(); }
  }

  function openPassword() {
    const UI = global.UI;
    if (!UI || !UI.openModal) return;
    const inner =
      '<h3 style="text-align:center">🔐 접근 코드</h3>' +
      '<p style="text-align:center">코드를 입력하세요.</p>' +
      '<input id="sb-pw-input" class="sb-pw-input" type="password" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="••••" aria-label="접근 코드" />' +
      '<div id="sb-pw-err" class="sb-pw-err" aria-live="polite"></div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close type="button">취소</button><button class="btn primary" id="sb-pw-ok" type="button">확인</button></div>';
    UI.openModal(inner, function (box) {
      const input = box.querySelector('#sb-pw-input');
      const err = box.querySelector('#sb-pw-err');
      function fail() {
        if (err) err.textContent = '잘못된 코드입니다.';
        box.classList.remove('sb-shake'); void box.offsetWidth; box.classList.add('sb-shake');
        if (input) { input.value = ''; try { input.focus(); } catch (e) {} }
        sfx('error');
      }
      function submit() {
        const v = (input && input.value || '').trim();
        if (v === PASS_CODE) {
          try { UI.closeModal(); } catch (e) {}
          enterSandbox();
        } else fail();
      }
      const ok = box.querySelector('#sb-pw-ok');
      if (ok) ok.addEventListener('click', submit);
      if (input) {
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { try { e.preventDefault(); } catch (e2) {} submit(); } });
        setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
      }
    });
  }

  /* ===================== 샌드박스 ON / OFF ===================== */
  function enterSandbox() {
    if (!SB) { toast('샌드박스를 사용할 수 없습니다.', 'error'); return false; }
    if (!SB.enter()) { toast('샌드박스를 열 수 없습니다.', 'error'); return false; }
    S.active = true; S.god = false; S.panel = true;
    document.body.classList.add('sb-on');
    const bar = $('sandbox-bar'); if (bar) bar.classList.remove('hidden');
    const panel = $('sandbox-panel'); if (panel) panel.classList.remove('hidden');
    const dbg = debug(); if (dbg && dbg.setGodMode) { try { dbg.setGodMode(false); } catch (e) {} }
    buildPanel();
    renderHeroList();
    updateBattleUI();
    applyPanel();
    startPoll();
    sfx('confirm');
    toast('🛠️ 샌드박스 활성 — 실제 세이브는 수정되지 않습니다.', 'ok');
    return true;
  }

  function lockSandbox(showToast) {
    if (!S.active) return false;
    try {
      const dbg = debug(); if (dbg && dbg.setGodMode) dbg.setGodMode(false);
      if (global.GameBattle && global.GameBattle.isActive && global.GameBattle.isActive()) global.GameBattle.stop();
    } catch (e) {}
    try { if (SB) SB.exit(); } catch (e2) {}
    S.active = false; S.god = false; S.panel = false;
    stopPoll();
    document.body.classList.remove('sb-on');
    const bar = $('sandbox-bar'); if (bar) bar.classList.add('hidden');
    const panel = $('sandbox-panel'); if (panel) panel.classList.add('hidden');
    try {
      if (global.UI) {
        global.UI.closeModal(true);
        global.UI.showScreen('menu');
        global.UI.refresh();
      }
      if (global.GameAudio && global.GameAudio.setTrack) global.GameAudio.setTrack('menu');
    } catch (e3) {}
    if (showToast !== false) toast('🔒 샌드박스 종료 — 원래 세이브로 복귀했습니다.', 'ok');
    return true;
  }

  /* ===================== 패널 생성 ===================== */
  function buildPanel() {
    const p = $('sandbox-panel');
    if (!p) return;
    if (!S.built) {
      let heroAll = '';
      [1, 50, 100, 200].forEach(function (lv) { heroAll += '<button type="button" class="sb-btn" data-sb-all-lv="' + lv + '">전원 Lv.' + lv + '</button>'; });
      [1, 2, 3, 4].forEach(function (ev) { heroAll += '<button type="button" class="sb-btn" data-sb-all-evo="' + ev + '">전원 ' + EVO_LABEL[ev] + '</button>'; });
      p.innerHTML =
        '<div class="sb-head">' +
          '<div class="sb-head-txt"><div class="sb-title">🛠️ DEV SANDBOX</div>' +
          '<div class="sb-note">메모리 복제본에서만 동작 · 실제 세이브(localStorage) 쓰기 차단</div></div>' +
          '<button type="button" class="sb-btn mini" id="sb-panel-close">접기 ▾</button>' +
        '</div>' +

        '<div class="sb-sec" id="sb-battle-sec">' +
          '<div class="sb-sec-title"><span>⚔ 전투 테스트 바</span><span class="sb-battle-state" id="sb-battle-state">전투 대기 중</span></div>' +
          '<div class="sb-row">' +
            '<button type="button" class="sb-btn amber" id="sb-ult-full">✦ 필살기 100%</button>' +
            '<button type="button" class="sb-btn" id="sb-god">🛡️ 갓모드 OFF</button>' +
          '</div>' +
          '<div class="sb-row sb-mt6">' +
            '<button type="button" class="sb-btn" id="sb-ev-team">TEAM ASSIST</button>' +
            '<button type="button" class="sb-btn" id="sb-ev-crit">CRITICAL FINISH</button>' +
            '<button type="button" class="sb-btn" id="sb-ev-boss">BOSS CLASH</button>' +
          '</div>' +
        '</div>' +

        '<div class="sb-sec">' +
          '<div class="sb-sec-title"><span>🦸 영웅 · 진화</span><span class="sb-note" id="sb-hero-count">16영웅</span></div>' +
          '<div class="sb-row sb-mb6">' +
            '<button type="button" class="sb-btn amber" id="sb-unlock-all">16영웅 전원 해금</button>' + heroAll +
          '</div>' +
          '<div class="sb-hero-list" id="sb-hero-list"></div>' +
        '</div>' +

        '<div class="sb-sec">' +
          '<div class="sb-sec-title"><span>🗺 스테이지 · 보스 바로가기</span><span class="sb-note">잠금 무시 · 임시 출격</span></div>' +
          '<div class="sb-row">' +
            '<select class="sb-select" id="sb-chapter" aria-label="챕터 선택"></select>' +
            '<select class="sb-select" id="sb-stage" aria-label="스테이지 선택"></select>' +
          '</div>' +
          '<div class="sb-row sb-mt6">' +
            '<button type="button" class="sb-btn amber" id="sb-go-stage">⚔ 출격</button>' +
            '<button type="button" class="sb-btn amber" id="sb-go-boss">💀 챕터 보스 결전</button>' +
            '<button type="button" class="sb-btn" id="sb-go-13-10">CH.13 결전</button>' +
          '</div>' +
          '<div class="sb-row sb-mt6">' +
            '<button type="button" class="sb-btn" id="sb-go-bossmode">💀 보스 도전 (DESTROYER)</button>' +
            '<button type="button" class="sb-btn" id="sb-go-iw1">💎 IW STAGE 1</button>' +
            '<button type="button" class="sb-btn" id="sb-go-iwfinal">🌌 FINAL SNAP</button>' +
            '<button type="button" class="sb-btn" id="sb-go-doomsday">👑 DOOMSDAY</button>' +
            '<button type="button" class="sb-btn" id="sb-go-wave">🌊 무한 웨이브</button>' +
          '</div>' +
        '</div>' +

        '<div class="sb-foot">' +
          '<span class="sb-note">🔒 잠금/종료 또는 새로고침 시 원래 세이브로 즉시 복귀</span>' +
          '<button type="button" class="sb-btn red" id="sb-lock2">🔒 잠금/종료</button>' +
        '</div>';
      bindPanel();
      populateChapters();
      S.built = true;
    }
    renderHeroList();
    updateBattleUI();
  }

  function bindPanel() {
    const p = $('sandbox-panel'); if (!p) return;
    p.addEventListener('click', function (ev) {
      const t = ev.target;
      if (!t || !t.closest) return;
      const btn = t.closest('button'); if (!btn || btn.disabled) return;
      const id = btn.id;
      if (id === 'sb-panel-close') { S.panel = false; applyPanel(); sfx('back'); return; }
      if (id === 'sb-lock2') { lockSandbox(true); return; }
      if (id === 'sb-unlock-all') {
        const n = SB.unlockAllHeroes(); renderHeroList(); refreshGameUI();
        toast('🦸 ' + n + '영웅 임시 해금 (샌드박스 전용)', 'ok'); sfx('confirm'); return;
      }
      if (id === 'sb-ult-full') {
        if (!isFighting()) { toast('전투 중에만 사용할 수 있습니다.', 'error'); sfx('error'); return; }
        const dbg = debug(); if (dbg && dbg.setUltFull) dbg.setUltFull();
        toast('✦ 필살기 게이지 100%', 'ok'); sfx('confirm'); updateBattleUI(); return;
      }
      if (id === 'sb-god') {
        const b = B(); const on = !(b && b.godMode);
        const dbg = debug(); if (dbg && dbg.setGodMode) dbg.setGodMode(on);
        S.god = on; sfx('confirm'); updateBattleUI();
        toast(on ? '🛡️ 갓모드 ON — 무적' : '🛡️ 갓모드 OFF', 'ok'); return;
      }
      if (id === 'sb-ev-team' || id === 'sb-ev-crit' || id === 'sb-ev-boss') {
        const kind = id === 'sb-ev-team' ? 'team' : (id === 'sb-ev-crit' ? 'crit' : 'boss');
        const dbg = debug();
        if (!dbg || !dbg.sandboxEventCutin) { toast('전투 테스트 훅을 사용할 수 없습니다.', 'error'); return; }
        const r = dbg.sandboxEventCutin(kind);
        if (!r || !r.ok) {
          if (r && r.reason === 'ult_active') toast('필살기 연출이 끝난 뒤 다시 눌러 주세요.', 'error');
          else toast('전투 중(인트로 종료 후)에만 시연할 수 있습니다.', 'error');
          sfx('error');
        } else { sfx('confirm'); }
        return;
      }
      if (id === 'sb-go-stage') {
        const ss = $('sb-stage'); const stageId = ss && ss.value;
        if (stageId) sortie({ mode: 'stage', stageId: stageId });
        return;
      }
      if (id === 'sb-go-boss') {
        const cs = $('sb-chapter'); const ch = cs ? parseInt(cs.value, 10) : 1;
        const chCfg = D.CHAPTERS_DB[ch - 1];
        const stageId = (chCfg && chCfg.stages && chCfg.stages.length) ? chCfg.stages[chCfg.stages.length - 1].id : (ch + '-10');
        sortie({ mode: 'stage', stageId: stageId });
        return;
      }
      if (id === 'sb-go-13-10') { selectChapterStage(13, '13-10'); sortie({ mode: 'stage', stageId: '13-10' }); return; }
      if (id === 'sb-go-bossmode') { sortie({ mode: 'boss' }); return; }
      if (id === 'sb-go-iw1') { sortie({ mode: 'infinity', stageId: 'iw-1' }); return; }
      if (id === 'sb-go-iwfinal') { sortie({ mode: 'infinity', stageId: 'iw-final' }); return; }
      if (id === 'sb-go-doomsday') { sortie({ mode: 'doomsday', stageId: 'doomsday' }); return; }
      if (id === 'sb-go-wave') { sortie({ mode: 'wave' }); return; }

      if (btn.dataset && btn.dataset.sbAllLv) {
        const lv = parseInt(btn.dataset.sbAllLv, 10);
        const n = SB.setAllLevel(lv); renderHeroList(); refreshGameUI();
        toast('🦸 ' + n + '영웅 Lv.' + lv + ' 임시 설정', 'ok'); sfx('confirm'); return;
      }
      if (btn.dataset && btn.dataset.sbAllEvo) {
        const evo = parseInt(btn.dataset.sbAllEvo, 10);
        const n = SB.setAllEvolution(evo); renderHeroList(); refreshGameUI();
        toast('🦸 ' + n + '영웅 ' + (EVO_LABEL[evo] || evo) + ' 진화 임시 설정', 'ok'); sfx('confirm'); return;
      }
    });

    const list = p.querySelector('#sb-hero-list');
    if (list) {
      list.addEventListener('click', function (ev) {
        const t = ev.target; if (!t || !t.closest) return;
        const btn = t.closest('button'); if (!btn) return;
        const row = btn.closest('[data-sb-hero]'); if (!row) return;
        const hid = row.dataset.sbHero;
        if (btn.dataset.sbLv) {
          SB.setHero(hid, { owned: true, level: parseInt(btn.dataset.sbLv, 10) });
          renderHeroList(); refreshGameUI(); sfx('click');
        } else if (btn.dataset.sbEvo) {
          SB.setHero(hid, { owned: true, evolution: parseInt(btn.dataset.sbEvo, 10) });
          renderHeroList(); refreshGameUI(); sfx('click');
        }
      });
    }

    const cs = p.querySelector('#sb-chapter');
    if (cs) cs.addEventListener('change', function () { populateStages(parseInt(cs.value, 10)); });
  }

  function populateChapters() {
    const cs = $('sb-chapter'), ss = $('sb-stage');
    if (!cs) return;
    const chapters = D.CHAPTERS_DB || [];
    cs.innerHTML = chapters.map(function (c) { return '<option value="' + c.id + '">CH.' + c.id + ' ' + esc(c.name) + '</option>'; }).join('');
    cs.value = '13';
    populateStages(13);
    if (ss && ss.options.length) ss.value = ss.options[ss.options.length - 1].value;
  }

  function populateStages(chId) {
    const ss = $('sb-stage'); const c = D.CHAPTERS_DB[chId - 1];
    if (!ss) return;
    const stages = (c && c.stages) ? c.stages : [];
    ss.innerHTML = stages.map(function (s) { return '<option value="' + s.id + '">' + esc(s.id + ' ' + s.name) + '</option>'; }).join('');
  }

  function selectChapterStage(chId, stageId) {
    const cs = $('sb-chapter'), ss = $('sb-stage');
    if (cs) { cs.value = String(chId); }
    populateStages(chId);
    if (ss && stageId) ss.value = stageId;
  }

  function renderHeroList() {
    const list = $('sb-hero-list'); if (!list || !Save || !Save.state) return;
    const ids = D.PLAYABLE_HERO_IDS || [];
    const st = Save.state;
    let ownedCount = 0;
    list.innerHTML = ids.map(function (id) {
      const cfg = D.HEROES_DB[id] || {};
      const hs = (st.heroes && st.heroes[id]) || {};
      if (hs.owned) ownedCount++;
      const lv = hs.level || 1, ev = hs.evolution || 1;
      const lvBtns = [1, 50, 100].map(function (n) {
        return '<button type="button" class="sb-mini-btn' + (lv === n ? ' on' : '') + '" data-sb-lv="' + n + '">Lv' + n + '</button>';
      }).join('');
      const evoBtns = [1, 2, 3, 4].map(function (n) {
        return '<button type="button" class="sb-mini-btn' + (ev === n ? ' on' : '') + '" data-sb-evo="' + n + '" title="' + esc(D.EVOLUTION_NAMES[n] || '') + '">' + EVO_LABEL[n] + '</button>';
      }).join('');
      return '<div class="sb-hero-row" data-sb-hero="' + id + '">' +
        '<div class="sb-hero-name">' + esc(cfg.name || id) +
          '<small>' + (hs.owned ? '해금' : '잠금') + ' · Lv.' + lv + ' · ' + esc(D.EVOLUTION_NAMES[ev] || '') + '</small></div>' +
        '<div class="sb-hero-ctrls">' + lvBtns + '</div>' +
        '<div class="sb-hero-ctrls">' + evoBtns + '</div>' +
        '</div>';
    }).join('');
    const cnt = $('sb-hero-count');
    if (cnt) cnt.textContent = ownedCount + '/' + ids.length + ' 해금';
  }

  function refreshGameUI() {
    try { if (global.UI && global.UI.refresh && global.UI.screen !== 'battle') global.UI.refresh(); } catch (e) {}
  }

  /* ===================== 출격 / 전투 테스트 ===================== */
  function sortie(opts) {
    if (!S.active) return;
    if (!global.GameBattle || !global.GameBattle.start) { toast('전투 엔진을 찾을 수 없습니다.', 'error'); return; }
    try {
      if (global.UI) global.UI.closeModal(true);
      const r = global.GameBattle.start(opts);
      if (r === false) { toast('출격에 실패했습니다.', 'error'); sfx('error'); return; }
      S.panel = false; applyPanel();
      sfx('confirm');
      updateBattleUI();
    } catch (e) {
      toast('출격 오류: ' + String((e && e.message) || e), 'error');
    }
  }

  function updateBattleUI() {
    const b = B();
    const active = !!(b && b.active);
    const fight = isFighting();
    const st = $('sb-battle-state');
    if (st) {
      let txt = '전투 대기 중';
      if (active) {
        const tag = b.mode === 'stage' ? ('CH.' + (b.stage ? b.stage.chapter : '?') + ' · ' + (b.stageId || ''))
          : b.mode === 'infinity' ? ('INFINITY · ' + (b.stageId || ''))
          : b.mode === 'doomsday' ? 'DOOMSDAY'
          : b.mode === 'boss' ? 'BOSS'
          : b.mode === 'wave' ? 'WAVE' : String(b.mode || '');
        txt = fight ? ('전투 중 · ' + tag) : ('전투 준비 · ' + b.phase);
      }
      st.textContent = txt;
    }
    ['sb-ult-full', 'sb-ev-team', 'sb-ev-crit', 'sb-ev-boss'].forEach(function (id) {
      const el = $(id); if (el) el.disabled = !fight;
    });
    const gb = $('sb-god');
    if (gb) {
      const on = !!(b && b.godMode);
      gb.classList.toggle('on', on);
      gb.textContent = on ? '🛡️ 갓모드 ON' : '🛡️ 갓모드 OFF';
    }
  }

  function applyPanel() {
    const p = $('sandbox-panel');
    if (p) p.classList.toggle('hidden', !(S.active && S.panel));
    const bb = $('sb-badge');
    if (bb) bb.classList.toggle('on', !!(S.active && S.panel));
  }

  function togglePanel() {
    if (!S.active) return;
    S.panel = !S.panel;
    if (S.panel) { buildPanel(); updateBattleUI(); }
    applyPanel();
    sfx('click');
  }

  function startPoll() {
    stopPoll();
    S.poll = setInterval(function () {
      if (!S.active) return;
      updateBattleUI();
    }, 300);
  }
  function stopPoll() { if (S.poll) { try { clearInterval(S.poll); } catch (e) {} S.poll = null; } }

  /* ===================== 초기화 ===================== */
  function init() {
    if (S.ready) return;
    S.ready = true;
    const badge = $('menu-version-badge');
    if (badge) badge.addEventListener('click', onBadgeTap);
    const sbBadge = $('sb-badge');
    if (sbBadge) sbBadge.addEventListener('click', function () { if (S.active) togglePanel(); });
    const lock = $('sb-lock');
    if (lock) lock.addEventListener('click', function () { lockSandbox(true); });
  }

  global.HeroSandbox = {
    init: init,
    openPassword: openPassword,
    enter: enterSandbox,
    lock: lockSandbox,
    togglePanel: togglePanel,
    isActive: function () { return !!(S.active && SB && SB.isOn && SB.isOn()); },
    refresh: function () { renderHeroList(); updateBattleUI(); },
    _state: S
  };
})(window);
