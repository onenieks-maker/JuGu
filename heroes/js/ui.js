/* =====================================================================
 * HEROES: RISE OF LEGENDS — UI (메뉴 / 작전 / 영웅관리 / 팀 / 장비 / 도감 / 설정)
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  const Save = global.GameSave;
  const A = global.GameAudio;

  const UI = {
    screen: 'menu',
    currentHero: 'mymanman',
    equipFilter: 'all',
    codexTab: 'heroes'
  };

  function $(id) { return document.getElementById(id); }
  function sfx(n) { if (A) A.sfx(n); }
  function fmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rarityColor(r) { return (D.RARITIES[r] || D.RARITIES.common).color; }

  /* ===================== 공통 ===================== */
  UI.toast = function (msg, type) {
    const root = $('toast-root');
    const t = document.createElement('div');
    t.className = 'toast ' + (type || '');
    t.textContent = msg;
    root.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2300);
  };

  /* ===== [v3.2] 안드로이드/브라우저 뒤로가기(history) 연동 =====
   * 서브 화면·모달·전투 진입 시 history.pushState 로 히스토리를 쌓고,
   * popstate(뒤로가기)에서 히어로즈 내부의 이전 화면 / 모달 닫기 / 전투 일시정지·복귀로 복원한다. */
  function histState() { try { return global.history.state || null; } catch (e) { return null; } }
  function histPush(st) { try { global.history.pushState(st, ''); } catch (e) {} }
  function histReplace(st) { try { global.history.replaceState(st, ''); } catch (e) {} }

  UI.closeModal = function (fromPop) {
    const root = $('modal-root');
    const wasOpen = root.classList.contains('open');
    root.classList.remove('open');
    root.innerHTML = '';
    if (!fromPop && wasOpen) {
      const hs = histState();
      if (hs && hs.hv && hs.modal) histReplace({ hv: 1, screen: UI.screen, modal: false });
    }
  };

  UI.openModal = function (inner, onMount, opts) {
    const root = $('modal-root');
    root.innerHTML = '<div class="modal-backdrop" data-close></div><div class="modal-box" role="dialog" aria-modal="true">' + inner + '</div>';
    root.classList.add('open');
    const bd = root.querySelector('[data-close]');
    if (bd) bd.addEventListener('click', function () { UI.closeModal(); sfx('back'); });
    root.querySelectorAll('[data-modal-close]').forEach(function (b) {
      b.addEventListener('click', function () { UI.closeModal(); sfx('back'); });
    });
    /* [2026-12-29 Phase A] opts.noHistory: 자동으로 열리는 안내 모달(예: 첫 실행 환영)은
       히스토리 엔트리를 쌓지 않는다 — 포털→앱 진입 후 뒤로 1회에 바로 포털로 복귀. */
    if (!(opts && opts.noHistory)) {
      const hs = histState();
      if (!hs || !hs.modal) histPush({ hv: 1, screen: UI.screen, modal: true });
    }
    if (onMount) onMount(root.querySelector('.modal-box'));
  };

  function curHTML() {
    const c = Save.state.currencies;
    return '<span class="cur gold"><i>🪙</i><b>' + fmt(c.gold) + '</b></span>' +
      '<span class="cur evo"><i>🔮</i><b>' + fmt(c.evoStone) + '</b></span>' +
      '<span class="cur core"><i>⬡</i><b>' + fmt(c.skillCore) + '</b></span>';
  }
  function refreshCur() {
    ['cur-stages', 'cur-heroes', 'cur-team', 'cur-equip', 'cur-codex', 'cur-settings', 'cur-music', 'cur-select', 'cur-missions', 'cur-cinema'].forEach(function (id) {
      const n = $(id); if (n) n.innerHTML = curHTML();
    });
  }

  function applyScreen(name) {
    UI.screen = name;
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    const target = $('screen-' + name);
    if (target) { target.classList.add('active'); target.scrollTop = 0; }
    if (name !== 'battle' && A) A.setTrack(name === 'select' ? 'select' : 'menu');
    if (global.UIv2 && global.UIv2.onScreen) global.UIv2.onScreen(name);
    UI.refresh();
  }
  UI.showScreen = function (name) {
    // [FREEZE HARDENING] 연속 탭·재진입 방지 + 이전 모달 잔류 제거
    if (UI._navDepth > 0) return;
    UI._navDepth = 1;
    try {
      const mr = $('modal-root'); if (mr && mr.classList.contains('open')) UI.closeModal(true);
      const same = UI.screen === name;
      applyScreen(name);
      if (!same || name === 'battle') {
        // 히스토리 스택에 현재 화면 기록 (같은 화면이면 중복 푸시하지 않는다)
        const hs = histState();
        if (!(hs && hs.hv && hs.screen === name && !hs.modal)) histPush({ hv: 1, screen: name, modal: false });
      }
    } catch (e) {
      // [v4.2] 화면 렌더 예외를 조용히 삼키지 않고 진단 로그에 남긴다(반쪽 화면 고착 원인 추적)
      try { console.error('[HEROES] showScreen(' + name + ') failed:', e); } catch (e2) {}
      try { if (global.__HEROES__ && global.__HEROES__.errors && global.__HEROES__.errors.errors.length < 20) global.__HEROES__.errors.errors.push('showScreen:' + name + ':' + String((e && e.message) || e).slice(0, 160)); } catch (e3) {}
    } finally { UI._navDepth = 0; }
  };
  // 뒤로가기(popstate): 모달 닫기 → 전투 일시정지/복귀 → 이전 화면 복원
  UI.handlePopState = function (ev) {
    if (UI._popBusy) return;
    UI._popBusy = true;
    try {
      const root = $('modal-root');
      const st = (ev && ev.state) || histState() || {};
      if (root && root.classList.contains('open')) {
        UI.closeModal(true);
        const sc = (st && st.hv && st.screen) ? st.screen : UI.screen;
        if (sc && sc !== 'battle' && sc !== UI.screen) applyScreen(sc);
        return;
      }
      if (global.GameBattle && global.GameBattle.isActive && global.GameBattle.isActive()) {
        const B = global.GameBattle.state;
        if (!B.paused && (B.phase === 'fight' || B.phase === 'intro')) {
          global.GameBattle.pause(false);
          histPush({ hv: 1, screen: 'battle', modal: false, paused: true });
          return;
        }
        try { global.GameBattle.stop(); } catch (e) {}
        applyScreen('menu');
        return;
      }
      let target = (st && st.hv && st.screen) ? st.screen : 'menu';
      if (target === 'battle') target = 'menu';
      if (target === UI.screen && st && st.hv) {
        /* [v3.3] 같은 화면이 중복으로 쌓인 히스토리 엔트리(모달 닫힘 등) → 한 단계 더 뒤로 */
        try { global.history.back(); return; } catch (e) {}
      }
      applyScreen(target);
    } catch (e) {
      try { applyScreen('menu'); } catch (e2) {}
    } finally {
      setTimeout(function () { UI._popBusy = false; }, 20);
    }
  };
  UI.goBack = function (fallback) {
    const hs = histState();
    if (hs && hs.hv) { try { global.history.back(); return; } catch (e) {} }
    UI.showScreen(fallback || 'menu');
  };

  UI.refresh = function () {
    refreshCur();
    switch (UI.screen) {
      case 'menu': renderMenu(); break;
      case 'stages': if (global.UniverseUI && global.UniverseUI.renderStages) global.UniverseUI.renderStages(); else renderStages(); break;
      case 'heroes': renderHeroes(); break;
      case 'team': renderTeam(); break;
      case 'equip': renderEquip(); break;
      case 'codex': renderCodex(); break;
      case 'settings': renderSettings(); break;
      case 'select': if (global.UIv2) global.UIv2.renderSelect(); break;
      case 'missions': if (global.UIv2) global.UIv2.renderMissions(); break;
      case 'music': if (global.MusicUI) { if (global.MusicUI.refreshTracks) global.MusicUI.refreshTracks().then(function () { global.MusicUI.render(); }); global.MusicUI.render(); } break;
      case 'cinema': if (global.CinemaUI) global.CinemaUI.render(); break;
      case 'infinity': if (global.InfinityUI) global.InfinityUI.render(); break;
    }
  };

  /* ===================== 메인 메뉴 ===================== */
  function renderMenu() {
    const st = Save.state;
    const prof = Save.profile;
    const pn = $('menu-profile-name'); if (pn) pn.textContent = prof.badge;
    const pa = $('menu-profile-avatar'); if (pa) { pa.textContent = prof.avatar; pa.style.background = 'linear-gradient(135deg,' + prof.color + ',#1e293b)'; }
    const pbtn = $('btn-profile-switch'); if (pbtn) pbtn.setAttribute('aria-label', '사용자 프로필 전환 (현재 ' + prof.name + ')');
    const psub = $('menu-stages-sub'); if (psub) psub.textContent = '챕터 1~' + (D.PLAYABLE_CHAPTER_MAX || 6) + ' · ' + Save.totalCleared() + '/' + ((D.PLAYABLE_CHAPTER_MAX || 6) * 10) + ' 클리어';
    if (global.UniverseUI && global.UniverseUI.refreshMenu) global.UniverseUI.refreshMenu();
    $('menu-power').textContent = '전투력 ' + fmt(Save.teamPower());
    $('menu-gold').textContent = fmt(st.currencies.gold);
    $('menu-evo').textContent = fmt(st.currencies.evoStone);
    $('menu-core').textContent = fmt(st.currencies.skillCore);
    $('menu-best-wave').textContent = st.progress.bestWave;
    // 출전 영웅 카드
    const lineup = $('menu-lineup');
    lineup.innerHTML = '';
    st.team.forEach(function (id) {
      const h = D.HEROES_DB[id];
      const hs = st.heroes[id];
      if (!h || !hs) return;
      const stats = Save.heroStats(id);
      const b = document.createElement('button');
      b.className = 'lineup-card';
      b.setAttribute('aria-label', h.name + ' 영웅 관리');
      b.innerHTML = (h.art ? '<img src="' + h.art + '" alt="" loading="lazy">' : '') +
        '<span class="lc-evo">' + D.EVOLUTION_NAMES[hs.evolution] + '</span>' +
        '<span class="lc-info"><span class="lc-name">' + esc(h.name) + '</span><span class="lc-lv">Lv.' + hs.level + '</span></span>';
      b.addEventListener('click', function () { sfx('click'); UI.currentHero = id; UI.showScreen('heroes'); });
      lineup.appendChild(b);
    });
  }

  /* ===================== 작전 선택 ===================== */
  function chapterLockReason(chId) {
    const maxCh = D.PLAYABLE_CHAPTER_MAX || 6;
    if (chId >= 2 && chId <= maxCh) {
      const prev = chId - 1;
      return '🔒 챕터 ' + prev + ' 보스(' + prev + '-10) 클리어 시 개방';
    }
    return '🔒 추후 업데이트에서 개방 예정';
  }
  function stageLockReason(stage) {
    if (!Save.isChapterUnlocked(stage.chapter)) return chapterLockReason(stage.chapter);
    if (stage.num > 1) return '🔒 ' + stage.chapter + '-' + (stage.num - 1) + ' 클리어 시 개방';
    return '🔒 잠김';
  }

  function stageEnemySummary(stage) {
    const set = [];
    stage.waves.forEach(function (w) { w.enemies.forEach(function (e) { if (set.indexOf(e.type) < 0) set.push(e.type); }); });
    return set.map(function (t) { return D.ENEMIES_DB[t].name; }).join(', ');
  }

  function renderStages() {
    const st = Save.state;
    const body = $('stages-body');
    const maxCh = D.PLAYABLE_CHAPTER_MAX || 6;
    let html = '';
    // 챕터 로드맵
    html += '<div class="panel"><div class="panel-title"><span>10챕터 로드맵</span><small>챕터 1~' + maxCh + ' 순번 해금 · 챕터 ' + (maxCh + 1) + '~10 추후 개방</small></div><div class="roadmap-scroll">';
    D.CHAPTERS_DB.forEach(function (ch) {
      const unlocked = Save.isChapterUnlocked(ch.id);
      const clearedN = Save.chapterClearedCount(ch.id);
      const playable = ch.id <= maxCh;
      html += '<button class="chapter-card ' + (unlocked ? 'active' : 'locked') + '" data-ch="' + ch.id + '">' +
        (unlocked ? '' : '<span class="ch-lock">🔒</span>') +
        '<div class="ch-num">CHAPTER ' + ch.id + '</div>' +
        '<div class="ch-name">' + esc(ch.name) + '</div>' +
        '<div class="ch-boss">BOSS · ' + esc(D.BOSSES_DB[ch.bossId].name) + '</div>' +
        '<div class="ch-bar">' + ch.stages.map(function (s) { return '<i class="' + (st.progress.cleared[s.id] ? 'done' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="ch-state">' + (unlocked ? (playable ? '클리어 ' + clearedN + '/10' : '개방됨') : (playable ? '🔒 챕터 ' + (ch.id - 1) + ' 보스(' + (ch.id - 1) + '-10) 클리어 시 개방' : '추후 개방 예정')) + '</div>' +
        '</button>';
    });
    html += '</div></div>';

    // 챕터 1~6 스테이지 패널
    D.CHAPTERS_DB.slice(0, maxCh).forEach(function (ch) {
      const chUnlocked = Save.isChapterUnlocked(ch.id);
      const clearedCount = Save.chapterClearedCount(ch.id);
      const boss = D.BOSSES_DB[ch.bossId];
      html += '<div class="panel chapter-panel" id="chapter-panel-' + ch.id + '" data-chapter-panel="' + ch.id + '">' +
        '<div class="panel-title"><span>CH.' + ch.id + ' ' + esc(ch.name) + ' — 스테이지</span><small>' + (chUnlocked ? '클리어 ' + clearedCount + ' / 10' : chapterLockReason(ch.id)) + '</small></div>';
      if (!chUnlocked) {
        const prev = ch.id - 1;
        html += '<div class="chapter-lock-note"><b>' + chapterLockReason(ch.id) + '</b><span>진행: 챕터 ' + prev + ' 클리어 ' + Save.chapterClearedCount(prev) + ' / 10 — 보스 ' + prev + '-10까지 깨면 개방</span></div>';
      }
      html += '<div class="stage-grid">';
      ch.stages.forEach(function (stage) {
        const num = stage.num;
        const unlocked = Save.isStageUnlocked(stage.id);
        const rec = st.progress.cleared[stage.id];
        const isNext = unlocked && !rec;
        const cls = ['stage-card'];
        if (!unlocked) cls.push('locked');
        if (rec) cls.push('cleared');
        if (isNext) cls.push('next');
        if (num === 10) cls.push('boss-stage');
        let meta;
        if (num === 10) meta = (unlocked ? 'FINAL BOSS · ' : '🔒 FINAL BOSS · ') + (boss ? boss.name : 'BOSS') + (rec ? ' · 클리어 ×' + rec.count : '');
        else if (rec) meta = '클리어 ×' + rec.count + (rec.bestTime ? ' · ' + rec.bestTime + '초' : '');
        else if (unlocked) meta = '도전 가능';
        else meta = stageLockReason(stage);
        html += '<button class="' + cls.join(' ') + '" data-stage="' + stage.id + '"' + (unlocked ? '' : ' aria-disabled="true"') + '>' +
          '<span class="st-num">' + stage.id + '</span>' +
          '<span class="st-name">' + esc(stage.name) + '</span>' +
          '<span class="st-meta">' + esc(meta) + '</span>' +
          (rec ? '<span class="st-stars">★ 클리어</span>' : '') +
          '</button>';
      });
      html += '</div></div>';
    });

    // 추가 콘텐츠
    html += '<div class="panel"><div class="panel-title"><span>추가 콘텐츠</span><small>보스 도전 · 무한 웨이브</small></div><div class="mode-cards">' +
      '<button class="mode-card boss" data-mode="boss"><span class="mc-ico">💀</span><b>보스 도전 — DESTROYER</b><small>도전 Lv.' + (1 + st.progress.bossClears) + ' · 최단 ' + (st.progress.bestBossTime != null ? st.progress.bestBossTime + '초' : '기록 없음') + '</small></button>' +
      '<button class="mode-card" data-mode="wave"><span class="mc-ico">🌊</span><b>무한 웨이브</b><small>최고 기록 ' + st.progress.bestWave + ' 웨이브 · 끝없이 강해지는 적</small></button>' +
      '</div></div>';
    body.innerHTML = html;

    body.querySelectorAll('[data-ch]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        const chId = parseInt(b.dataset.ch, 10);
        const ch = D.CHAPTERS_DB[chId - 1];
        const boss = D.BOSSES_DB[ch.bossId];
        const unlocked = Save.isChapterUnlocked(ch.id);
        const playable = ch.id <= maxCh;
        let stateTxt;
        if (unlocked) stateTxt = '🔓 플레이 가능';
        else if (playable) stateTxt = chapterLockReason(ch.id);
        else stateTxt = '🔒 추후 업데이트에서 개방 예정';
        let inner = '<h3>CHAPTER ' + ch.id + ' — ' + esc(ch.name) + '</h3>' +
          '<p>' + esc(ch.desc) + '</p>' +
          '<div class="modal-list">' +
          '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">' + stateTxt + '</div><div class="mli-sub">스테이지 ' + ch.stages.length + '개 · BOSS ' + esc(boss.name) + ' (' + esc(boss.kor) + ')</div></div></div>' +
          '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">' + esc(boss.name) + ' — ' + esc(boss.kor) + '</div><div class="mli-sub">' + esc(boss.desc) + '</div></div></div>' +
          (playable && !unlocked ? '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">개방 조건</div><div class="mli-sub">챕터 ' + (ch.id - 1) + ' 보스(' + (ch.id - 1) + '-10) 포함 스테이지 1~10 모두 클리어 (현재 ' + Save.chapterClearedCount(ch.id - 1) + '/10)</div></div></div>' : '') +
          '</div>' +
          '<div class="modal-actions">' + (playable ? '<button class="btn primary" id="modal-goto-chapter">' + ch.id + '챕터 스테이지 보기</button>' : '') + '<button class="btn ghost" data-modal-close>닫기</button></div>';
        UI.openModal(inner, function (box) {
          const go = box.querySelector('#modal-goto-chapter');
          if (go) go.addEventListener('click', function () {
            UI.closeModal();
            const elp = document.getElementById('chapter-panel-' + ch.id);
            if (elp && elp.scrollIntoView) elp.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        });
      });
    });

    body.querySelectorAll('[data-stage]').forEach(function (b) {
      b.addEventListener('click', function () {
        const stage = D.STAGES_DB[b.dataset.stage];
        if (!stage) return;
        if (!Save.isStageUnlocked(stage.id)) {
          sfx('error');
          UI.toast(Save.isChapterUnlocked(stage.chapter) ? ('이전 스테이지를 먼저 클리어하세요. (' + stageLockReason(stage) + ')') : ('챕터 ' + (stage.chapter - 1) + ' 보스(' + (stage.chapter - 1) + '-10) 클리어 시 개방됩니다.'), 'error');
          return;
        }
        sfx('click');
        openStageModal(stage);
      });
    });
    body.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        if (b.dataset.mode === 'boss') openBossModal();
        else openWaveModal();
      });
    });
  }

  function openStageModal(stage) {
    const rec = Save.state.progress.cleared[stage.id];
    const enemies = stageEnemySummary(stage);
    const bossCfg = stage.boss ? D.BOSSES_DB[stage.boss.type] : null;
    const chCfg = D.CHAPTERS_DB[stage.chapter - 1];
    let inner = '<h3>STAGE ' + stage.id + ' — ' + esc(stage.name) + '</h3>' +
      '<p>' + esc(stage.desc) + '</p>' +
      '<div class="modal-list">' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">' + (chCfg ? 'CHAPTER ' + chCfg.id + ' · ' + esc(chCfg.name) : 'STAGE') + '</div><div class="mli-sub">' + esc(enemies) + (stage.num === 10 && bossCfg ? ' · FINAL BOSS ' + esc(bossCfg.name) + ' (' + esc(bossCfg.kor || '') + ')' : ' · 정예 중간 보스') + '</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">클리어 보상</div><div class="mli-sub">🪙 ' + fmt(stage.rewards.gold) + ' (+첫 클리어 보너스) · ✨ 경험치 ' + stage.rewards.exp + ' · 🔮 진화석 ' + stage.rewards.evo + ' · ⬡ 스킬 코어 ' + stage.rewards.core + ' · 🧩 조각 ' + stage.rewards.shards + ' · 장비 1종' + (rec ? ' · 클리어 ' + rec.count + '회' : '') + '</div></div></div>' +
      '</div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="modal-start-stage">도전 시작 ▶</button></div>';
    UI.openModal(inner, function (box) {
      const btn = box.querySelector('#modal-start-stage');
      btn.addEventListener('click', function () {
        sfx('confirm');
        UI.closeModal();
        global.GameBattle.start({ mode: 'stage', stageId: stage.id });
      });
    });
  }

  function openBossModal() {
    const st = Save.state;
    const cfg = D.BOSSES_DB.destroyer;
    const lv = 1 + st.progress.bossClears;
    let inner = '<h3>보스 도전 — DESTROYER</h3>' +
      '<img src="' + cfg.art + '" alt="DESTROYER" style="width:100%;height:150px;object-fit:cover;border-radius:12px;border:1px solid rgba(255,59,92,.5);margin-bottom:10px">' +
      '<p>' + esc(cfg.desc) + '</p>' +
      '<div class="modal-list">' +
      cfg.phases.map(function (p, i) { return '<div class="modal-list-item"><div class="mli-main"><div class="mli-name" style="color:' + p.color + '">' + esc(p.name) + '</div><div class="mli-sub">' + esc(p.desc) + '</div></div></div>'; }).join('') +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">도전 Lv.' + lv + '</div><div class="mli-sub">체력 ' + fmt(Math.round(cfg.hp * (1 + st.progress.bossClears * 0.25))) + ' · 최단 클리어 ' + (st.progress.bestBossTime != null ? st.progress.bestBossTime + '초' : '기록 없음') + ' · 클리어 ' + st.progress.bossClears + '회</div></div></div>' +
      '</div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="modal-start-boss">보스 도전 ▶</button></div>';
    UI.openModal(inner, function (box) {
      box.querySelector('#modal-start-boss').addEventListener('click', function () {
        sfx('confirm'); UI.closeModal();
        global.GameBattle.start({ mode: 'boss' });
      });
    });
  }

  function openWaveModal() {
    const st = Save.state;
    let inner = '<h3>무한 웨이브</h3>' +
      '<p>웨이브가 끝없이 이어집니다. 5웨이브마다 정예 적이 등장하고, 적 체력과 공격력이 계속 강해집니다. 팀이 전멸하면 도달 웨이브에 비례해 보상을 받습니다.</p>' +
      '<div class="modal-list"><div class="modal-list-item"><div class="mli-main"><div class="mli-name">최고 기록</div><div class="mli-sub">' + st.progress.bestWave + ' 웨이브</div></div></div></div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="modal-start-wave">도전 시작 ▶</button></div>';
    UI.openModal(inner, function (box) {
      box.querySelector('#modal-start-wave').addEventListener('click', function () {
        sfx('confirm'); UI.closeModal();
        global.GameBattle.start({ mode: 'wave' });
      });
    });
  }

  /* ===================== 영웅 관리 ===================== */
  function renderHeroes() {
    const st = Save.state;
    const body = $('heroes-body');
    let id = UI.currentHero;
    if (!st.heroes[id]) id = UI.currentHero = 'mymanman';
    const cfg = D.HEROES_DB[id];
    const hs = st.heroes[id];
    const stats = Save.heroStats(id);
    const rar = D.RARITIES[cfg.rarity] || D.RARITIES.legendary;

    // 탭 (보유 플레이어블 7영웅)
    let html = '<div class="hero-tabs">';
    D.PLAYABLE_HERO_IDS.forEach(function (hid) {
      const h = D.HEROES_DB[hid], hhs = st.heroes[hid];
      if (!h || !hhs || !hhs.owned) return;
      html += '<button class="hero-tab ' + (hid === id ? 'active' : '') + '" data-hero-tab="' + hid + '">' +
        (h.art ? '<img src="' + h.art + '" alt="">' : '<span style="display:inline-grid;place-items:center;width:34px;height:34px;border-radius:8px;background:linear-gradient(160deg,' + (h.color || '#1e3a8a') + ',' + (h.color2 || '#0b1220') + ');color:#fff;font-weight:800;flex:0 0 34px">' + esc(String(h.name).slice(0, 1)) + '</span>') +
        '<b>' + esc(h.name) + '</b><span class="small">Lv.' + hhs.level + '</span></button>';
    });
    html += '</div>';

    html += '<div class="heroes-layout mt10">';

    // 좌: 영웅 카드 + 성장
    html += '<div>';
    html += '<div class="hero-card">';
    html += '<div class="hero-art">' +
      (cfg.art ? '<img src="' + cfg.art + '" alt="' + esc(cfg.name) + '">' : '<div style="position:absolute;inset:0;display:grid;place-items:center;font-family:\'Black Han Sans\',\'Do Hyeon\',sans-serif;font-size:84px;color:#fff;background:radial-gradient(circle at 50% 38%, ' + (cfg.glow || '#7fe3ff') + '55, ' + (cfg.color || '#1e3a8a') + ' 58%, #05080f 100%);text-shadow:0 6px 24px rgba(0,0,0,.6)">' + esc(String(cfg.name).slice(0, 1)) + '</div>') +
      '<div class="evo-aura e' + hs.evolution + '"></div>' +
      '<div class="ha-top"><span class="rarity-badge" style="color:' + rar.color + '">' + rar.name + ' · ' + esc(cfg.role) + '</span><span class="evo-badge">' + D.EVOLUTION_NAMES[hs.evolution] + '</span></div>' +
      '<div class="ha-bottom"><div class="ha-name">' + esc(cfg.name) + '</div><div class="ha-title">' + esc(cfg.title) + ' · ' + esc(cfg.element) + '</div>' +
      '<div class="ha-power"><span>전투력</span><b>' + fmt(stats.power) + '</b><span style="margin-left:auto">Lv.' + hs.level + ' / ' + D.LEVEL_MAX + '</span></div></div>' +
      '</div>';
    // EXP + 레벨업
    const need = Save.expNeed(hs.level);
    const expPct = hs.level >= D.LEVEL_MAX ? 100 : Math.min(100, hs.exp / need * 100);
    const lvCost = Save.levelUpCost(hs.level);
    html += '<div class="exp-row">' +
      '<div class="exp-label"><span>경험치</span><span>' + (hs.level >= D.LEVEL_MAX ? 'MAX' : fmt(hs.exp) + ' / ' + fmt(need)) + '</span></div>' +
      '<div class="exp-bar"><i style="width:' + expPct + '%"></i></div>' +
      '<div class="hero-actions">' +
      '<button class="btn gold" id="btn-levelup" ' + (hs.level >= D.LEVEL_MAX ? 'disabled' : '') + '>' + (hs.level >= D.LEVEL_MAX ? '최고 레벨' : '레벨업 🪙 ' + fmt(lvCost)) + '</button>' +
      '<button class="btn ghost" id="btn-hero-team">팀 편성 →</button>' +
      '</div></div>';
    html += '</div>'; // hero-card

    // 진화
    html += '<div class="panel mt10"><div class="panel-title"><span>진화</span><small>4단계 · 외형/이펙트 변화</small></div>';
    html += '<div class="evo-row">' + [1, 2, 3, 4].map(function (n) { return '<div class="evo-step ' + (hs.evolution === n ? 'on' : '') + '">' + D.EVOLUTION_NAMES[n] + '</div>'; }).join('') + '</div>';
    if (hs.evolution < 4) {
      const cost = D.EVOLUTION_COST[hs.evolution + 1];
      html += '<div class="evo-req">다음 진화 <b>' + D.EVOLUTION_NAMES[hs.evolution + 1] + '</b> · 🪙 <b>' + fmt(cost.gold) + '</b> / ' + fmt(st.currencies.gold) +
        ' · 🔮 <b>' + cost.evo + '</b> / ' + st.currencies.evoStone + ' · 🧩 <b>' + cost.shards + '</b> / ' + st.shards[id] + ' · 능력치 +18% · 이펙트 강화</div>';
      html += '<button class="btn purple block" id="btn-evolve">진화하기 (→ ' + D.EVOLUTION_NAMES[hs.evolution + 1] + ')</button>';
    } else {
      html += '<div class="evo-req">✨ <b>궁극 형태</b> 달성 — 최대 진화 단계입니다. (골든 오라 · 강화 이펙트 적용 중)</div>';
    }
    html += '</div>';

    // 스탯
    html += '<div class="panel mt10"><div class="panel-title"><span>능력치</span><small>장비·진화·시너지 반영</small></div><div class="stat-grid">' +
      statCell('체력', fmt(stats.hp)) + statCell('공격력', fmt(stats.atk)) + statCell('방어력', fmt(stats.def)) +
      statCell('공격 속도', stats.atkSpd.toFixed(2) + '/s') + statCell('치명타 확률', Math.round(stats.crit * 100) + '%') + statCell('이동 속도', stats.spd) +
      '</div><div class="small mt6">' + esc(cfg.desc) + '</div></div>';
    html += '</div>'; // 좌측 끝

    // 우측: 스킬 + 장비
    html += '<div>';
    const ultVars = (function () { try { return (global.GameBattle && global.GameBattle.debug && global.GameBattle.debug.ultVariantList) ? global.GameBattle.debug.ultVariantList(id) : []; } catch (e) { return []; } })();
    html += '<div class="panel"><div class="panel-title"><span>스킬</span><small>기본 · 액티브 3종 · 궁극기' + (ultVars.length > 1 ? ' 필살기 ' + ultVars.length + '종 랜덤' : '') + ' (최대 Lv.10)</small></div><div class="skill-list">';
    [0, 1, 2, 4, 3].forEach(function (i) {
      const sk = cfg.skills[i];
      if (!sk) return;
      const slv = hs.skillLv[i] || 1;
      const mult = (Math.round(stats.skillMults[i] * 100) / 100);
      const cost = Save.skillUpgradeCost(id, i);
      const maxed = slv >= D.SKILL_MAX_LV;
      html += '<div class="skill-row">' +
        '<div class="skill-key ' + (i === 3 ? 'ult' : '') + '">' + sk.key + '</div>' +
        '<div class="skill-main">' +
        '<div class="skill-name">' + esc(sk.name) + ' <span class="tag">' + esc(sk.type) + '</span> <span class="lv">Lv.' + slv + '</span></div>' +
        '<div class="skill-desc">' + esc(sk.desc) + '</div>' +
        '<div class="skill-mult">피해 계수 ×' + mult + (i === 0 ? ' (공격력 ' + fmt(stats.atk) + ' 기준)' : '') + (i === 3 ? ' · 궁극기 게이지 100% 필요' : ' · 재사용 대기 ' + sk.cd + '초') + '</div>' +
        '</div>' +
        '<div class="skill-act">' +
        (maxed ? '<span class="small">MAX</span>' : '<span class="skill-cost">🪙 ' + fmt(cost.gold) + (cost.core ? ' · ⬡ ' + cost.core : '') + '</span><button class="btn xs cyan" data-skill-up="' + i + '">강화</button>') +
        '</div></div>';
    });
    if (ultVars.length > 1) {
      html += '<div class="ult-variant-box"><div class="uv-title">궁극기 필살기 <b>' + ultVars.length + '종</b> <small>— 노란색 필살기 버튼을 누를 때마다 직전과 겹치지 않게 랜덤 발동</small></div>' +
        ultVars.map(function (v, vi) { return '<div class="uv-row' + (v.v === 'classic' ? ' base' : '') + '"><span class="uv-idx">' + (vi + 1) + '</span><b>' + esc(v.name) + '</b><span class="uv-sub">' + esc(v.sub || '') + '</span></div>'; }).join('') + '</div>';
    }
    html += '</div><div class="small mt6">교체 지원 공격: <b>' + esc(cfg.support.name) + '</b> — ' + esc(cfg.support.desc) + '</div>';
    if (cfg.passives && cfg.passives.length) {
      html += '<div class="divider"></div><div class="small" style="font-weight:800;color:#cfe0ff">고유 패시브 ' + cfg.passives.length + '종</div>';
      cfg.passives.forEach(function (p) {
        html += '<div class="skill-row" style="padding:6px 0"><div class="skill-key" style="background:rgba(255,209,102,.14);border-color:rgba(255,209,102,.5);color:#ffe9a8">P</div><div class="skill-main"><div class="skill-name">' + esc(p.name) + '</div><div class="skill-desc">' + esc(p.desc) + '</div></div></div>';
      });
    }
    html += '</div>';

    // v2: 전용 무기 / 특성 패널
    html += '<div id="v2-weapon-panel"></div><div id="v2-talent-panel"></div>';

    // 장비 6슬롯
    html += '<div class="panel mt10"><div class="panel-title"><span>장비</span><small>6슬롯 · 클릭해서 장착/강화</small></div><div class="equip-slots">';
    const eqMap = Save.state.items.filter(function (it) { return it.equippedBy === id; });
    D.SLOTS.forEach(function (slot) {
      const it = eqMap.find(function (x) { return x.slot === slot.id; });
      if (it) {
        html += '<button class="equip-slot filled" data-eq-slot="' + slot.id + '">' +
          '<span class="es-ico">' + slot.icon + '</span>' +
          '<span class="es-main"><span class="es-slot">' + slot.name + ' · <span style="color:' + rarityColor(it.rarity) + '">' + D.RARITIES[it.rarity].name + '</span></span>' +
          '<span class="es-name">' + esc(Save.itemDisplayName(it)) + '</span>' +
          '<span class="es-stat">' + Save.itemStatText(it) + '</span></span></button>';
      } else {
        html += '<button class="equip-slot" data-eq-slot="' + slot.id + '">' +
          '<span class="es-ico">' + slot.icon + '</span>' +
          '<span class="es-main"><span class="es-slot">' + slot.name + '</span><span class="es-name muted">비어 있음 — 장착하기</span></span></button>';
      }
    });
    html += '</div><div class="btn-row mt10"><button class="btn ghost sm" id="btn-go-equip-from-hero">장비 인벤토리 →</button></div></div>';
    html += '</div></div>'; // 우측/레이아웃

    body.innerHTML = html;

    // 이벤트
    body.querySelectorAll('[data-hero-tab]').forEach(function (b) {
      b.addEventListener('click', function () { sfx('click'); UI.currentHero = b.dataset.heroTab; renderHeroes(); });
    });
    const btnLv = body.querySelector('#btn-levelup');
    if (btnLv) btnLv.addEventListener('click', function () {
      const r = Save.levelUp(id);
      if (r.ok) { sfx('levelup'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
      UI.refresh();
    });
    body.querySelector('#btn-hero-team').addEventListener('click', function () { sfx('click'); UI.showScreen('team'); });
    const btnEv = body.querySelector('#btn-evolve');
    if (btnEv) btnEv.addEventListener('click', function () {
      const r = Save.evolve(id);
      if (r.ok) { sfx('evolve'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
      UI.refresh();
    });
    body.querySelectorAll('[data-skill-up]').forEach(function (b) {
      b.addEventListener('click', function () {
        const i = parseInt(b.dataset.skillUp, 10);
        const r = Save.upgradeSkill(id, i);
        if (r.ok) { sfx('enhance'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
        UI.refresh();
      });
    });
    body.querySelectorAll('[data-eq-slot]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        const slot = b.dataset.eqSlot;
        const it = Save.state.items.find(function (x) { return x.equippedBy === id && x.slot === slot; });
        if (it) openItemModal(it.uid);
        else openEquipPicker(id, slot);
      });
    });
    body.querySelector('#btn-go-equip-from-hero').addEventListener('click', function () { sfx('click'); UI.showScreen('equip'); });
    if (global.UIv2 && global.UIv2.afterHeroesRender) global.UIv2.afterHeroesRender(id);
  }

  function statCell(label, value) {
    return '<div class="stat-cell"><span>' + label + '</span><b>' + value + '</b></div>';
  }

  function openEquipPicker(heroId, slotId) {
    const slot = D.SLOT_MAP[slotId];
    const list = Save.state.items.filter(function (it) { return it.slot === slotId; });
    let inner = '<h3>' + D.HEROES_DB[heroId].name + ' — ' + slot.name + ' 장착</h3>';
    if (!list.length) {
      inner += '<p class="muted">보유 중인 ' + slot.name + ' 장비가 없습니다. 스테이지를 클리어해 장비를 획득하세요.</p>';
    } else {
      inner += '<div class="modal-list">';
      list.forEach(function (it) {
        const cur = it.equippedBy ? ' · <span style="color:' + (it.equippedBy === heroId ? '#4ade80' : '#9fd9ff') + '">' + (it.equippedBy === heroId ? '현재 장착 중' : D.HEROES_DB[it.equippedBy].name + ' 장착 중 → 이동') + '</span>' : '';
        inner += '<button class="modal-list-item" data-pick="' + it.uid + '">' +
          '<span style="width:36px;height:36px;border-radius:8px;display:grid;place-items:center;background:rgba(255,255,255,.07)">' + slot.icon + '</span>' +
          '<span class="mli-main"><span class="mli-name" style="color:' + rarityColor(it.rarity) + '">' + esc(Save.itemDisplayName(it)) + '</span>' +
          '<span class="mli-sub">' + D.RARITIES[it.rarity].name + ' · Lv.' + it.lvl + ' · ' + Save.itemStatText(it) + cur + '</span></span></button>';
      });
      inner += '</div>';
    }
    inner += '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
    UI.openModal(inner, function (box) {
      box.querySelectorAll('[data-pick]').forEach(function (b) {
        b.addEventListener('click', function () {
          const r = Save.equipItem(parseInt(b.dataset.pick, 10), heroId);
          if (r.ok) { sfx('equip'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
          UI.closeModal(); UI.refresh();
        });
      });
    });
  }

  function openItemModal(uid) {
    const it = Save.state.items.find(function (x) { return x.uid === uid; });
    if (!it) return;
    const slot = D.SLOT_MAP[it.slot];
    const eqName = it.equippedBy ? D.HEROES_DB[it.equippedBy].name : '장착 안 됨';
    const cost = Save.enhanceCost(it);
    let inner = '<h3 style="color:' + rarityColor(it.rarity) + '">' + esc(Save.itemDisplayName(it)) + '</h3>' +
      '<p>' + D.RARITIES[it.rarity].name + ' ' + slot.name + ' · Lv.' + it.lvl + ' · ' + eqName + '<br>' +
      '<b style="color:#9fd9ff">' + Save.itemStatText(it) + '</b>' + (it.enh < 20 ? ' <span class="small">(다음 강화: ' + Save.itemStatText({ slot: it.slot, rarity: it.rarity, lvl: it.lvl, enh: it.enh + 1 }) + ')</span>' : ' <span class="small">(최대 강화)</span>') + '</p>' +
      '<div class="modal-actions">' +
      (it.enh < 20 ? '<button class="btn gold" id="mi-enhance" ' + (Save.state.currencies.gold < cost ? 'disabled' : '') + '>강화 +1 (🪙 ' + fmt(cost) + ')</button>' : '<button class="btn ghost" disabled>강화 MAX (+20)</button>') +
      '<button class="btn ghost" id="mi-unequip">해제</button>' +
      '</div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
    UI.openModal(inner, function (box) {
      const be = box.querySelector('#mi-enhance');
      if (be) be.addEventListener('click', function () {
        const r = Save.enhanceItem(uid);
        if (r.ok) { sfx('enhance'); UI.toast(r.msg, 'ok'); UI.closeModal(); UI.refresh(); }
        else { sfx('error'); UI.toast(r.msg, 'error'); }
      });
      box.querySelector('#mi-unequip').addEventListener('click', function () {
        const r = Save.unequipItem(uid);
        if (r.ok) { sfx('equip'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
        UI.closeModal(); UI.refresh();
      });
    });
  }

  /* ===================== 팀 편성 ===================== */
  function renderTeam() {
    const st = Save.state;
    const body = $('team-body');
    let html = '<div class="panel"><div class="panel-title"><span>출전 팀 (3인)</span><small>슬롯을 눌러 영웅 교체</small></div><div class="team-slots">';
    st.team.forEach(function (id, i) {
      const h = D.HEROES_DB[id], hs = st.heroes[id];
      html += '<button class="team-slot" data-slot="' + i + '">' +
        (h.art ? '<img src="' + h.art + '" alt="">' : '') +
        '<span class="ts-order">' + (i + 1) + '</span><span class="ts-lv">Lv.' + hs.level + '</span>' +
        '<span class="ts-info"><span class="ts-name">' + esc(h.name) + '</span><span class="ts-role">' + esc(h.role) + ' · ' + esc(h.element) + '</span></span></button>';
    });
    html += '</div></div>';

    html += '<div class="panel"><div class="team-power-big"><span>팀 전투력</span><b>' + fmt(Save.teamPower()) + '</b></div></div>';

    // 시너지
    const syn = Save.synergyStatus();
    html += '<div class="panel"><div class="panel-title"><span>팀 시너지</span><small>3인 조합에 따라 자동 발동</small></div>';
    syn.forEach(function (s) {
      html += '<div class="synergy-row ' + (s.active ? 'active' : '') + '">' +
        '<span class="sy-ico">' + s.rule.icon + '</span>' +
        '<div><div class="sy-name">' + esc(s.rule.name) + '</div><div class="sy-desc">' + esc(s.rule.desc) + '</div><div class="small">조건: ' + esc(s.rule.req) + '</div></div>' +
        '<span class="sy-state">' + (s.active ? '발동 중' : '미발동') + '</span></div>';
    });
    html += '</div>';

    html += '<div class="panel"><div class="panel-title"><span>편성 안내</span></div><p class="small">전투 중 하단 교체 버튼(PC: Q / W / E 또는 1 / 2 / 3)으로 즉시 영웅을 바꿀 수 있습니다. 교체 시 새 영웅이 지원 공격을 발동합니다. 1번 슬롯 영웅으로 전투를 시작합니다.</p></div>';
    body.innerHTML = html;

    body.querySelectorAll('[data-slot]').forEach(function (b) {
      b.addEventListener('click', function () { sfx('click'); openTeamPicker(parseInt(b.dataset.slot, 10)); });
    });
  }

  function openTeamPicker(slotIdx) {
    const st = Save.state;
    let inner = '<h3>' + (slotIdx + 1) + '번 슬롯 — 영웅 선택</h3><div class="modal-list">';
    D.PLAYABLE_HERO_IDS.forEach(function (id) {
      const h = D.HEROES_DB[id], hs = st.heroes[id];
      if (!h || !hs || !hs.owned) return;
      const isCur = st.team[slotIdx] === id;
      const pos = st.team.indexOf(id);
      inner += '<button class="modal-list-item" data-team-pick="' + id + '">' +
        (h.art ? '<img src="' + h.art + '" alt="">' : '<span style="display:inline-grid;place-items:center;width:36px;height:36px;border-radius:9px;background:linear-gradient(160deg,' + (h.color || '#1e3a8a') + ',' + (h.color2 || '#0b1220') + ');color:#fff;font-weight:800;flex:0 0 36px">' + esc(String(h.name).slice(0, 1)) + '</span>') +
        '<span class="mli-main"><span class="mli-name">' + esc(h.name) + ' ' + (isCur ? '<span class="equipped-tag">현재 슬롯</span>' : '') + '</span>' +
        '<span class="mli-sub">Lv.' + hs.level + ' · ' + esc(h.role) + ' · ' + (pos >= 0 ? pos + 1 + '번 슬롯' : '대기') + '</span></span></button>';
    });
    inner += '</div><div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
    UI.openModal(inner, function (box) {
      box.querySelectorAll('[data-team-pick]').forEach(function (b) {
        b.addEventListener('click', function () {
          const pick = b.dataset.teamPick;
          const cur = st.team[slotIdx];
          const oldIdx = st.team.indexOf(pick);
          if (pick !== cur) {
            if (oldIdx >= 0) st.team[oldIdx] = cur; // 자리 교환
            st.team[slotIdx] = pick;
            // 중복/누락 방지
            const uniq = [];
            st.team.forEach(function (x) { if (uniq.indexOf(x) < 0) uniq.push(x); });
            D.PLAYABLE_HERO_IDS.forEach(function (id) { if (uniq.length < 3 && uniq.indexOf(id) < 0) uniq.push(id); });
            st.team = uniq.slice(0, 3);
            Save.commit();
            sfx('equip');
            UI.toast(D.HEROES_DB[pick].name + '을(를) ' + (slotIdx + 1) + '번 슬롯에 편성했습니다.', 'ok');
          }
          UI.closeModal(); UI.refresh();
        });
      });
    });
  }

  /* ===================== 장비 인벤토리 ===================== */
  function renderEquip() {
    const st = Save.state;
    const body = $('equip-body');
    let html = '<div class="panel"><div class="panel-title"><span>보유 장비</span><small>총 ' + st.items.length + '개 · 강화 +1~+20 (성공 확률 100%)</small></div>' +
      '<div class="filter-row">' +
      '<button class="filter-chip ' + (UI.equipFilter === 'all' ? 'active' : '') + '" data-filter="all">전체</button>' +
      D.SLOTS.map(function (s) { return '<button class="filter-chip ' + (UI.equipFilter === s.id ? 'active' : '') + '" data-filter="' + s.id + '">' + s.icon + ' ' + s.name + '</button>'; }).join('') +
      '</div>';
    let items = st.items.slice();
    if (UI.equipFilter !== 'all') items = items.filter(function (it) { return it.slot === UI.equipFilter; });
    items.sort(function (a, b) {
      const da = D.RARITIES[a.rarity].order, db = D.RARITIES[b.rarity].order;
      if (da !== db) return db - da;
      if (a.lvl !== b.lvl) return b.lvl - a.lvl;
      return b.enh - a.enh;
    });
    html += '</div>';

    if (!items.length) {
      html += '<div class="panel empty-state">' + (UI.equipFilter === 'all' ? '보유 중인 장비가 없습니다. 스테이지를 클리어하면 장비를 획득합니다.' : '이 슬롯의 장비가 없습니다.') + '</div>';
    } else {
      html += '<div class="inv-list mt10">';
      items.forEach(function (it) {
        const slot = D.SLOT_MAP[it.slot];
        const cost = Save.enhanceCost(it);
        const eqName = it.equippedBy ? D.HEROES_DB[it.equippedBy].name : null;
        html += '<div class="inv-item" data-item="' + it.uid + '">' +
          '<span class="ii-ico" style="border-color:' + rarityColor(it.rarity) + '55">' + slot.icon + '</span>' +
          '<div class="ii-main">' +
          '<div class="ii-name" style="color:' + rarityColor(it.rarity) + '">' + esc(Save.itemDisplayName(it)) + '</div>' +
          '<div class="ii-sub"><span>' + D.RARITIES[it.rarity].name + ' · ' + slot.name + ' · Lv.' + it.lvl + '</span>' + (eqName ? '<span class="equipped-tag">' + esc(eqName) + ' 장착 중</span>' : '') + '</div>' +
          '<div class="ii-stat">' + Save.itemStatText(it) + (it.enh < 20 ? ' <span class="muted">→ +1: ' + Save.itemStatText({ slot: it.slot, rarity: it.rarity, lvl: it.lvl, enh: it.enh + 1 }) + '</span>' : ' <span class="muted">MAX</span>') + '</div>' +
          '</div>' +
          '<div class="ii-acts">' +
          '<button class="btn xs gold" data-inv-enh="' + it.uid + '" ' + (it.enh >= 20 ? 'disabled' : '') + '>' + (it.enh >= 20 ? '강화 MAX' : '강화 🪙' + fmt(cost)) + '</button>' +
          (eqName ? '<button class="btn xs ghost" data-inv-unequip="' + it.uid + '">해제</button>' : '<button class="btn xs cyan" data-inv-equip="' + it.uid + '">장착</button>') +
          '</div></div>';
      });
      html += '</div>';
    }
    body.innerHTML = html;

    body.querySelectorAll('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () { UI.equipFilter = b.dataset.filter; sfx('click'); renderEquip(); });
    });
    body.querySelectorAll('[data-inv-enh]').forEach(function (b) {
      b.addEventListener('click', function () {
        const r = Save.enhanceItem(parseInt(b.dataset.invEnh, 10));
        if (r.ok) { sfx('enhance'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
        UI.refresh();
      });
    });
    body.querySelectorAll('[data-inv-unequip]').forEach(function (b) {
      b.addEventListener('click', function () {
        const r = Save.unequipItem(parseInt(b.dataset.invUnequip, 10));
        if (r.ok) { sfx('equip'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
        UI.refresh();
      });
    });
    body.querySelectorAll('[data-inv-equip]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        const uid = parseInt(b.dataset.invEquip, 10);
        const it = Save.state.items.find(function (x) { return x.uid === uid; });
        if (!it) return;
        const slot = D.SLOT_MAP[it.slot];
        let inner = '<h3>' + esc(Save.itemDisplayName(it)) + ' — 장착할 영웅</h3><div class="modal-list">';
        Save.state.team.forEach(function (hid) {
          const cur = Save.state.items.find(function (x) { return x.equippedBy === hid && x.slot === it.slot; });
          inner += '<button class="modal-list-item" data-eq-hero="' + hid + '">' +
            (D.HEROES_DB[hid].art ? '<img src="' + D.HEROES_DB[hid].art + '" alt="">' : '<span style="display:inline-grid;place-items:center;width:36px;height:36px;border-radius:9px;background:linear-gradient(160deg,' + (D.HEROES_DB[hid].color || '#1e3a8a') + ',' + (D.HEROES_DB[hid].color2 || '#0b1220') + ');color:#fff;font-weight:800;flex:0 0 36px">' + esc(String(D.HEROES_DB[hid].name).slice(0, 1)) + '</span>') +
            '<span class="mli-main"><span class="mli-name">' + esc(D.HEROES_DB[hid].name) + '</span>' +
            '<span class="mli-sub">' + (cur ? '현재 ' + slot.name + ': ' + esc(Save.itemDisplayName(cur)) + ' → 교체' : slot.name + ' 슬롯 비어 있음') + '</span></span></button>';
        });
        inner += '</div><div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
        UI.openModal(inner, function (box) {
          box.querySelectorAll('[data-eq-hero]').forEach(function (hb) {
            hb.addEventListener('click', function () {
              const r = Save.equipItem(uid, hb.dataset.eqHero);
              if (r.ok) { sfx('equip'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
              UI.closeModal(); UI.refresh();
            });
          });
        });
      });
    });
  }

  /* ===================== 도감 ===================== */
  function renderCodex() {
    const st = Save.state;
    const body = $('codex-body');
    const tab = UI.codexTab;
    let html = '<div class="tab-row">' +
      '<button class="tab-btn ' + (tab === 'heroes' ? 'active' : '') + '" data-tab="heroes">영웅 ' + D.HERO_LIST.length + '</button>' +
      '<button class="tab-btn ' + (tab === 'bosses' ? 'active' : '') + '" data-tab="bosses">보스 15</button>' +
      '<button class="tab-btn ' + (tab === 'chapters' ? 'active' : '') + '" data-tab="chapters">챕터 10</button>' +
      '</div>';

    if (tab === 'heroes') {
      const owned = D.HERO_LIST.filter(function (h) { return h.playable; }).length;
      html += '<div class="codex-progress"><span>영웅 도감</span><span><b>' + owned + '</b> / ' + D.HERO_LIST.length + '</span></div>';
      html += '<div class="codex-grid">';
      D.HERO_LIST.forEach(function (h) {
        if (h.playable) {
          html += '<button class="codex-card owned" data-codex-hero="' + h.id + '">' +
            '<span class="cc-own">보유</span>' +
            '<span class="cc-art">' + (h.art ? '<img src="' + h.art + '" alt="" loading="lazy">' : '<span style="display:grid;place-items:center;width:100%;height:100%;background:linear-gradient(160deg,' + (h.color || '#1e3a8a') + ',' + (h.color2 || '#0b1220') + ');font-family:\'Black Han Sans\',sans-serif;font-size:26px;color:#fff">' + esc(String(h.name).slice(0, 1)) + '</span>') + '</span>' +
            '<span class="cc-body"><span class="cc-name">' + esc(h.name) + '</span><span class="cc-sub">' + esc(h.role) + ' · ' + D.RARITIES[h.rarity].name + '</span></span></button>';
        } else {
          html += '<button class="codex-card locked" data-codex-hero="' + h.id + '">' +
            '<span class="cc-art"><span class="cc-lock">🔒</span></span>' +
            '<span class="cc-body"><span class="cc-name" style="color:#9aa9c4">' + esc(h.name) + '</span><span class="cc-sub">' + esc(h.role) + ' · ' + D.RARITIES[h.rarity].name + '</span></span></button>';
        }
      });
      html += '</div>';
      html += '<p class="small mt10">보유 영웅 7인(기존 3인 + v2 신규 4인)은 즉시 전투 가능합니다. 나머지 ' + (D.HERO_LIST.length - owned) + '명은 확장 데이터 구조에 등록되어 있습니다.</p>';
    } else if (tab === 'bosses') {
      const playN = D.BOSS_LIST.filter(function (b) { return b.playable; }).length;
      html += '<div class="codex-progress"><span>보스 도감</span><span><b>' + playN + '</b> / 15</span></div>';
      html += '<div class="codex-grid">';
      D.BOSS_LIST.forEach(function (b) {
        if (b.playable) {
          html += '<button class="codex-card owned" data-codex-boss="' + b.id + '">' +
            '<span class="cc-own">격파 가능</span>' +
            '<span class="cc-art">' + (b.art ? '<img src="' + b.art + '" alt="" loading="lazy">' : '<span style="display:grid;place-items:center;width:100%;height:100%;background:linear-gradient(160deg,' + (b.bodyCol || '#3b1220') + ',' + (b.coreCol || '#ff9a3d') + ');font-family:\'Black Han Sans\',sans-serif;font-size:20px;color:#fff">' + esc(String(b.name).replace(/[^A-Z]/g, '').slice(0, 2)) + '</span>') + '</span>' +
            '<span class="cc-body"><span class="cc-name">' + esc(b.name) + '</span><span class="cc-sub">' + esc(b.kor) + ' · CH.' + b.chapter + '</span></span></button>';
        } else {
          html += '<button class="codex-card locked" data-codex-boss="' + b.id + '">' +
            '<span class="cc-art"><span class="cc-lock">🔒</span></span>' +
            '<span class="cc-body"><span class="cc-name" style="color:#9aa9c4">' + esc(b.name) + '</span><span class="cc-sub">' + esc(b.kor) + ' · CH.' + b.chapter + '</span></span></button>';
        }
      });
      html += '</div>';
      html += '<p class="small mt10">DESTROYER · MECHA X · SHADOW KING · CHAOS MASTER · FROST QUEEN · DARK KNIGHT 6종 보스가 4단계 패턴으로 싸웁니다. 각 챕터 10스테이지의 최종 보스로 등장하며, 나머지 보스는 추후 업데이트에서 개방됩니다.</p>';
    } else {
      html += '<div class="chapter-list">';
      D.CHAPTERS_DB.forEach(function (ch) {
        const boss = D.BOSSES_DB[ch.bossId];
        const clearedN = Save.chapterClearedCount(ch.id);
        const playable = ch.id <= (D.PLAYABLE_CHAPTER_MAX || 6);
        const unlocked = Save.isChapterUnlocked(ch.id);
        const rowState = unlocked ? (' · 클리어 ' + clearedN + '/10') : (playable ? ' · ' + chapterLockReason(ch.id) : ' · 🔒 추후 개방');
        html += '<div class="chapter-row ' + (unlocked ? '' : 'locked') + '">' +
          '<span class="cr-num">' + ch.id + '</span>' +
          '<div><div class="cr-name">' + esc(ch.name) + rowState + '</div><div class="cr-desc">' + esc(ch.desc) + '</div></div>' +
          '<div class="cr-boss">' + esc(boss.name) + '<br>' + esc(boss.kor) + '</div></div>';
      });
      html += '</div>';
      html += '<p class="small mt10">총 10챕터 × 10스테이지 = 100스테이지. 챕터 1~' + (D.PLAYABLE_CHAPTER_MAX || 6) + '(총 ' + ((D.PLAYABLE_CHAPTER_MAX || 6) * 10) + '스테이지)는 순번 해금으로 플레이 가능하며, 이전 챕터 보스(N-10)를 포함한 1~10 스테이지를 모두 클리어하면 다음 챕터가 순차 개방됩니다.</p>';
    }
    body.innerHTML = html;

    body.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { UI.codexTab = b.dataset.tab; sfx('click'); renderCodex(); });
    });
    body.querySelectorAll('[data-codex-hero]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        const h = D.HEROES_DB[b.dataset.codexHero];
        let inner = '<h3>' + esc(h.name) + ' <span class="tag">' + esc(h.role) + '</span></h3>' +
          (h.art ? '<img src="' + h.art + '" alt="" style="width:100%;height:170px;object-fit:cover;object-position:50% 15%;border-radius:12px;margin-bottom:8px">' : '') +
          '<p>' + esc(h.desc) + '</p>' +
          '<p class="small mt6">' + D.RARITIES[h.rarity].name + ' · ' + esc(h.element) + ' · ' + h.tags.join(' / ') + '</p>' +
          (h.playable
            ? '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="codex-to-hero">영웅 관리로 →</button></div>'
            : '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn" disabled>PHASE 2 구현 예정</button></div>');
        UI.openModal(inner, function (box) {
          const go = box.querySelector('#codex-to-hero');
          if (go) go.addEventListener('click', function () { UI.closeModal(); UI.currentHero = h.id; UI.showScreen('heroes'); });
        });
      });
    });
    body.querySelectorAll('[data-codex-boss]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        const boss = D.BOSSES_DB[b.dataset.codexBoss];
        let inner = '<h3>' + esc(boss.name) + ' — ' + esc(boss.kor) + '</h3>';
        if (boss.art) inner += '<img src="' + boss.art + '" alt="" style="width:100%;height:150px;object-fit:cover;border-radius:12px;margin-bottom:8px">';
        inner += '<p>' + esc(boss.desc) + '</p>';
        if (boss.playable) {
          inner += '<div class="modal-list">' + (boss.phases || []).map(function (p) { return '<div class="modal-list-item"><div class="mli-main"><div class="mli-name" style="color:' + (p.color || '#ffd166') + '">' + esc(p.name) + '</div><div class="mli-sub">' + esc(p.desc) + '</div></div></div>'; }).join('') + '</div>';
          if (boss.id === 'destroyer') {
            inner += '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="codex-to-boss">보스 도전 →</button></div>';
          } else {
            inner += '<p class="small mt6">CHAPTER ' + boss.chapter + ' 스테이지 ' + boss.chapter + '-10 최종 보스 — 챕터 ' + (boss.chapter - 1) + ' 보스(' + (boss.chapter - 1) + '-10) 클리어 시 개방</p>' +
              '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
          }
        } else {
          inner += '<p class="small mt6">CHAPTER ' + boss.chapter + ' · 추후 업데이트에서 구현 예정</p><div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
        }
        UI.openModal(inner, function (box) {
          const go = box.querySelector('#codex-to-boss');
          if (go) go.addEventListener('click', function () { UI.closeModal(); openBossModal(); });
        });
      });
    });
  }

  /* ===================== 프로필 전환 모달 ===================== */
  function profileRowHTML(p) {
    const maxCh = D.PLAYABLE_CHAPTER_MAX || 6;
    const sub = p.hasData
      ? '클리어 ' + p.cleared + '/' + (maxCh * 10) + ' · 개방 챕터 ' + p.chapters + ' · 🪙 ' + fmt(p.gold) + ' · Lv합 ' + p.levelSum
      : '새 프로필 — 전환하면 새 저장 슬롯이 만들어집니다';
    return '<button class="profile-row' + (p.active ? ' active' : '') + '" data-profile="' + p.id + '"' + (p.active ? ' aria-current="true"' : '') + '>' +
      '<span class="pr-avatar" style="background:linear-gradient(135deg,' + p.color + ',#1e293b)">' + p.avatar + '</span>' +
      '<span class="pr-main"><b class="pr-name">' + p.badge + '</b><small>' + esc(sub) + '</small></span>' +
      (p.active ? '<span class="pr-now">현재</span>' : '<span class="pr-go">전환</span>') +
      '</button>';
  }

  function switchToProfile(id) {
    if (!id || id === Save.profile.id) return false;
    const r = Save.switchProfile(id);
    if (!r.ok) { sfx('error'); UI.toast(r.msg || '프로필을 전환할 수 없습니다.', 'error'); return false; }
    UI.currentHero = 'mymanman'; UI.equipFilter = 'all'; UI.codexTab = 'heroes';
    if (A) { try { A.applySettings(Save.state.settings); } catch (e) {} }
    sfx('confirm');
    UI.closeModal();
    UI.refresh();
    UI.toast(Save.profile.badge + ' 프로필로 전환했습니다. 진행도는 프로필별로 따로 저장됩니다.', 'ok');
    return true;
  }

  function openProfileModal() {
    const list = Save.profileSummaries();
    let inner = '<h3>👤 사용자 프로필</h3>' +
      '<p class="muted">지후 · 아빠 · 게스트는 각각 독립된 저장 슬롯을 사용합니다. 전환해도 다른 프로필의 진행도·골드·영웅은 그대로 유지됩니다.</p>' +
      '<div class="profile-list">' + list.map(profileRowHTML).join('') + '</div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
    UI.openModal(inner, function (box) {
      box.querySelectorAll('[data-profile]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.dataset.profile === Save.profile.id) { UI.closeModal(); return; }
          switchToProfile(b.dataset.profile);
        });
      });
    });
  }

  /* ===================== 설정 ===================== */
  function renderSettings() {
    const st = Save.state, s = st.settings;
    const body = $('settings-body');
    const backup = Save.state.items.length;
    const prof = Save.profile;
    const maxCh = D.PLAYABLE_CHAPTER_MAX || 6;
    let html = '';
    html += '<div class="panel profile-panel"><div class="panel-title"><span>👤 사용자 프로필</span><small>현재: ' + prof.badge + ' · 프로필별 독립 저장</small></div>' +
      '<div class="profile-list">' + Save.profileSummaries().map(profileRowHTML).join('') + '</div>' +
      '<p class="small mt6">지후 · 아빠 · 게스트를 눌러 바로 전환할 수 있습니다. 전환해도 다른 프로필의 데이터는 유지됩니다.</p></div>';
    html += '<div class="panel"><div class="panel-title"><span>그래픽</span><small>다음 전투부터 적용</small></div>' +
      '<div class="set-row"><div class="sr-label"><b>그래픽 품질</b><small>파티클 · 해상도 · 이펙트 밀도 조절</small></div>' +
      '<div class="seg" id="seg-quality">' +
      ['high', 'medium', 'low'].map(function (q) { return '<button data-q="' + q + '" class="' + (s.quality === q ? 'active' : '') + '">' + ({ high: '높음', medium: '중간', low: '낮음' })[q] + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="set-row"><div class="sr-label"><b>전투 카메라 시야</b><small>와이드: 한 단계 더 멀리서 전장 전체 · 기본: 가까운 클래식 시야 · 상황별 자동 구도 연출 포함</small></div>' +
      '<div class="seg" id="seg-camview">' +
      ['wide', 'normal'].map(function (v) { return '<button data-v="' + v + '" class="' + ((s.battleCam === 'normal' ? 'normal' : 'wide') === v ? 'active' : '') + '">' + ({ wide: '와이드', normal: '기본' })[v] + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="set-row"><div class="sr-label"><b>3D 전투 렌더 (Three.js)</b><small>' + (typeof WebGLRenderingContext !== 'undefined' ? 'ON: 실제 3D 전투 무대 · OFF/미지원: 2D 캔버스 폴백' : 'WebGL 미지원 기기 — 2D 폴백 유지') + '</small></div><button class="switch ' + (s.render3d !== false ? 'on' : '') + '" id="sw-3d" aria-label="3D 전투"><i></i></button></div></div>';

    html += '<div class="panel"><div class="panel-title"><span>사운드</span><small>오케스트라 BGM 10종 · 크로스페이드 · 덕킹 · 10종 입체 효과음 · 궁극기 음성 15종</small></div>' +
      '<div class="set-row"><div class="sr-label"><b>배경 음악 (BGM)</b><small>로비 · 캐릭터 선택 · 전투 · 보스 테마</small></div><button class="switch ' + (s.bgm ? 'on' : '') + '" id="sw-bgm" aria-label="BGM"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>BGM 볼륨</b><small>0 ~ 100%</small></div><input class="rng" id="rng-bgmvol" type="range" min="0" max="100" value="' + Math.round((s.bgmVol != null ? s.bgmVol : 0.55) * 100) + '"></div>' +
      '<div class="set-row"><div class="sr-label"><b>효과음 (SFX)</b><small>영웅별 공격·피격·스킬·궁극기 + UI</small></div><button class="switch ' + (s.sfx ? 'on' : '') + '" id="sw-sfx" aria-label="SFX"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>필살기 음성 (보이스)</b><small>궁극기·스킬·출전 시 영웅별 한국어 대사 1회 재생 · SFX OFF 시 자동 음소거 · Voice: elevenlabs.io</small></div><button class="switch ' + (s.voice !== false ? 'on' : '') + '" id="sw-voice" aria-label="필살기 음성"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>SFX 볼륨</b><small>0 ~ 100%</small></div><input class="rng" id="rng-sfxvol" type="range" min="0" max="100" value="' + Math.round((s.sfxVol != null ? s.sfxVol : 0.9) * 100) + '"></div>' +
      '<div class="set-row"><div class="sr-label"><b>전체 마스터 볼륨</b><small>0 ~ 100%</small></div><input class="rng" id="rng-vol" type="range" min="0" max="100" value="' + Math.round(s.volume * 100) + '"></div>' +
      '<div class="btn-row"><button class="btn cyan sm" id="btn-open-music">🎼 음악 라이브러리 · Suno AI 연계</button></div>' +
      '</div>';

    const vibSupported = (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function');
    html += '<div class="panel"><div class="panel-title"><span>진동 · 조작</span><small>5단계 차등 진동 (일반/강공격/크리티컬/궁극기/보스 처치)</small></div>' +
      '<div class="set-row"><div class="sr-label"><b>진동 (Vibration)</b><small>' + (vibSupported ? '이 기기는 진동을 지원합니다 (navigator.vibrate)' : '이 기기는 진동 미지원 — 화면 흔들림·플래시로 대체됩니다') + '</small></div><button class="switch ' + (s.vibrate !== false ? 'on' : '') + '" id="sw-vib" aria-label="진동"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>카메라 흔들림 (Shake)</b><small>ON: 타격·궁극기·보스 연출 흔들림 · OFF: 흔들림 없이 고정 카메라</small></div><button class="switch ' + (s.shake !== false ? 'on' : '') + '" id="sw-shake" aria-label="카메라 흔들림"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>닥터 스트레인지 자동 조준</b><small>ON: 자동으로 적을 조준 · OFF: 바라보는 방향으로 수동 사격</small></div><button class="switch ' + (s.autoAim !== false ? 'on' : '') + '" id="sw-aim" aria-label="자동 조준"><i></i></button></div>' +
      '</div>';

    html += '<div class="panel"><div class="panel-title"><span>전투 기본값</span><small>전투 중에도 토글 가능</small></div>' +
      '<div class="set-row"><div class="sr-label"><b>자동 전진</b><small>적이 없을 때 오른쪽으로 자동 이동</small></div><button class="switch ' + (s.autoAdvance ? 'on' : '') + '" id="sw-adv" aria-label="자동 전진"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>자동 공격</b><small>사거리 안에 적이 있으면 기본 공격 자동 시전</small></div><button class="switch ' + (s.autoAttack ? 'on' : '') + '" id="sw-atk" aria-label="자동 공격"><i></i></button></div>' +
      '</div>';

    html += '<div class="panel"><div class="panel-title"><span>데이터 백업 / 복원</span><small>JSON · 보유 영웅/레벨/장비/재화/스테이지/설정</small></div>' +
      '<div class="backup-box">' +
      '<div class="backup-info">[' + prof.badge + '] 영웅 Lv. ' + D.PLAYABLE_HERO_IDS.map(function (id) { return st.heroes[id].level; }).join(' / ') + ' · 장비 ' + backup + '개 · 클리어 ' + Save.totalCleared() + '/' + (maxCh * 10) + ' · 🪙 ' + fmt(st.currencies.gold) + '</div>' +
      '<div class="btn-row">' +
      '<button class="btn cyan" id="btn-export">⬇ JSON 내보내기</button>' +
      '<label class="btn ghost file-btn">⬆ JSON 파일 선택<input type="file" id="file-import" accept=".json,application/json"></label>' +
      '</div>' +
      '<textarea id="ta-json" placeholder="내보낸 JSON을 여기에 붙여넣고 [텍스트 복원]을 누르세요."></textarea>' +
      '<div class="btn-row"><button class="btn ghost" id="btn-import-text">텍스트 복원</button><button class="btn ghost" id="btn-load-text">현재 데이터 불러오기</button></div>' +
      '<div class="backup-info">손상된 JSON · 다른 게임의 백업 · 형식 오류는 자동으로 차단됩니다. 중복 uid와 잘못된 값은 정리해 복원합니다.</div>' +
      '</div></div>';

    html += '<div class="panel"><div class="panel-title"><span>데이터 초기화</span><small>' + prof.badge + ' 프로필만 초기화 · 되돌릴 수 없음</small></div>' +
      '<div class="btn-row"><button class="btn danger" id="btn-reset">' + prof.badge + ' 데이터 초기화</button></div>' +
      '<p class="small mt6">현재 프로필(' + prof.name + ')의 보유 영웅, 레벨, 장비, 재화, 스테이지 진행, 설정만 처음 상태로 돌아갑니다. 다른 프로필의 데이터는 그대로 유지됩니다.</p></div>';

    html += '<div class="panel"><div class="panel-title"><span>정보</span></div>' +
      '<p class="small">HEROES: RISE OF LEGENDS — v2.0 PREMIUM · 데이터 v' + D.GAME_VERSION + '<br>Three.js 3D 전투(WebGL, 2D 폴백) · 오케스트라 BGM 10종 + Web Audio · localStorage·IndexedDB 저장 · JSON 백업<br>총 진행: 전투 ' + st.progress.totalBattles + '회 · 처치 ' + st.progress.totalKills + ' · 궁극기 ' + st.progress.totalUltimates + '회 · 보스 클리어 ' + st.progress.bossClears + '회</p></div>';
    body.innerHTML = html;

    body.querySelectorAll('[data-profile]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.profile === Save.profile.id) { sfx('click'); UI.toast('이미 ' + Save.profile.badge + ' 프로필입니다.', 'ok'); return; }
        switchToProfile(b.dataset.profile);
      });
    });

    const sw3d = body.querySelector('#sw-3d');
    if (sw3d) sw3d.addEventListener('click', function () {
      st.settings.render3d = !(st.settings.render3d !== false); Save.commit(); sfx('click');
      UI.toast('3D 전투 렌더를 ' + (st.settings.render3d ? '켰습니다' : '껐습니다') + ' (다음 전투부터 적용)', 'ok');
      renderSettings();
    });
    body.querySelectorAll('#seg-quality button').forEach(function (b) {
      b.addEventListener('click', function () {
        st.settings.quality = b.dataset.q; Save.commit(); sfx('click');
        UI.toast('그래픽 품질을 ' + b.textContent + '(으)로 설정했습니다.', 'ok'); renderSettings();
      });
    });
    body.querySelectorAll('#seg-camview button').forEach(function (b) {
      b.addEventListener('click', function () {
        st.settings.battleCam = b.dataset.v === 'normal' ? 'normal' : 'wide'; Save.commit(); sfx('click');
        UI.toast('전투 카메라 시야를 ' + b.textContent + '(으)로 설정했습니다.', 'ok'); renderSettings();
      });
    });
    const btnMusic = body.querySelector('#btn-open-music');
    if (btnMusic) btnMusic.addEventListener('click', function () { sfx('click'); UI.showScreen('music'); });
    body.querySelector('#sw-bgm').addEventListener('click', function () {
      st.settings.bgm = !st.settings.bgm; Save.commit(); if (A) { A.applySettings(st.settings); }
      sfx('click'); renderSettings();
    });
    body.querySelector('#sw-sfx').addEventListener('click', function () {
      st.settings.sfx = !st.settings.sfx; Save.commit(); if (A) { A.applySettings(st.settings); }
      sfx('confirm'); renderSettings();
    });
    const swVoice = body.querySelector('#sw-voice');
    if (swVoice) swVoice.addEventListener('click', function () {
      st.settings.voice = !(st.settings.voice !== false); Save.commit(); if (A) { A.applySettings(st.settings); }
      sfx('click'); renderSettings();
    });
    const rng = body.querySelector('#rng-vol');
    rng.addEventListener('input', function () {
      st.settings.volume = (parseInt(rng.value, 10) || 0) / 100;
      if (A) A.applySettings(st.settings);
    });
    rng.addEventListener('change', function () { Save.commit(); });
    const rngB = body.querySelector('#rng-bgmvol');
    if (rngB) {
      rngB.addEventListener('input', function () { st.settings.bgmVol = (parseInt(rngB.value, 10) || 0) / 100; if (A) A.applySettings(st.settings); });
      rngB.addEventListener('change', function () { Save.commit(); });
    }
    const rngS = body.querySelector('#rng-sfxvol');
    if (rngS) {
      rngS.addEventListener('input', function () { st.settings.sfxVol = (parseInt(rngS.value, 10) || 0) / 100; if (A) A.applySettings(st.settings); });
      rngS.addEventListener('change', function () { Save.commit(); sfx('confirm'); });
    }
    const swVib = body.querySelector('#sw-vib');
    if (swVib) swVib.addEventListener('click', function () {
      st.settings.vibrate = !(st.settings.vibrate !== false); Save.commit(); sfx('click');
      if (st.settings.vibrate && typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
      renderSettings();
    });
    const swShake = body.querySelector('#sw-shake');
    if (swShake) swShake.addEventListener('click', function () {
      st.settings.shake = !(st.settings.shake !== false); Save.commit(); sfx('click'); renderSettings();
    });
    const swAim = body.querySelector('#sw-aim');
    if (swAim) swAim.addEventListener('click', function () { st.settings.autoAim = !(st.settings.autoAim !== false); Save.commit(); sfx('click'); renderSettings(); });
    body.querySelector('#sw-adv').addEventListener('click', function () { st.settings.autoAdvance = !st.settings.autoAdvance; Save.commit(); sfx('click'); renderSettings(); });
    body.querySelector('#sw-atk').addEventListener('click', function () { st.settings.autoAttack = !st.settings.autoAttack; Save.commit(); sfx('click'); renderSettings(); });

    // 내보내기
    body.querySelector('#btn-export').addEventListener('click', function () {
      try {
        const json = Save.exportJSON();
        const ta = body.querySelector('#ta-json');
        if (ta) ta.value = json;
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const d = new Date();
        const pad = function (n) { return n < 10 ? '0' + n : '' + n; };
        const fname = 'heroes-rise-' + prof.id + '-save-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
        const a = document.createElement('a');
        a.href = url; a.download = fname;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
        sfx('coin');
        UI.toast('JSON 백업을 내보냈습니다. (' + fname + ')', 'ok');
      } catch (e) {
        sfx('error'); UI.toast('내보내기에 실패했습니다.', 'error');
      }
    });
    // 파일 복원
    body.querySelector('#file-import').addEventListener('change', function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        const res = Save.importJSON(String(reader.result || ''));
        if (res.ok) { sfx('confirm'); UI.toast(res.msg, 'ok'); UI.showScreen('settings'); }
        else { sfx('error'); UI.toast(res.msg, 'error'); }
      };
      reader.onerror = function () { sfx('error'); UI.toast('파일을 읽을 수 없습니다.', 'error'); };
      reader.readAsText(f);
      ev.target.value = '';
    });
    // 텍스트 복원
    body.querySelector('#btn-import-text').addEventListener('click', function () {
      const text = body.querySelector('#ta-json').value;
      if (!text.trim()) { sfx('error'); UI.toast('복원할 JSON을 입력하세요.', 'error'); return; }
      const res = Save.importJSON(text);
      if (res.ok) { sfx('confirm'); UI.toast(res.msg, 'ok'); UI.showScreen('settings'); }
      else { sfx('error'); UI.toast(res.msg, 'error'); }
    });
    body.querySelector('#btn-load-text').addEventListener('click', function () {
      body.querySelector('#ta-json').value = Save.exportJSON();
      sfx('click');
      UI.toast('현재 데이터 JSON을 불러왔습니다.', 'ok');
    });
    // 초기화
    body.querySelector('#btn-reset').addEventListener('click', function () {
      sfx('click');
      let inner = '<h3>' + prof.badge + ' 프로필 데이터 초기화</h3><p>이 프로필의 모든 영웅 성장, 장비, 재화, 스테이지 진행이 삭제되고 처음 상태로 돌아갑니다. 이 작업은 되돌릴 수 없습니다. (다른 프로필은 유지)</p>' +
        '<div class="modal-actions"><button class="btn ghost" data-modal-close>취소</button><button class="btn danger" id="modal-reset-yes">초기화 진행</button></div>';
      UI.openModal(inner, function (box) {
        box.querySelector('#modal-reset-yes').addEventListener('click', function () {
          Save.resetAll();
          sfx('defeat');
          UI.closeModal();
          UI.toast('데이터가 초기화되었습니다.', 'ok');
          UI.currentHero = 'mymanman'; UI.equipFilter = 'all'; UI.codexTab = 'heroes';
          UI.showScreen('menu');
        });
      });
    });
  }

  /* ===================== 초기화 (정적 버튼/이벤트) ===================== */
  function init() {
    // 뒤로가기 히스토리 초기화
    histReplace({ hv: 1, screen: 'menu', modal: false });
    global.addEventListener('popstate', function (ev) { UI.handlePopState(ev); });
    // 메뉴 버튼
    function on(id, fn) { const n = $(id); if (n) n.addEventListener('click', function () { sfx('click'); fn(); }); }
    on('btn-go-stages', function () { UI.showScreen('stages'); });
    on('btn-doomsday', function () { if (global.UniverseUI && global.UniverseUI.openDoomsday) global.UniverseUI.openDoomsday(); else UI.showScreen('stages'); });
    on('btn-go-heroes', function () { UI.showScreen('heroes'); });
    on('btn-go-select', function () { UI.showScreen('select'); });
    on('btn-go-missions', function () { UI.showScreen('missions'); });
    on('btn-go-team', function () { UI.showScreen('team'); });
    on('btn-go-equip', function () { UI.showScreen('equip'); });
    on('btn-go-codex', function () { UI.showScreen('codex'); });
    on('btn-go-settings', function () { UI.showScreen('settings'); });
    on('btn-go-music', function () { UI.showScreen('music'); });
    on('btn-go-cinema', function () { UI.showScreen('cinema'); });
    on('btn-boss', function () { openBossModal(); });
    on('btn-wave', function () { openWaveModal(); });
    on('btn-profile-switch', function () { openProfileModal(); });

    // 뒤로 버튼
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('back');
        const fb = b.dataset.back || 'menu';
        const hs = histState();
        if (hs && hs.hv && UI.screen !== 'menu') { try { global.history.back(); return; } catch (e) {} }
        UI.showScreen(fb);
      });
    });

    // 메뉴 불티 (CSS 애니메이션)
    const embers = $('menu-embers');
    if (embers) {
      for (let i = 0; i < 16; i++) {
        const s = document.createElement('i');
        s.style.left = (Math.random() * 100) + '%';
        s.style.animationDuration = (6 + Math.random() * 7).toFixed(1) + 's';
        s.style.animationDelay = (-Math.random() * 10).toFixed(1) + 's';
        s.style.width = s.style.height = (2 + Math.random() * 4).toFixed(1) + 'px';
        embers.appendChild(s);
      }
    }

    // 첫 제스처에서 오디오 활성화
    function firstGesture() {
      if (A) { A.unlock(); A.applySettings(Save.state.settings); if (UI.screen !== 'battle') A.setTrack('menu'); }
    }
    document.addEventListener('pointerdown', firstGesture, { passive: true });
    document.addEventListener('keydown', firstGesture);

    // 로드 복구 안내
    const info = Save.loadInfo;
    if (info && info.recovered && info.message) setTimeout(function () { UI.toast(info.message, 'error'); }, 600);
  }

  UI.openProfileModal = openProfileModal;
  UI.switchToProfile = switchToProfile;
  global.UI = UI;
  global.UI.init = init;
})(window);
