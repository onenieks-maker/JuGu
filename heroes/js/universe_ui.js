/* =====================================================================
 * HEROES: RISE OF LEGENDS — UNIVERSE UI (v3.2)
 * PART 1~3 작전 선택(챕터·스테이지) + PART 4 DOOMSDAY 패널 ·
 * 집결 컷신(ALL HEROES ASSEMBLE) · DOOMSDAY 엔딩 오버레이
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  const U = D && D.UNIVERSE;
  const Save = global.GameSave;
  const A = global.GameAudio;
  const UI = global.UI;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function sfx(n) { if (A) A.sfx(n); }

  const UniverseUI = {};
  if (!U || !Save || !UI) { global.UniverseUI = UniverseUI; return; }

  UniverseUI.part = 0;        // 현재 선택된 PART (0 = 자동)
  UniverseUI.chapter = {};    // PART별 선택 챕터

  /* ---------------- 메뉴 버튼 갱신 ---------------- */
  UniverseUI.refreshMenu = function () {
    const btn = $('btn-doomsday'); const sub = $('menu-doomsday-sub');
    if (!btn) return;
    const unlocked = Save.isDoomsdayUnlocked();
    const ds = Save.universe && Save.universe.doomsday ? Save.universe.doomsday : null;
    const cleared = !!(ds && ds.cleared);
    btn.classList.toggle('locked', !unlocked);
    btn.classList.toggle('open', unlocked);
    if (sub) {
      const txt = unlocked ? (cleared ? '✔ 클리어 완료 · FINAL DOOM 다시 도전' : '개방됨 · FINAL DOOM 최후의 결전 ▶') : 'PART 1~3 완료 후 개방 · FINAL DOOM';
      if (sub.textContent !== txt) sub.textContent = txt;
    }
  };

  /* ---------------- PART / 챕터 상태 ---------------- */
  function partChapters(partNum) {
    const r = partNum === 1 ? [1, 30] : partNum === 2 ? [31, 35] : partNum === 3 ? [36, 40] : [];
    const out = [];
    for (let c = r[0]; c <= r[1]; c++) { const ch = D.CHAPTERS_DB[c - 1]; if (ch) out.push(ch); }
    return out;
  }
  function partCleared(partNum) {
    if (partNum === 1) return Save.isPartUnlocked(2);
    if (partNum === 2) return Save.isPartUnlocked(3);
    if (partNum === 3) return Save.isPartUnlocked(4);
    return !!(Save.universe && Save.universe.doomsday && Save.universe.doomsday.cleared);
  }
  function firstPlayableChapter(partNum) {
    const list = partChapters(partNum);
    for (let i = 0; i < list.length; i++) {
      const ch = list[i];
      if (Save.chapterClearedCount(ch.id) < 10 && Save.isChapterUnlocked(ch.id)) return ch.id;
    }
    return list.length ? list[0].id : null;
  }
  function defaultPart() {
    for (let p = 1; p <= 4; p++) if (!partCleared(p)) return p;
    return 4;
  }
  function activePart() {
    if (!UniverseUI.part) UniverseUI.part = defaultPart();
    return UniverseUI.part;
  }
  function selectedChapter(partNum) {
    const list = partChapters(partNum);
    if (!list.length) return null;
    let cid = UniverseUI.chapter[partNum];
    if (!cid || !D.CHAPTERS_DB[cid - 1]) { cid = firstPlayableChapter(partNum); UniverseUI.chapter[partNum] = cid; }
    return D.CHAPTERS_DB[cid - 1];
  }

  /* ---------------- 작전 선택 화면 ---------------- */
  function partTab(part) {
    const unlocked = part.num === 4 ? Save.isDoomsdayUnlocked() : Save.isPartUnlocked(part.num);
    const cleared = partCleared(part.num);
    const pr = part.num < 4 ? Save.partProgress(part.num) : null;
    const stateTxt = part.num === 4
      ? (unlocked ? (cleared ? '✔ 클리어 완료' : '개방됨 — 도전 가능') : '🔒 PART 1~3 완료 필요')
      : (unlocked ? (cleared ? '✔ 완료 ' + pr.done + '/' + pr.total : (part.num === 1 ? '진행 ' + pr.done + '/' + pr.total : '개방됨 ' + pr.done + '/' + pr.total)) : '🔒 ' + (part.num === 2 ? 'CHAPTER 30 클리어 시 개방' : 'CHAPTER 35 클리어 시 개방'));
    const active = part.num === activePart();
    return '<button class="part-tab ' + (active ? 'active ' : '') + (unlocked ? '' : 'locked ') + (cleared ? 'cleared' : '') + '" data-part="' + part.num + '" type="button">' +
      '<span class="pt-num">' + part.title + '</span>' +
      '<span class="pt-name">' + esc(part.subtitle) + '</span>' +
      '<span class="pt-tag">' + esc(part.tag) + (unlocked ? '' : ' 🔒') + '</span>' +
      '<span class="pt-state">' + esc(stateTxt) + '</span></button>';
  }

  function partHeroPanel(part) {
    let chips = '';
    const pr = part.num < 4 ? Save.partProgress(part.num) : null;
    if (part.num < 4) {
      chips += '<span class="ph-chip' + (partCleared(part.num) ? ' done' : '') + '">📖 CHAPTER ' + part.chapters[0] + '~' + part.chapters[1] + ' · 클리어 ' + pr.done + '/' + pr.total + '</span>';
    }
    if (part.num === 1) {
      // 인피니티 스톤 순차 해금 현황
      Object.keys(U.STONE_CHAPTERS).forEach(function (ch) {
        const sid = U.STONE_CHAPTERS[ch]; const S = D.INFINITY.STONES[sid];
        const own = Save.hasStone(sid);
        chips += '<span class="ph-chip ' + (own ? 'done' : 'lock') + '" style="border-color:' + (own ? 'rgba(125,255,176,.55)' : 'rgba(192,132,252,.4)') + ';color:' + (own ? '#b8ffda' : '#e9d5ff') + '">' + (own ? '✔' : '✦') + ' CH.' + ch + ' ' + S.kor + (own ? ' 획득' : ' — 보스 격파 보상') + '</span>';
      });
    } else if (part.num === 2 || part.num === 3) {
      const grp = part.num === 2 ? U.HERO_GROUPS.f4 : U.HERO_GROUPS.xm;
      const unlocked = Save.isPartUnlocked(part.num);
      grp.forEach(function (id) {
        const h = D.HEROES_DB[id];
        chips += '<span class="ph-chip hero">' + (unlocked ? '🦸 ' : '🔒 ') + esc(h.name) + (unlocked ? ' 합류' : ' — 합류 예정') + '</span>';
      });
    }
    return '<div class="panel part-hero p' + part.num + '">' +
      '<div class="panel-title"><span class="ph-title">' + esc(part.title) + ' · ' + esc(part.subtitle) + '<small>' + esc(part.name) + '</small></span><small>' + esc(part.tag) + '</small></div>' +
      '<p class="ph-desc">' + esc(part.desc) + '</p>' +
      '<div class="ph-progress">' + chips + '</div></div>';
  }

  function chapterCard(ch) {
    const st = Save.state;
    const unlocked = Save.isChapterUnlocked(ch.id);
    const clearedN = Save.chapterClearedCount(ch.id);
    const sel = UniverseUI.chapter[activePart()] === ch.id;
    const boss = D.BOSSES_DB[ch.bossId] || { name: 'BOSS' };
    const stateTxt = unlocked ? ('클리어 ' + clearedN + '/10') : ('🔒 CH.' + (ch.id - 1) + ' 보스 클리어 시 개방');
    return '<button class="chapter-card ' + (unlocked ? 'active' : 'locked') + '" data-ch="' + ch.id + '" type="button"' + (sel ? ' style="border-color:var(--cyan);box-shadow:0 0 0 2px rgba(69,227,255,.45);"' : '') + '>' +
      (unlocked ? '' : '<span class="ch-lock">🔒</span>') +
      '<div class="ch-num">CHAPTER ' + ch.id + '</div>' +
      '<div class="ch-name">' + esc(ch.name) + '</div>' +
      '<div class="ch-boss">BOSS · ' + esc(boss.name) + '</div>' +
      '<div class="ch-bar">' + ch.stages.map(function (s) { return '<i class="' + (st.progress.cleared[s.id] ? 'done' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="ch-state">' + esc(stateTxt) + '</div></button>';
  }

  function stagePanel(ch, part) {
    const st = Save.state;
    const chUnlocked = Save.isChapterUnlocked(ch.id);
    const clearedCount = Save.chapterClearedCount(ch.id);
    const boss = D.BOSSES_DB[ch.bossId] || { name: 'BOSS', kor: '', name2: '' };
    const list = partChapters(part.num);
    const idx = list.findIndex(function (c) { return c.id === ch.id; });
    const prevCh = idx > 0 ? list[idx - 1] : null;
    const nextCh = idx < list.length - 1 ? list[idx + 1] : null;
    let html = '<div class="panel chapter-panel" id="chapter-panel-' + ch.id + '" data-chapter-panel="' + ch.id + '">' +
      '<div class="panel-title"><span>CH.' + ch.id + ' ' + esc(ch.name) + ' — 스테이지</span><small>' + (chUnlocked ? '클리어 ' + clearedCount + ' / 10' : Save.partLockReason(part.num).replace('🔒 ', '')) + '</small></div>' +
      '<div class="roadmap-nav" style="display:flex;gap:8px;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      (prevCh ? '<button class="btn ghost sm" data-goto-ch="' + prevCh.id + '" type="button">◀ CH.' + prevCh.id + ' ' + esc(prevCh.name) + '</button>' : '<span></span>') +
      '<span style="font-family:\'Barlow Condensed\',sans-serif;font-size:12px;color:#9fb3d6;letter-spacing:.08em">CHAPTER ' + ch.id + ' / ' + part.chapters[1] + '</span>' +
      (nextCh ? '<button class="btn ghost sm" data-goto-ch="' + nextCh.id + '" type="button">CH.' + nextCh.id + ' ' + esc(nextCh.name) + ' ▶</button>' : '<span></span>') +
      '</div>' +
      '<div class="small" style="margin-bottom:8px;color:#b9cbe6">' + esc(ch.desc) + '</div>';
    if (!chUnlocked) {
      html += '<div class="chapter-lock-note"><b>' + esc(Save.partLockReason(U.CHAPTER_PART[ch.id] || part.num)) + '</b><span>진행: CH.' + (ch.id - 1) + ' 클리어 ' + Save.chapterClearedCount(ch.id - 1) + ' / 10 — 보스 ' + (ch.id - 1) + '-10까지 깨면 개방</span></div>';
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
      else meta = stage.num > 1 ? ('🔒 ' + stage.chapter + '-' + (stage.num - 1) + ' 클리어 시 개방') : '🔒 잠김';
      html += '<button class="' + cls.join(' ') + '" data-stage="' + stage.id + '"' + (unlocked ? '' : ' aria-disabled="true"') + '>' +
        '<span class="st-num">' + stage.id + '</span>' +
        '<span class="st-name">' + esc(stage.name) + '</span>' +
        '<span class="st-meta">' + esc(meta) + '</span>' +
        (rec ? '<span class="st-stars">★ 클리어</span>' : '') +
        '</button>';
    });
    html += '</div></div>';
    return html;
  }

  function doomsdayPanel() {
    const unlocked = Save.isDoomsdayUnlocked();
    const ds = Save.universe && Save.universe.doomsday ? Save.universe.doomsday : { cleared: false };
    const boss = D.BOSSES_DB[U.FINAL_DOOM_ID];
    const roster = Save.universeRoster();
    const grpCls = function (g) { return g === 'f4' ? 'f4' : g === 'xm' ? 'xm' : ''; };
    const rosterHtml = roster.map(function (m) {
      return '<span class="rs-chip ' + grpCls(m.group) + '">' + esc(m.name) + ' · Lv.' + m.level + '</span>';
    }).join('');
    const phasesHtml = (boss.phases || []).map(function (p) {
      return '<div class="ds-phase-item"><b style="color:' + (p.color || '#7dffb0') + '">' + esc(p.name) + '</b><span>' + esc(p.desc) + '</span></div>';
    }).join('');
    let html = '<div class="panel ds-panel ' + (unlocked ? '' : 'locked') + '">' +
      '<div class="panel-title"><span class="ds-title">PART 4 · DOOMSDAY — FINAL EVENT<small>FINAL DOOM</small></span><small>' + (unlocked ? (ds.cleared ? '✔ 클리어 완료' : '개방됨') : '🔒 잠김') + '</small></div>' +
      '<p class="ds-desc">' + esc(U.DOOMSDAY.story) + '</p>' +
      '<div class="ds-cycle-note">' +
      '<span class="ph-chip">👑 최종 보스 FINAL DOOM — 압도적 크기 · 3페이즈 외형/패턴 변화</span>' +
      '<span class="ph-chip hero">🤝 영웅 필살기 + 합동 공격(15초 충전) + 인피니티 스톤 능력</span>' +
      '<span class="ph-chip done">🎯 주요 공격 사이클 7~8회로 클리어 (1~2방 처치 불가)</span>' +
      '</div>' +
      '<div class="ds-phase-list">' + phasesHtml + '</div>' +
      '<div class="small" style="font-weight:800;color:#cfe0ff;margin-top:6px">전체 참전 영웅 (' + roster.length + '명) — 어벤져스 · 판타스틱 4 · X-MEN</div>' +
      '<div class="ds-roster">' + rosterHtml + '</div>';
    if (!unlocked) {
      html += '<div class="ds-final-lock">' + esc(Save.doomsdayLockReason()) + '</div>' +
        '<div class="small" style="margin-top:6px;color:#9fb3d6">PART 1(30챕터) → PART 2(판타스틱 4, 5챕터) → PART 3(X-MEN, 5챕터)를 모두 클리어하면 PART 4 DOOMSDAY가 개방됩니다.</div>';
    } else {
      if (ds.cleared) {
        html += '<div class="ds-clear-badge">🏆 DOOMSDAY 클리어' + (ds.bestCycles != null ? ' · 최소 ' + ds.bestCycles + ' 사이클' : '') + (ds.bestTime != null ? ' · 최단 ' + ds.bestTime + '초' : '') + ' · 도전 ' + (ds.count || 1) + '회</div>';
      }
      html += '<div class="btn-row" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button class="btn gold" id="btn-start-doomsday" type="button">' + (ds.cleared ? '👑 DOOMSDAY 다시 도전 ▶' : '👑 DOOMSDAY — 최후의 결전 시작 ▶') + '</button>' +
        '<button class="btn ghost" id="btn-ds-brief" type="button">공략 정보</button></div>';
    }
    html += '</div>';
    return html;
  }

  UniverseUI.renderStages = function () {
    const body = $('stages-body'); if (!body) return;
    const part = U.PART_BY_NUM[activePart()];
    let html = '<div class="part-tabs">' + U.PARTS.map(partTab).join('') + '</div>';
    html += partHeroPanel(part);
    if (part.num < 4) {
      const list = partChapters(part.num);
      const ch = selectedChapter(part.num);
      html += '<div class="panel"><div class="panel-title"><span>' + esc(part.title) + ' · ' + esc(part.subtitle) + ' — 챕터</span><small>챕터를 누르면 스테이지가 표시됩니다 · 순차 개방</small></div><div class="roadmap-scroll">' +
        list.map(chapterCard).join('') + '</div></div>';
      if (ch) html += stagePanel(ch, part);
    } else {
      html += doomsdayPanel();
    }
    body.innerHTML = html;

    body.querySelectorAll('[data-part]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        UniverseUI.part = parseInt(b.dataset.part, 10);
        UniverseUI.renderStages();
        if (body.scrollIntoView) { try { body.scrollIntoView({ block: 'start' }); } catch (e) {} }
      });
    });
    body.querySelectorAll('[data-ch]').forEach(function (b) {
      b.addEventListener('click', function () {
        const chId = parseInt(b.dataset.ch, 10);
        const ch = D.CHAPTERS_DB[chId - 1]; if (!ch) return;
        if (!Save.isChapterUnlocked(ch.id)) {
          sfx('error');
          const boss = D.BOSSES_DB[ch.bossId] || { name: 'BOSS', kor: '', desc: '' };
          let inner = '<h3>CHAPTER ' + ch.id + ' — ' + esc(ch.name) + '</h3><p>' + esc(ch.desc) + '</p>' +
            '<div class="modal-list"><div class="modal-list-item"><div class="mli-main"><div class="mli-name">🔒 잠김</div><div class="mli-sub">🔒 CHAPTER ' + (ch.id - 1) + ' 보스(' + (ch.id - 1) + '-10) 포함 스테이지 1~10 모두 클리어 시 개방 (현재 ' + Save.chapterClearedCount(ch.id - 1) + '/10)</div></div></div>' +
            '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">' + esc(boss.name) + ' — ' + esc(boss.kor || '') + '</div><div class="mli-sub">' + esc(boss.desc || '') + '</div></div></div></div>' +
            '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
          UI.openModal(inner);
          return;
        }
        sfx('click');
        UniverseUI.chapter[part.num] = ch.id;
        const y = body.scrollTop;
        UniverseUI.renderStages();
        const elp = document.getElementById('chapter-panel-' + ch.id);
        if (elp && elp.scrollIntoView) { try { elp.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }
      });
    });
    body.querySelectorAll('[data-goto-ch]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        const id = parseInt(b.dataset.gotoCh, 10);
        UniverseUI.chapter[part.num] = id;
        UniverseUI.renderStages();
        const elp = document.getElementById('chapter-panel-' + id);
        if (elp && elp.scrollIntoView) { try { elp.scrollIntoView({ block: 'start' }); } catch (e) {} }
      });
    });
    body.querySelectorAll('[data-stage]').forEach(function (b) {
      b.addEventListener('click', function () {
        const stage = D.STAGES_DB[b.dataset.stage]; if (!stage) return;
        if (!Save.isStageUnlocked(stage.id)) {
          sfx('error');
          UI.toast(Save.isChapterUnlocked(stage.chapter) ? ('이전 스테이지를 먼저 클리어하세요. (' + stage.chapter + '-' + (stage.num - 1) + ' 클리어 시 개방)') : ('CHAPTER ' + (stage.chapter - 1) + ' 보스(' + (stage.chapter - 1) + '-10) 클리어 시 개방됩니다.'), 'error');
          return;
        }
        sfx('click');
        openStageModal(stage);
      });
    });
    const sbtn = $('btn-start-doomsday');
    if (sbtn) sbtn.addEventListener('click', function () {
      sfx('confirm');
      UniverseUI.playAssembly(function () { if (global.GameBattle) global.GameBattle.start({ mode: 'doomsday', stageId: 'doomsday' }); });
    });
    const brief = $('btn-ds-brief');
    if (brief) brief.addEventListener('click', function () { sfx('click'); openDoomsdayBrief(); });
  };

  function openStageModal(stage) {
    const rec = Save.state.progress.cleared[stage.id];
    const set = [];
    stage.waves.forEach(function (w) { w.enemies.forEach(function (e) { if (set.indexOf(e.type) < 0) set.push(e.type); }); });
    const enemies = set.map(function (t) { return D.ENEMIES_DB[t] ? D.ENEMIES_DB[t].name : t; }).join(', ');
    const bossCfg = stage.boss ? D.BOSSES_DB[stage.boss.type] : null;
    const chCfg = D.CHAPTERS_DB[stage.chapter - 1];
    const part = U.CHAPTER_PART[stage.chapter] || 1;
    let inner = '<h3>STAGE ' + stage.id + ' — ' + esc(stage.name) + '</h3>' +
      '<p>' + esc(stage.desc) + '</p>' +
      '<div class="modal-list">' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">PART ' + part + ' · CHAPTER ' + chCfg.id + ' · ' + esc(chCfg.name) + '</div><div class="mli-sub">' + esc(enemies) + (stage.num === 10 && bossCfg ? ' · FINAL BOSS ' + esc(bossCfg.name) + ' (' + esc(bossCfg.kor || '') + ')' : ' · 정예 중간 보스') + '</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">클리어 보상</div><div class="mli-sub">🪙 ' + fmt(stage.rewards.gold) + ' (+첫 클리어 보너스) · ✨ 경험치 ' + stage.rewards.exp + ' · 🔮 진화석 ' + stage.rewards.evo + ' · ⬡ 스킬 코어 ' + stage.rewards.core + ' · 🧩 조각 ' + stage.rewards.shards + ' · 장비 1종' + (rec ? ' · 클리어 ' + rec.count + '회' : '') + '</div></div></div>' +
      (stage.num === 10 && U.STONE_CHAPTERS[stage.chapter] && !Save.hasStone(U.STONE_CHAPTERS[stage.chapter])
        ? '<div class="modal-list-item"><div class="mli-main"><div class="mli-name" style="color:#e9d5ff">💎 챕터 보스 보상 — ' + esc(D.INFINITY.STONES[U.STONE_CHAPTERS[stage.chapter]].name) + '</div><div class="mli-sub">첫 클리어 시 인피니티 스톤 획득 → 스톤 능력(' + esc(D.INFINITY.STONES[U.STONE_CHAPTERS[stage.chapter]].abilityName) + ') 해금</div></div></div>' : '') +
      (stage.num === 10 && bossCfg && bossCfg.phases
        ? '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">보스 패턴</div><div class="mli-sub">' + bossCfg.phases.map(function (p) { return esc(p.name) + ' — ' + esc(p.desc); }).join(' / ') + '</div></div></div>' : '') +
      '</div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="modal-start-stage">도전 시작 ▶</button></div>';
    UI.openModal(inner, function (box) {
      const btn = box.querySelector('#modal-start-stage');
      btn.addEventListener('click', function () {
        sfx('confirm'); UI.closeModal();
        global.GameBattle.start({ mode: 'stage', stageId: stage.id });
      });
    });
  }

  function openDoomsdayBrief() {
    const boss = D.BOSSES_DB[U.FINAL_DOOM_ID];
    const rows = boss.phases.map(function (p) {
      return '<div class="modal-list-item"><div class="mli-main"><div class="mli-name" style="color:' + (p.color || '#7dffb0') + '">' + esc(p.name) + '</div><div class="mli-sub">' + esc(p.desc) + '</div></div></div>';
    }).join('');
    const inner = '<h3>👑 FINAL DOOM — 공략 정보</h3>' +
      '<p>' + esc(boss.desc) + '</p>' +
      '<div class="modal-list"><div class="modal-list-item"><div class="mli-main"><div class="mli-name">페이즈별 공략</div><div class="mli-sub">FINAL DOOM의 외형·패턴은 페이즈마다 변한다. 왼쪽 합동 공격 버튼(15초 충전)을 아껴 페이즈 전환 직후 사용하라.</div></div></div>' + rows +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">🤝 합동 공격</div><div class="mli-sub">전체 참전 영웅(어벤져스 · 판타스틱 4 · X-MEN)이 일제히 공격한다. PHASE 1 둠 아머 파괴 · PHASE 2 코스믹 배리어 붕괴 · PHASE 3 8초 스태거(피해 +30%).</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">💎 인피니티 스톤 능력</div><div class="mli-sub">보석 능력(파워 노바 · 타임 스톱 · 마인드 컨트롤 등)도 DOOMSDAY에서 그대로 사용할 수 있다. 스톤 능력은 PHASE 2 배리어를 즉시 무너뜨린다.</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">🎯 밸런스</div><div class="mli-sub">일반 플레이 기준 약 7~8회의 주요 공격 사이클(합동 공격 주기)로 클리어 가능. 1~2방 필살기 처치·무의미한 체력 뻥튀기는 없다.</div></div></div>' +
      '</div><div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button></div>';
    UI.openModal(inner);
  }

  UniverseUI.openDoomsday = function () {
    UniverseUI.part = 4;
    if (UI.screen === 'stages') UniverseUI.renderStages(); else UI.showScreen('stages');
  };

  /* =================================================================
   * DOOMSDAY 집결 컷신 / 엔딩 오버레이
   * ================================================================= */
  const OV = { mode: null, raf: null, t: 0, last: 0, done: null, timers: [], parts: [], autoT: 0 };

  function ensureOverlay(id, cls) {
    let el = $(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id; el.className = 'ds-overlay ' + (cls || '');
      el.setAttribute('aria-live', 'polite');
      (document.getElementById('app') || document.body).appendChild(el);
    }
    return el;
  }
  function clearOvTimers() { OV.timers.forEach(function (t) { clearTimeout(t); }); OV.timers = []; }
  function stopOvRaf() { if (OV.raf) { cancelAnimationFrame(OV.raf); OV.raf = null; } }

  function startStarCanvas(cv, mode) {
    let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) {}
    if (!ctx) return;
    function size() { const dpr = Math.min(2, global.devicePixelRatio || 1); cv.width = Math.max(300, Math.round((cv.clientWidth || global.innerWidth) * dpr)); cv.height = Math.max(300, Math.round((cv.clientHeight || global.innerHeight) * dpr)); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size();
    OV.parts = [];
    for (let i = 0; i < 90; i++) OV.parts.push({ a: Math.random() * Math.PI * 2, r: Math.random() * 0.8 + 0.05, sp: 0.15 + Math.random() * 0.45, size: 1 + Math.random() * 2.6, hue: Math.random() < 0.5 ? '#7dffb0' : (Math.random() < 0.5 ? '#c084fc' : '#ff5c7a') });
    OV.last = 0;
    function loop(now) {
      const dt = Math.min(0.05, ((now - (OV.last || now)) / 1000) || 0.016); OV.last = now; OV.t += dt;
      OV.raf = requestAnimationFrame(loop);
      const W = cv.clientWidth || global.innerWidth, H = cv.clientHeight || global.innerHeight;
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;
      const speed = mode === 'ending' ? 1.2 : 2.6;
      for (let i = 0; i < OV.parts.length; i++) {
        const p = OV.parts[i];
        p.r += dt * p.sp * speed * 0.23;
        if (p.r > 1.0) { p.r = 0.02; p.a = Math.random() * Math.PI * 2; }
        const x1 = cx + Math.cos(p.a) * p.r * W * 0.78, y1 = cy + Math.sin(p.a) * p.r * H * 0.78;
        const x2 = cx + Math.cos(p.a) * (p.r + 0.03 * speed * 0.5) * W * 0.78, y2 = cy + Math.sin(p.a) * (p.r + 0.03 * speed * 0.5) * H * 0.78;
        ctx.strokeStyle = p.hue; ctx.globalAlpha = Math.min(0.8, 0.2 + p.r * 0.7);
        ctx.lineWidth = p.size * (0.5 + p.r * 0.8);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    OV.raf = requestAnimationFrame(loop);
  }

  function heroChipsHtml(roster) {
    return roster.map(function (m, i) {
      const cls = m.group === 'f4' ? 'f4' : m.group === 'xm' ? 'xm' : '';
      return '<span class="ds-ov-hero ' + cls + '" style="animation-delay:' + (i * 0.07).toFixed(2) + 's">' + esc(m.name) + '</span>';
    }).join('');
  }

  UniverseUI.playAssembly = function (onDone) {
    OV.mode = 'assembly'; OV.done = onDone || null; OV.t = 0; clearOvTimers();
    const roster = Save.universeRoster();
    const el = ensureOverlay('ds-assembly');
    el.innerHTML = '<canvas></canvas><div class="ds-ov-wrap">' +
      '<div class="ds-ov-tag">PART 4 · DOOMSDAY — FINAL EVENT</div>' +
      '<h2 class="ds-ov-title" id="ds-asm-title">ALL HEROES<br>ASSEMBLE</h2>' +
      '<div class="ds-ov-sub">어벤져스 · 판타스틱 4 · X-MEN 총집결</div>' +
      '<div class="ds-ov-roster">' + heroChipsHtml(roster) + '</div>' +
      '<div class="ds-ov-desc" id="ds-asm-desc">모든 차원이 하나로 무너진다…</div>' +
      '<div class="ds-ov-actions"><button class="btn gold" id="ds-asm-go" type="button">DOOMSDAY 시작 ▶</button><button class="btn ghost" id="ds-asm-skip" type="button">건너뛰기</button></div>' +
      '</div>';
    el.classList.add('show');
    startStarCanvas(el.querySelector('canvas'), 'assembly');
    const desc = el.querySelector('#ds-asm-desc');
    const lines = [
      '모든 차원이 하나로 무너진다…',
      '어벤져스, 판타스틱 4, X-MEN — 전 영웅이 하나로 모인다!',
      '최후의 둠 FINAL DOOM이 깨어난다…',
      '최후의 결전 — DOOMSDAY!'
    ];
    lines.forEach(function (ln, i) {
      if (i === 0) return;
      OV.timers.push(setTimeout(function () { if (desc) desc.textContent = ln; sfx('click'); }, 900 * i));
    });
    // 4.6초 후 자동 시작
    OV.autoT = 4.6;
    const finish = function () { if (OV.mode !== 'assembly') return; endAssembly(); };
    el.querySelector('#ds-asm-go').addEventListener('click', function () { sfx('confirm'); finish(); });
    el.querySelector('#ds-asm-skip').addEventListener('click', function () { sfx('back'); finish(); });
  };
  function endAssembly() {
    stopOvRaf(); clearOvTimers(); OV.mode = null;
    const el = $('ds-assembly'); if (el) { el.classList.remove('show'); el.innerHTML = ''; }
    const cb = OV.done; OV.done = null;
    if (cb) { try { cb(); } catch (e) {} }
  }
  UniverseUI.skipAssembly = function () { if (OV.mode === 'assembly') endAssembly(); return true; };
  UniverseUI.isAssemblyOpen = function () { return OV.mode === 'assembly'; };

  UniverseUI.playEnding = function (onDone) {
    OV.mode = 'ending'; OV.done = onDone || null; OV.t = 0; clearOvTimers();
    const B = global.GameBattle && global.GameBattle.state ? global.GameBattle.state : null;
    const dsInfo = (global.GameBattle && global.GameBattle.debug && global.GameBattle.debug.dsInfo) ? global.GameBattle.debug.dsInfo() : {};
    const cycles = dsInfo.cycles != null ? dsInfo.cycles : '-';
    const time = (B && B.startTimeReal) ? Math.max(1, Math.round((performance.now() - B.startTimeReal) / 1000)) : '-';
    const roster = Save.universeRoster();
    const el = ensureOverlay('ds-ending');
    el.innerHTML = '<canvas></canvas><div class="ds-ov-wrap">' +
      '<div class="ds-ov-tag">HEROES UNIVERSE — CAMPAIGN COMPLETE</div>' +
      '<h2 class="ds-ov-title" id="ds-end-title">DOOMSDAY</h2>' +
      '<div class="ds-ov-sub">FINAL DOOM 격파 — 모든 차원이 다시 빛을 되찾았다</div>' +
      '<div class="ds-ov-stat-row">' +
      '<div class="ds-ov-stat"><b>' + cycles + '</b><span>공격 사이클</span></div>' +
      '<div class="ds-ov-stat"><b>' + time + '초</b><span>결전 시간</span></div>' +
      '<div class="ds-ov-stat"><b>3</b><span>페이즈 격파</span></div>' +
      '<div class="ds-ov-stat"><b>' + roster.length + '</b><span>참전 영웅</span></div>' +
      '</div>' +
      '<div class="ds-ov-roster">' + heroChipsHtml(roster) + '</div>' +
      '<div class="ds-ov-desc" id="ds-end-desc">어벤져스 · 판타스틱 4 · X-MEN — 15인의 영웅이 하나의 유니버스를 지켜냈다.<br>최후의 둠은 쓰러졌고, 모든 차원에 평화가 찾아왔다.</div>' +
      '<div class="ds-end-credit">HEROES: RISE OF LEGENDS — UNIVERSE EXPANSION<br>AVENGERS 30 CHAPTERS · FANTASTIC FOUR · X-MEN · DOOMSDAY FINAL EVENT</div>' +
      '<div class="ds-ov-actions"><button class="btn primary" id="ds-end-close" type="button">결과 확인 ▶</button></div>' +
      '</div>';
    el.classList.add('show');
    startStarCanvas(el.querySelector('canvas'), 'ending');
    const finish = function () {
      if (OV.mode !== 'ending') return;
      stopOvRaf(); clearOvTimers(); OV.mode = null;
      el.classList.remove('show'); el.innerHTML = '';
      const cb = OV.done; OV.done = null;
      if (cb) { try { cb(); } catch (e) {} }
    };
    el.querySelector('#ds-end-close').addEventListener('click', function () { sfx('confirm'); finish(); });
    OV.endingFinish = finish;
    sfx('winFanfare');
  };
  UniverseUI.skipEnding = function () { if (OV.mode === 'ending' && OV.endingFinish) { OV.endingFinish(); return true; } return false; };
  UniverseUI.isEndingOpen = function () { return OV.mode === 'ending'; };

  // 집결 컷신 자동 진행 틱(1초 미만 간격 체크용) — rAF와 별도로 간단한 인터벌
  setInterval(function () {
    if (OV.mode === 'assembly') {
      OV.autoT -= 0.5;
      if (OV.autoT <= 0) endAssembly();
    }
  }, 500);

  global.UniverseUI = UniverseUI;
})(window);
