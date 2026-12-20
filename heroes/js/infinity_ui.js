/* =====================================================================
 * HEROES: RISE OF LEGENDS — INFINITY WAR UI
 * 인피니티 워 5단계 스토리 · 보석 컬렉션 · THE FINAL SNAP 이벤트 연출
 *   ① 우주 공간 전환 → ② 6보석 등장 → ③ 건틀릿 장착 → ④ 에너지 결합 →
 *   ⑤ 에너지 폭발 → ⑥ 최종 보스 결전 → ⑦ 6보석 조합 궁극기 → ⑧ 엔딩
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  const IW = D && D.INFINITY;
  const Save = global.GameSave;
  const A = global.GameAudio;
  const UI = global.UI;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sfx(n) { if (A) A.sfx(n); }
  function vib(p) { try { if (navigator && typeof navigator.vibrate === 'function') { const st = Save && Save.state; if (!st || !st.settings || st.settings.vibrate !== false) navigator.vibrate(p); } } catch (e) {} }
  function later(ms, fn) { const id = setTimeout(function () { try { fn(); } catch (e) {} }, ms); EV.timers.push(id); return id; }
  function clearTimers() { if (EV.timers) EV.timers.forEach(function (t) { clearTimeout(t); }); EV.timers = []; }

  const EV = { active: false, mode: null, step: 0, timers: [], raf: null, last: 0, t: 0, parts: [], endRaf: null };

  const InfinityUI = {};

  function stoneChip(id, mode) {
    const S = IW.STONES[id];
    const own = Save.hasStone ? Save.hasStone(id) : false;
    if (mode === 'mini') {
      return '<span class="ms-gem ' + (own ? 'owned' : 'locked') + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '" title="' + S.name + '">' + S.icon + '</span>';
    }
    return '<span class="hs-gem ' + (own ? 'owned' : 'locked') + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + '</span>';
  }

  /* ---------------- 메인 메뉴 · 화면 보석 현황 갱신 ---------------- */
  InfinityUI.refreshStones = function () {
    if (!IW || !Save || !Save.state) return;
    const cnt = Save.stonesCount ? Save.stonesCount() : 0;
    const ms = $('menu-stones');
    if (ms) {
      let html = '<span class="ms-label">💎 인피니티 보석 <b>' + cnt + '</b>/6</span><span class="ms-gems">';
      IW.STONE_ORDER.forEach(function (id) { html += stoneChip(id, 'mini'); });
      html += '</span>';
      if (ms._html !== html) { ms._html = html; ms.innerHTML = html; }
    }
    const sub = $('menu-infinity-sub');
    if (sub) {
      const s5 = Save.infinityStageCleared ? Save.infinityStageCleared('iw-5') : false;
      const fUnlocked = Save.isFinalSnapUnlocked ? Save.isFinalSnapUnlocked() : false;
      const total = IW.STAGES.length;
      const cleared = Save.infinity && Save.infinity.cleared ? Object.keys(Save.infinity.cleared).filter(function (k) { return k.indexOf('iw-') === 0 && k !== 'iw-final'; }).length : 0;
      const txt = fUnlocked ? ('보석 ' + cnt + '/6 · 🌌 THE FINAL SNAP 개방! · ' + total + ' 스테이지') : (total + ' 스테이지 · 클리어 ' + cleared + '/' + total + ' · 보석 ' + cnt + '/6');
      if (sub.textContent !== txt) sub.textContent = txt;
    }
    if (UI && UI.screen === 'infinity') { try { renderInfinity(); } catch (e) {} }
  };

  /* ---------------- 인피니티 워 화면 ---------------- */
  function renderInfinity() {
    const body = $('infinity-body'); if (!body || !IW) return;
    const inf = Save.ensureInfinity ? Save.ensureInfinity() : Save.infinity;
    const cnt = Save.stonesCount();
    const cur = $('cur-infinity');
    if (cur) cur.innerHTML = '<span class="cur gold"><i>💎</i><b>' + cnt + '/6</b></span>';

    let html = '';
    const totalStages = IW.STAGES.length;
    // 헤더 배너
    html += '<div class="panel iw-hero-panel">' +
      '<div class="iw-hero-top"><div><div class="iw-eyebrow">INFINITY WAR UPDATE</div><h3 class="iw-title">인피니티 워 <small>STAGE 1~' + totalStages + '</small></h3></div>' +
      '<div class="iw-progress-ring"><b>' + cnt + '</b><small>/ 6</small></div></div>' +
      '<p class="iw-hero-desc">스토리라인을 따라 빌런 보스를 쓰러뜨리고 <b>인피니티 보석 6종</b>을 모아라. STAGE 5 클리어 + 6보석 수집 시 <b>INFINITY EVENT — THE FINAL SNAP</b>이 개방된다. STAGE 6~' + totalStages + '은 직전 단계를 클리어해야 다음 단계가 1개씩 순차 개방된다 — <b>STAGE 5 클리어 → STAGE 6(멀티버스의 균열) → STAGE 6 클리어 → STAGE 7(시간의 지배자 캉) → STAGE 7 클리어 → STAGE 8(영원한 전설)</b>.</p>' +
      '<div class="iw-stone-strip">' + IW.STONE_ORDER.map(function (id) { return stoneChip(id, 'mini'); }).join('') + '</div>' +
      '</div>';

    // 보석 컬렉션 (영구 등록)
    html += '<div class="panel"><div class="panel-title"><span>💎 인피니티 보석 컬렉션 · 인벤토리</span><small>획득 ' + cnt + ' / 6 · 영구 보관 · 중복 획득 방지</small></div>' +
      '<div class="iw-collection">';
    IW.STONE_ORDER.forEach(function (id) {
      const S = IW.STONES[id];
      const own = Save.hasStone(id);
      const rec = inf && inf.stones ? inf.stones[id] : null;
      html += '<div class="iw-stone-card ' + (own ? 'owned' : 'locked') + '" data-stone-card="' + id + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' +
        '<div class="isc-gem"><span>' + S.icon + '</span></div>' +
        '<div class="isc-info"><b>' + S.name + '</b><small class="isc-kor">' + S.kor + '</small>' +
        '<span class="isc-ability">✦ ' + S.ability + '</span>' +
        '<span class="isc-state">' + (own ? ('✔ 획득 완료 · STAGE ' + (rec && rec.stage ? rec.stage : S.rewardStage) + ' 보상') : ('🔒 미획득 · STAGE ' + S.rewardStage + ' 보상')) + '</span></div>' +
        '</div>';
    });
    html += '</div></div>';

    // 스테이지 1~8
    html += '<div class="panel"><div class="panel-title"><span>스토리 스테이지</span><small>순차 개방 · STAGE 1~5 보스 격파 시 인피니티 보석 획득 · STAGE 6~' + totalStages + ' 고등급 장비 보상</small></div><div class="iw-stage-list">';
    IW.STAGES.forEach(function (st) {
      const boss = IW.BOSSES[st.bossId];
      const unlocked = Save.isInfinityStageUnlocked(st.id);
      const cleared = Save.infinityStageCleared(st.id);
      const rec = inf && inf.cleared ? inf.cleared[st.id] : null;
      const rewards = (st.rewardsList || []).map(function (sid) { const S = IW.STONES[sid]; return '<span class="iw-reward-chip" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + ' ' + S.name + '</span>'; }).join('');
      const rarityName = (D.RARITIES && D.RARITIES[st.itemRarity]) ? D.RARITIES[st.itemRarity].name : '희귀';
      const rewardHtml = rewards || ('<span class="iw-reward-chip" style="--c:#fbbf24;--cg:#fef3c7;--cr:251,191,36">🏆 ' + rarityName + ' 장비 확정</span>');
      html += '<button class="iw-stage-card ' + (unlocked ? 'unlocked' : 'locked') + ' ' + (cleared ? 'cleared' : '') + '" data-iw-stage="' + st.id + '" type="button">' +
        '<span class="iwst-num">STAGE ' + st.num + '</span>' +
        '<span class="iwst-body">' +
        '<span class="iwst-title">' + esc(st.title) + (cleared ? ' <i class="iwst-check">✔ 클리어' + (rec ? ' ×' + rec.count : '') + '</i>' : '') + '</span>' +
        '<span class="iwst-story">' + esc(st.story) + '</span>' +
        '<span class="iwst-meta"><span class="iwst-boss" style="color:' + boss.coreCol + '">💀 ' + esc(boss.name) + ' <small>' + esc(boss.eng) + '</small></span><span class="iwst-bg">🏙 ' + esc(st.bgName) + '</span></span>' +
        '<span class="iwst-rewards">보상 ' + rewardHtml + '</span>' +
        '<span class="iwst-state">' + (unlocked ? (cleared ? '재도전 가능 ▶' : '도전 가능 ▶') : ('🔒 STAGE ' + (st.num - 1) + ' 클리어 시 개방')) + '</span>' +
        '</span></button>';
    });
    html += '</div></div>';

    // 최종 이벤트
    const fUnlocked = Save.isFinalSnapUnlocked();
    const fCleared = inf && inf.eventCleared;
    html += '<div class="panel iw-final-panel ' + (fUnlocked ? 'open' : 'locked') + (fCleared ? ' cleared' : '') + '">' +
      '<div class="panel-title"><span>🌌 INFINITY EVENT — THE FINAL SNAP</span><small>' + (fUnlocked ? (fCleared ? '✔ 클리어 완료' : '개방됨') : '🔒 잠김') + '</small></div>' +
      '<p class="iw-final-desc">STAGE 5 클리어 + 인피니티 보석 6개를 모두 모으면 특별 이벤트가 개방됩니다. 6보석의 힘을 하나로 결합해 최후의 결전과 엔딩을 완성하라.</p>' +
      '<div class="iw-event-steps">' + IW.EVENT_STEPS.map(function (s) { return '<span class="iw-ev-step" data-ev-step="' + s.n + '"><b>' + s.n + '</b>' + esc(s.label) + '</span>'; }).join('') + '</div>' +
      (fUnlocked
        ? '<button class="btn gold iw-final-btn" id="btn-final-snap" type="button">' + (fCleared ? '🌌 THE FINAL SNAP 다시 보기 ▶' : '🌌 INFINITY EVENT — THE FINAL SNAP 시작 ▶') + '</button>'
        : '<div class="iw-final-lock">🔒 ' + esc(Save.finalSnapLockReason()) + '</div>') +
      '</div>';

    body.innerHTML = html;

    body.querySelectorAll('[data-iw-stage]').forEach(function (b) {
      b.addEventListener('click', function () {
        const st = IW.STAGE_MAP[b.dataset.iwStage];
        if (!st) return;
        if (!Save.isInfinityStageUnlocked(st.id)) {
          sfx('error');
          const num = st.num || 1;
          UI.toast('🔒 STAGE ' + (num - 1) + '를 먼저 클리어하세요.', 'error');
          return;
        }
        sfx('click');
        openStageModal(st);
      });
    });
    const fb = $('btn-final-snap');
    if (fb) fb.addEventListener('click', function () { sfx('confirm'); InfinityUI.startFinalEvent(); });
  }

  function openStageModal(st) {
    const boss = IW.BOSSES[st.bossId];
    const rewards = (st.rewardsList || []).map(function (sid) {
      const S = IW.STONES[sid];
      return '<span class="iw-reward-chip big" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + ' ' + S.name + ' <small>' + S.kor + ' · ' + S.ability + '</small></span>';
    }).join('');
    const rec = Save.infinity && Save.infinity.cleared ? Save.infinity.cleared[st.id] : null;
    const rarityName = (D.RARITIES && D.RARITIES[st.itemRarity]) ? D.RARITIES[st.itemRarity].name : '희귀';
    const stoneRewardRow = (st.rewardsList && st.rewardsList.length)
      ? '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">인피니티 보석 보상</div><div class="iw-reward-row">' + rewards + '</div></div></div>'
      : '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">보석 보상 없음</div><div class="mli-sub">STAGE 6~' + IW.STAGES.length + '은 인피니티 보석 대신 ' + rarityName + ' 등급 장비 확정 + 대량 골드·경험치·진화석·스킬 코어·영웅 조각을 지급합니다.</div></div></div>';
    let inner = '<div class="iw-modal">' +
      '<div class="iw-modal-head"><span class="iwst-num">STAGE ' + st.num + '</span><h3>' + esc(st.title) + '</h3></div>' +
      '<p>' + esc(st.story) + '</p>' +
      '<div class="modal-list">' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name" style="color:' + boss.coreCol + '">💀 ' + esc(boss.name) + ' <small>' + esc(boss.eng) + '</small></div><div class="mli-sub">' + esc(boss.kor) + ' — ' + esc(boss.desc) + '</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">🖼 배경 · ' + esc(st.bgName) + '</div><div class="mli-sub">보스 체력 30% 이하에서 2차 페이즈 변신 · 고유 BGM · 전용 패턴</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">패턴</div><div class="mli-sub">' + boss.phases.map(function (p) { return esc(p.name) + ' — ' + esc(p.desc); }).join(' / ') + '</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">보상</div><div class="mli-sub">🪙 ' + st.rewards.gold.toLocaleString() + ' · ✨ ' + st.rewards.exp + ' · 🔮 ' + st.rewards.evo + ' · ⬡ ' + st.rewards.core + ' · 🧩 ' + st.rewards.shards + ' · 장비 1종' + ((st.rewardsList && st.rewardsList.length) ? ' · 보너스 장비 1종' : ' · 첫 클리어 보너스 장비 1종') + '</div></div></div>' +
      stoneRewardRow +
      (rec ? '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">클리어 기록</div><div class="mli-sub">' + rec.count + '회 클리어' + (rec.bestTime ? ' · 최단 ' + rec.bestTime + '초' : '') + '</div></div></div>' : '') +
      '</div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="iw-start-stage">도전 시작 ▶</button></div>' +
      '</div>';
    UI.openModal(inner, function (box) {
      const btn = box.querySelector('#iw-start-stage');
      if (btn) btn.addEventListener('click', function () {
        sfx('confirm'); UI.closeModal();
        if (global.GameBattle) global.GameBattle.start({ mode: 'infinity', stageId: st.id });
      });
    });
  }

  /* ---------------- THE FINAL SNAP 연출 (①~⑤) ---------------- */
  function buildEventDOM(full) {
    const stones = $('iwe-stones');
    if (stones) {
      stones.innerHTML = IW.STONE_ORDER.map(function (id, i) {
        const S = IW.STONES[id];
        return '<div class="iwe-stone' + (full ? ' show mount' : '') + '" data-ev-stone="' + id + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + ';--i:' + i + '"><span>' + S.icon + '</span></div>';
      }).join('');
    }
    const slots = document.querySelectorAll('#iwe-g-palm .iwe-slot');
    slots.forEach(function (sl) {
      const id = sl.dataset.slot; const S = IW.STONES[id];
      sl.className = 'iwe-slot' + (full ? ' filled' : '');
      sl.style.setProperty('--c', S.color); sl.style.setProperty('--cg', S.glow); sl.style.setProperty('--cr', S.rgb);
      sl.textContent = full ? S.icon : '';
    });
    const dots = $('iwe-stepdots');
    if (dots) dots.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<i data-dot="' + n + '"></i>'; }).join('');
    const ov = $('iw-event');
    if (ov) { ov.classList.remove('step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'step-6', 'step-7', 'snap'); }
    const desc = $('iwe-desc');
    if (desc && !full) desc.textContent = '수집한 6개의 인피니티 보석이 우주를 가로질러 하나가 된다…';
  }

  function setEvStep(n) {
    EV.step = n;
    const ov = $('iw-event'); if (!ov) return;
    ov.dataset.step = String(n);
    ov.classList.remove('step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'step-6', 'step-7');
    ov.classList.add('step-' + n);
    const sp = IW.EVENT_STEPS[n - 1];
    const lb = $('iwe-steplabel'); if (lb && sp) lb.textContent = sp.n + '. ' + sp.label;
    document.querySelectorAll('#iwe-stepdots i').forEach(function (d) { d.classList.toggle('on', parseInt(d.dataset.dot, 10) <= n); });
    const desc = $('iwe-desc');
    if (desc) {
      desc.textContent = {
        1: '우주 공간으로 화면이 전환된다…',
        2: '수집한 6개의 인피니티 보석이 모습을 드러낸다!',
        3: '보석들이 하나씩 건틀릿에 장착된다…',
        4: '6개 보석의 에너지가 하나로 결합한다…',
        5: '화면 전체에 강렬한 에너지가 폭발한다!',
        6: '최종 보스와의 특별 결전이 시작된다!',
        7: '6보석 조합 궁극기가 발동한다 — THE FINAL SNAP!',
        8: '엔딩 컷신 및 최종 클리어'
      }[n] || '';
    }
  }

  function startCanvasLoop(mode) {
    const cv = $('iw-event-canvas'); if (!cv) return;
    let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) {}
    EV.mode = mode || 'intro';
    function size() { const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(300, Math.round((cv.clientWidth || window.innerWidth) * dpr)); cv.height = Math.max(300, Math.round((cv.clientHeight || window.innerHeight) * dpr)); if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size();
    EV.parts = [];
    for (let i = 0; i < 110; i++) {
      EV.parts.push({ a: Math.random() * Math.PI * 2, r: Math.random() * 0.7 + 0.05, sp: 0.08 + Math.random() * 0.3, hue: IW.STONE_ORDER[i % 6], size: 1 + Math.random() * 2.2 });
    }
    EV.last = 0; EV.t = 0;
    if (EV.raf) cancelAnimationFrame(EV.raf);
    function loop(now) {
      if (!EV.active) { EV.raf = null; return; }
      const dt = Math.min(0.05, ((now - (EV.last || now)) / 1000) || 0.016); EV.last = now; EV.t += dt;
      EV.raf = requestAnimationFrame(loop);
      if (!ctx) return;
      const W = cv.clientWidth || window.innerWidth, H = cv.clientHeight || window.innerHeight;
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;
      // 워프 스타 라인
      const speed = EV.step >= 5 || EV.mode === 'finale' ? 3.4 : (EV.step >= 2 ? 1.6 : 0.9);
      for (let i = 0; i < EV.parts.length; i++) {
        const p = EV.parts[i];
        p.r += dt * p.sp * speed;
        if (p.r > 0.9) { p.r = 0.02; p.a = Math.random() * Math.PI * 2; }
        const x1 = cx + Math.cos(p.a) * p.r * W * 0.75, y1 = cy + Math.sin(p.a) * p.r * H * 0.75;
        const x2 = cx + Math.cos(p.a) * (p.r + 0.02 * speed) * W * 0.75, y2 = cy + Math.sin(p.a) * (p.r + 0.02 * speed) * H * 0.75;
        const S = IW.STONES[p.hue];
        ctx.strokeStyle = 'rgba(' + S.rgb + ',' + Math.min(0.9, 0.25 + p.r) + ')';
        ctx.lineWidth = p.size * (0.5 + p.r * 0.8);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      // 에너지 폭발 링 (step 5 / finale)
      if (EV.step >= 5 || EV.mode === 'finale') {
        const k = (EV.t % 2.4) / 2.4;
        for (let j = 0; j < 3; j++) {
          const kk = (k + j * 0.3) % 1;
          ctx.strokeStyle = 'rgba(255,225,140,' + (0.55 * (1 - kk)) + ')';
          ctx.lineWidth = 5 * (1 - kk) + 1;
          ctx.beginPath(); ctx.arc(cx, cy, kk * Math.max(W, H) * 0.75, 0, Math.PI * 2); ctx.stroke();
        }
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.55);
        g.addColorStop(0, 'rgba(255,240,180,' + (0.35 + 0.2 * Math.sin(EV.t * 18)) + ')'); g.addColorStop(0.5, 'rgba(251,191,36,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
    }
    EV.raf = requestAnimationFrame(loop);
  }
  function stopCanvasLoop() { if (EV.raf) { cancelAnimationFrame(EV.raf); EV.raf = null; } }

  function finishToBattle() {
    if (!EV.active || EV.mode !== 'intro') return;
    clearTimers(); stopCanvasLoop();
    const ov = $('iw-event'); if (ov) { ov.classList.add('hidden'); ov.className = 'iw-event hidden'; }
    EV.active = false;
    if (global.GameBattle) global.GameBattle.start({ mode: 'infinity', stageId: 'iw-final' });
  }

  InfinityUI.startFinalEvent = function () {
    if (!IW || !Save || !Save.state) return false;
    if (!Save.isFinalSnapUnlocked()) {
      sfx('error');
      if (UI && UI.toast) UI.toast('🔒 ' + Save.finalSnapLockReason(), 'error');
      return false;
    }
    if (EV.active) return false;
    const ov = $('iw-event'); if (!ov) { if (global.GameBattle) global.GameBattle.start({ mode: 'infinity', stageId: 'iw-final' }); return true; }
    // 연출 오버레이는 #screen-battle 안에 있으므로 화면을 전투 화면으로 전환한다 (BGM은 유지)
    if (UI && UI.showScreen) UI.showScreen('battle');
    try { Save.ensureInfinity().eventSeen = true; Save.save(); } catch (e) {}
    clearTimers();
    buildEventDOM(false);
    ov.classList.remove('hidden');
    ov.className = 'iw-event running';
    EV.active = true; EV.mode = 'intro'; EV.step = 0; EV.timers = [];
    setEvStep(1);
    startCanvasLoop('intro');
    sfx('stoneCast'); vib([25, 20, 50]);
    // ① 우주 공간 전환 (1.4s)
    later(1400, function () {
      setEvStep(2); sfx('stoneCast'); vib([20, 20, 40]);
      const sts = $('iwe-stones'); if (sts) sts.classList.add('show');
      const sc = document.querySelectorAll('#iwe-stones .iwe-stone');
      sc.forEach(function (e, i) { setTimeout(function () { e.classList.add('show'); }, 80 * i); });
    });
    // ② 6보석 등장 → ③ 건틀릿 장착 (3.0s)
    later(3000, function () {
      setEvStep(3); sfx('select');
      IW.STONE_ORDER.forEach(function (sid, i) {
        later(260 + i * 360, function () {
          const el = document.querySelector('#iwe-stones .iwe-stone[data-ev-stone="' + sid + '"]');
          if (el) el.classList.add('mount');
          const slot = document.querySelector('#iwe-g-palm .iwe-slot[data-slot="' + sid + '"]');
          if (slot) { slot.classList.add('filled'); slot.textContent = IW.STONES[sid].icon; slot.style.setProperty('--c', IW.STONES[sid].color); slot.style.setProperty('--cg', IW.STONES[sid].glow); }
          sfx('confirm'); vib([12, 20, 12]);
        });
      });
    });
    // ④ 에너지 결합 (5.9s)
    later(5900, function () { setEvStep(4); sfx('chargeSfx'); sfx('stoneCast', 200); vib([20, 30, 40]); });
    // ⑤ 전 화면 에너지 폭발 (7.5s)
    later(7500, function () {
      setEvStep(5); sfx('snap'); vib([60, 40, 120, 40, 260]);
      const ov2 = $('iw-event'); if (ov2) ov2.classList.add('snap');
    });
    // ⑥ 최종 보스 특별 결전 시작 (9.2s)
    later(9200, function () { finishToBattle(); });
    return true;
  };

  /* ---------------- ⑦ 6보석 조합 궁극기 → ⑧ 엔딩 ---------------- */
  InfinityUI.playFinalUltimate = function () {
    const ov = $('iw-event'); if (!ov) { const r = global.GameBattle && global.GameBattle.finishFinalSnap ? global.GameBattle.finishFinalSnap() : null; showEnding(r); return; }
    clearTimers();
    buildEventDOM(true);
    ov.classList.remove('hidden');
    ov.className = 'iw-event running';
    EV.active = true; EV.step = 7; EV.timers = [];
    setEvStep(7);
    startCanvasLoop('finale');
    sfx('stoneCast'); sfx('chargeSfx', 120); vib([30, 20, 60]);
    later(1100, function () {
      const ov2 = $('iw-event'); if (ov2) ov2.classList.add('snap');
      sfx('snap'); sfx('explodeSfx', 100); vib([70, 40, 140, 40, 300]);
    });
    later(3100, function () {
      clearTimers(); stopCanvasLoop();
      ov.classList.add('hidden'); ov.className = 'iw-event hidden';
      EV.active = false;
      const res = (global.GameBattle && global.GameBattle.finishFinalSnap) ? global.GameBattle.finishFinalSnap() : null;
      try { if (global.GameBattle) global.GameBattle.stop(); } catch (e) {}
      showEnding(res);
    });
  };

  function endingCanvasLoop() {
    const cv = $('iw-ending-canvas'); if (!cv) return;
    let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) {}
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(300, Math.round((cv.clientWidth || window.innerWidth) * dpr));
    cv.height = Math.max(300, Math.round((cv.clientHeight || window.innerHeight) * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = cv.clientWidth || window.innerWidth, H = cv.clientHeight || window.innerHeight;
    const stars = []; for (let i = 0; i < 90; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.4, s: Math.random() * 0.5 + 0.1, tw: Math.random() * 6 });
    const fw = [];
    let last = 0, t = 0;
    function loop(now) {
      if (!EV.active || EV.mode !== 'ending') { EV.endRaf = null; return; }
      const dt = Math.min(0.05, ((now - (last || now)) / 1000) || 0.016); last = now; t += dt;
      EV.endRaf = requestAnimationFrame(loop);
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]; s.y += s.s * dt * 12; if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
        ctx.fillStyle = 'rgba(255,245,210,' + (0.35 + 0.35 * Math.abs(Math.sin(t * 2 + s.tw))) + ')';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      if (Math.random() < dt * 2.2) {
        const S = IW.STONES[IW.STONE_ORDER[Math.floor(Math.random() * 6)]];
        const fx = W * (0.15 + Math.random() * 0.7), fy = H * (0.15 + Math.random() * 0.5);
        for (let k = 0; k < 18; k++) fw.push({ x: fx, y: fy, vx: Math.cos(k / 18 * Math.PI * 2) * (40 + Math.random() * 90), vy: Math.sin(k / 18 * Math.PI * 2) * (40 + Math.random() * 90), life: 1.1, max: 1.1, c: S.rgb, r: 2 + Math.random() * 2 });
      }
      for (let i = fw.length - 1; i >= 0; i--) {
        const p = fw[i]; p.life -= dt; if (p.life <= 0) { fw.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.vx *= 0.985;
        ctx.fillStyle = 'rgba(' + p.c + ',' + (p.life / p.max) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.life / p.max), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (EV.endRaf) cancelAnimationFrame(EV.endRaf);
    EV.endRaf = requestAnimationFrame(loop);
  }

  function showEnding(result) {
    const el = $('iw-ending'); if (!el) return;
    const st = Save.state;
    const cnt = Save.stonesCount ? Save.stonesCount() : 6;
    const inf = Save.ensureInfinity ? Save.ensureInfinity() : (st.infinity || {});
    const s5 = inf.cleared && inf.cleared['iw-5'] ? inf.cleared['iw-5'] : null;
    const es = $('iwe-end-stones');
    if (es) {
      es.innerHTML = IW.STONE_ORDER.map(function (id) {
        const S = IW.STONES[id];
        return '<span class="iwe-end-stone" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + '</span>';
      }).join('');
    }
    const txt = $('iwe-end-text');
    if (txt) {
      txt.innerHTML = '<p class="line l1">6개의 인피니티 보석이 하나로 결합했다.</p>' +
        '<p class="line l2">우주를 집어삼키려던 최종 위협이 무너지고, 은하에 평화가 돌아온다.</p>' +
        '<p class="line l3">영웅들은 각자의 도시로 돌아갔지만, 인피니티의 전설은 영원히 남는다.</p>';
    }
    const cr = $('iwe-end-credit');
    if (cr) {
      const res = result && result.res ? result.res : null;
      cr.innerHTML = '<b>— INFINITY WAR COMPLETE —</b>' +
        '<span>STAGE 1~5 클리어 · 인피니티 보석 ' + cnt + ' / 6 · THE FINAL SNAP 클리어</span>' +
        (s5 && s5.bestTime ? '<span>STAGE 5 최단 클리어 ' + s5.bestTime + '초</span>' : '') +
        (res ? '<span>최종 결전 보상 🪙 ' + Number(res.gold || 0).toLocaleString() + ' · ✨ ' + (res.exp || 0) + '</span>' : '') +
        ((Save.isInfinityStageUnlocked && Save.isInfinityStageUnlocked('iw-6')) ? '<span>🔓 다음 스테이지 개방 — STAGE 6 – 멀티버스의 균열 (STAGE 6 클리어 시 STAGE 7 → STAGE 8 순차 개방)</span>' : '') +
        '<span class="credit-sub">HEROES: RISE OF LEGENDS — v3.1 INFINITY WAR UPDATE</span>';
    }
    el.classList.remove('hidden'); el.classList.add('show'); el.dataset.step = '8';
    EV.active = true; EV.mode = 'ending'; EV.step = 8;
    endingCanvasLoop();
    sfx('winFanfare'); sfx('stoneGet', 450); vib([40, 30, 80, 30, 200]);
  }

  function hideEnding() {
    const el = $('iw-ending'); if (el) { el.classList.add('hidden'); el.classList.remove('show'); }
    if (EV.endRaf) { cancelAnimationFrame(EV.endRaf); EV.endRaf = null; }
    if (EV.mode === 'ending') EV.active = false;
    stopCanvasLoop();
  }

  InfinityUI.eventState = function () {
    const ov = $('iw-event'); const el = $('iw-ending');
    return {
      active: EV.active, mode: EV.mode, step: EV.step,
      eventVisible: !!(ov && !ov.classList.contains('hidden')),
      dataStep: ov ? (ov.dataset.step || '') : '',
      endingVisible: !!(el && !el.classList.contains('hidden')),
      stepLabel: $('iwe-steplabel') ? $('iwe-steplabel').textContent : ''
    };
  };

  InfinityUI.render = renderInfinity;
  InfinityUI.init = function () {
    const b = $('btn-infinity-war');
    if (b) b.addEventListener('click', function () { sfx('click'); UI.showScreen('infinity'); });
    const ms = $('menu-stones');
    if (ms) ms.addEventListener('click', function () { sfx('click'); UI.showScreen('infinity'); });
    const sk = $('iwe-skip');
    if (sk) sk.addEventListener('click', function () { sfx('click'); finishToBattle(); });
    const em = $('iwe-end-menu');
    if (em) em.addEventListener('click', function () { sfx('confirm'); hideEnding(); UI.showScreen('menu'); UI.refresh(); });
    const ei = $('iwe-end-infinity');
    if (ei) ei.addEventListener('click', function () { sfx('confirm'); hideEnding(); UI.showScreen('infinity'); });
    InfinityUI.refreshStones();
  };

  global.InfinityUI = InfinityUI;
})(window);
