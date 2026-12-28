/* =====================================================================
 * HEROES: RISE OF LEGENDS — v2.0 UI
 * 3D 영웅 선택 미리보기(WebGL) · 전용 무기 · 특성 트리 · 일일 미션/업적 · 신규 영웅 해금 이벤트
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  const Save = global.GameSave;
  const A = global.GameAudio;
  const UI = global.UI;
  const V2 = D.V2;

  const UIv2 = {
    selectHero: 'hulkman',
    gl: null,
    missionTab: 'daily',
    glKey: null
  };

  function $(id) { return document.getElementById(id); }
  function sfx(n) { if (A) A.sfx(n); }
  function fmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function esc(s) { return String(s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' }[c]; }); }
  function rarColor(r) { return (D.RARITIES[r] || D.RARITIES.common).color; }
  function rarName(r) { return (D.RARITIES[r] || D.RARITIES.common).name; }
  function hexize(heroId) { const h = D.HEROES_DB[heroId] || {}; return h.color || '#1e3a8a'; }

  /* ===================== 화면 전환 훅 ===================== */
  UIv2.onScreen = function (name) {
    if (name !== 'select' && UIv2.gl) {
      // [FREEZE/메모리] 영웅 선택 화면을 떠나면 미리보기 Three 렌더러·WebGL 컨텍스트를 반환한다.
      //  (전투 3D·스톤 3D 와 컨텍스트/VRAM 을 동시 점유하던 문제 방지 · 다음 진입 시 재마운트)
      const oldCv = UIv2.gl.canvas;
      try { if (UIv2.gl.dispose) UIv2.gl.dispose(); else UIv2.gl.stop(); } catch (e) {}
      try {
        if (oldCv && oldCv.parentNode) {
          const nc = document.createElement('canvas');
          nc.id = oldCv.id; nc.setAttribute('aria-label', oldCv.getAttribute('aria-label') || '3D 영웅 미리보기');
          oldCv.parentNode.replaceChild(nc, oldCv);
        }
      } catch (e) {}
      UIv2.gl = null;
      try {
        const badge = document.querySelector('.gl-badge'); if (badge) badge.innerHTML = '◈ 3D WEBGL <span id="gl-mode-tag">HIGH</span>';
        const hint = document.querySelector('.gl-hint'); if (hint) hint.classList.remove('hidden');
      } catch (e) {}
    }
    if (name !== 'heroes' && UIv2.glHero) {
      UIv2.glHero.stop(); UIv2.glHero = null;
    }
  };

  /* ===================== 3D 영웅 선택 화면 ===================== */
  function heroSummaryRows(heroId) {
    const stats = Save.heroStats(heroId);
    if (!stats) return [];
    // 팀 평균과 비교
    const teamStats = Save.state.team.map(function (id) { return Save.heroStats(id); }).filter(Boolean);
    const avg = function (key) { return teamStats.length ? teamStats.reduce(function (s, x) { return s + (x[key] || 0); }, 0) / teamStats.length : 0; };
    const rows = [
      { label: '전투력', val: stats.power, other: avg('power'), fmt: fmt },
      { label: '체력', val: stats.hp, other: avg('hp'), fmt: fmt },
      { label: '공격력', val: stats.atk, other: avg('atk'), fmt: fmt },
      { label: '방어력', val: stats.def, other: avg('def'), fmt: fmt },
      { label: '공속', val: stats.atkSpd, other: avg('atkSpd'), fmt: function (v) { return v.toFixed(2) + '/s'; } },
      { label: '치명타', val: stats.crit * 100, other: avg('crit') * 100, fmt: function (v) { return Math.round(v) + '%'; } },
      { label: '사거리', val: stats.range, other: avg('range'), fmt: function (v) { return Math.round(v); } }
    ];
    return rows.map(function (r) {
      const max = Math.max(r.val, r.other, 1);
      return { label: r.label, valText: r.fmt(r.val), selPct: Math.max(4, r.val / max * 100), otherPct: Math.max(2, r.other / max * 100) };
    });
  }

  function selInfoHTML(heroId) {
    const cfg = D.HEROES_DB[heroId];
    const stats = Save.heroStats(heroId);
    const hs = Save.state.heroes[heroId];
    const wpn = Save.weaponStats(heroId);
    const wcfg = V2.WEAPONS_DB[heroId] || [];
    const rar = D.RARITIES[cfg.rarity] || D.RARITIES.legendary;
    let h = '';
    h += '<div class="panel mt10"><div class="panel-title"><span>전용 무기 미리보기</span><small>희귀 · 영웅 · 전설 · 신화 4등급</small></div>';
    h += '<div class="wpn-preview"><span class="wp-ico" style="color:' + wpn.color + '">⚔</span><div style="flex:1;min-width:0">' +
      '<div class="wp-name" style="color:' + wpn.color + '">' + esc(wpn.name) + (wpn.enh ? ' +' + wpn.enh : '') + '</div>' +
      '<div class="wp-sub">' + rarName(wpn.rarity) + ' · 피해 ×' + wpn.dmgMul.toFixed(2) + ' · 공속 ×' + wpn.atkSpdMul.toFixed(2) + ' · 사거리 ×' + wpn.rangeMul.toFixed(2) + '</div>' +
      '<div class="wp-sub">' + esc(wpn.desc || '') + '</div></div>' +
      '<button class="btn xs cyan" id="sel-wpn-btn">무기 관리</button></div>';
    h += '<div class="weapon-tier-row">' + wcfg.map(function (w, i) {
      const own = wpn.owned && wpn.owned[i];
      return '<div class="weapon-tier ' + (i === wpn.tier ? 'on' : own ? 'owned' : 'locked') + '"><b style="color:' + rarColor(w.rarity) + '">' + rarName(w.rarity) + '</b><small>' + esc(w.name) + '</small></div>';
    }).join('') + '</div></div>';

    const ultVarsSel = (function () { try { return (global.GameBattle && global.GameBattle.debug && global.GameBattle.debug.ultVariantList) ? global.GameBattle.debug.ultVariantList(heroId) : []; } catch (e) { return []; } })();
    h += '<div class="panel mt10"><div class="panel-title"><span>스킬 구성</span><small>기본 + 액티브 3종 + 궁극기' + (ultVarsSel.length > 1 ? ' 필살기 ' + ultVarsSel.length + '종 랜덤' : '') + ' · 패시브 ' + (cfg.passives ? cfg.passives.length : 0) + '종</small></div><div class="sel-skill-list">';
    [0, 1, 2, 4, 3].forEach(function (i) {
      const sk = cfg.skills[i];
      if (!sk) return;
      h += '<div class="sel-skill"><span class="sk-key ' + (i === 3 ? 'ult' : '') + '">' + sk.key + '</span><div style="min-width:0"><b>' + esc(sk.name) + ' <span class="tag">' + esc(sk.type) + '</span></b><small>' + esc(sk.desc) + '</small></div></div>';
    });
    if (ultVarsSel.length > 1) {
      h += '<div class="ult-variant-box compact"><div class="uv-title">필살기 <b>' + ultVarsSel.length + '종</b> <small>— 버튼을 누를 때마다 랜덤 발동</small></div>' +
        ultVarsSel.map(function (v, vi) { return '<div class="uv-row' + (v.v === 'classic' ? ' base' : '') + '"><span class="uv-idx">' + (vi + 1) + '</span><b>' + esc(v.name) + '</b><span class="uv-sub">' + esc(v.sub || '') + '</span></div>'; }).join('') + '</div>';
    }
    h += '</div>';
    if (cfg.passives) {
      h += '<div class="divider"></div><div class="sel-passive-row">' + cfg.passives.map(function (p) {
        return '<div class="small"><b style="color:#ffe9a8">패시브 · ' + esc(p.name) + '</b> — ' + esc(p.desc) + '</div>';
      }).join('') + '</div>';
    }
    if (cfg.gaugeType && cfg.gaugeType !== 'ult') {
      const gt = { rage: '분노 게이지 (피격·타격 축적 → 분노 폭발)', arrow: '화살 탄종 (일반/폭발/전기/다중 · 탭 또는 T로 전환)', shield: '에너지 보호막 · 위상 전환', mana: '마력 (스킬 피해 증폭)' }[cfg.gaugeType] || '';
      h += '<div class="small mt6">고유 HUD: <b style="color:#9fe8ff">' + gt + '</b></div>';
    }
    h += '<div class="small mt6">교체 지원 공격: <b>' + esc(cfg.support.name) + '</b> — ' + esc(cfg.support.desc) + '</div></div>';
    return h;
  }

  function selStatsHTML(heroId) {
    const cfg = D.HEROES_DB[heroId];
    const hs = Save.state.heroes[heroId];
    const stats = Save.heroStats(heroId);
    const rar = D.RARITIES[cfg.rarity] || D.RARITIES.legendary;
    const rows = heroSummaryRows(heroId);
    let h = '';
    h += '<div class="panel"><div class="panel-title"><span>능력치 비교</span><small>내 팀 평균(회색) 대비 · Lv.' + hs.level + ' · ' + rarName(cfg.rarity) + '</small></div>';
    h += '<div class="small" style="color:' + rar.color + ';font-weight:800">' + esc(cfg.name) + ' · ' + esc(cfg.title || cfg.role) + ' · ' + esc(cfg.element) + '</div>';
    rows.forEach(function (r) {
      h += '<div class="compare-row"><span class="cr-label">' + r.label + '</span><div class="compare-bar"><i class="other" style="width:' + r.otherPct + '%"></i><i style="width:' + r.selPct + '%;background:linear-gradient(90deg,' + (cfg.glow || '#22d3ee') + ', #a78bfa)"></i></div><span class="cr-val">' + r.valText + '</span></div>';
    });
    h += '<div class="small mt6">' + esc(cfg.desc) + '</div></div>';
    h += '<div class="panel mt10"><div class="panel-title"><span>팀 편성</span><small>출전 슬롯 3인</small></div><div class="sel-actions">' +
      '<button class="btn primary" id="sel-team-equip">출전 팀 1번 슬롯에 편성</button>' +
      '<button class="btn ghost" id="sel-go-heroes">영웅 관리로 →</button>' +
      '<button class="btn ghost" id="sel-go-stages">이 영웅으로 전투 ▶</button></div>' +
      '<div class="small mt6">현재 팀: ' + Save.state.team.map(function (id) { return esc(D.HEROES_DB[id].name); }).join(' · ') + '</div></div>';
    return h;
  }

  function buildSelectSkeleton() {
    const body = $('select-body');
    let strip = '';
    D.PLAYABLE_HERO_IDS.forEach(function (id) {
      const h = D.HEROES_DB[id];
      const hs0 = Save.state.heroes[id];
      if (!h || !hs0 || !hs0.owned) return; // [v3.2] 미합류 신규 영웅은 선택 목록에서 제외
      const wpn = Save.weaponStats(id);
      strip += '<button class="sel-hero-btn" data-sel-hero="' + id + '">' +
        (h.art
          ? '<span class="sh-ico sh-art"><img src="' + h.art + '" alt=""></span>'
          : '<span class="sh-ico" style="background:linear-gradient(160deg,' + (h.color || '#1e3a8a') + ',' + (h.color2 || '#0b1220') + ')">' + esc(String(h.name).slice(0, 1)) + '</span>') +
        '<b>' + esc(h.name) + '</b><small>' + rarName(wpn.rarity) + ' · ' + esc(h.role) + '</small></button>';
    });
    body.innerHTML =
      '<div class="select-layout">' +
        '<div>' +
          '<div class="gl-panel">' +
            '<div class="gl-stage"><canvas id="hero3d-canvas" aria-label="3D 영웅 미리보기"></canvas>' +
              '<div class="gl-badge">◈ 3D WEBGL <span id="gl-mode-tag">HIGH</span></div>' +
              '<div class="gl-hint">드래그로 회전</div>' +
              '<div class="gl-nameplate"><b id="gl-name">-</b><span id="gl-sub">-</span></div>' +
            '</div>' +
            '<div class="sel-hero-strip" id="sel-strip">' + strip + '</div>' +
          '</div>' +
          '<div id="sel-info-col"></div>' +
        '</div>' +
        '<div id="sel-stats-col"></div>' +
      '</div>';

    body.querySelectorAll('[data-sel-hero]').forEach(function (b) {
      b.addEventListener('click', function () {
        UIv2.selectHero = b.dataset.selHero;
        sfx('select');
        updateSelectDynamic();
        refreshGL();
      });
    });
  }

  function refreshGL() {
    const heroId = UIv2.selectHero;
    const wpn = Save.weaponStats(heroId);
    if (UIv2.gl && UIv2.gl.setHero) {
      UIv2.gl.setHero(heroId, wpn.tier);
      if (UIv2.gl.resetView) UIv2.gl.resetView();
    }
    syncPreviewChrome();
  }

  function updateSelectDynamic() {
    const id = UIv2.selectHero;
    const cfg = D.HEROES_DB[id];
    if (!cfg) return;
    const stats = Save.heroStats(id);
    if (!stats) return;
    const wpn = Save.weaponStats(id);
    const rar = D.RARITIES[cfg.rarity] || D.RARITIES.legendary;
    const nm = $('gl-name'), sub = $('gl-sub');
    if (nm) { nm.textContent = cfg.name; nm.style.color = rar.color; }
    if (sub) sub.textContent = (cfg.title || '') + ' · ' + cfg.role + ' · ' + cfg.element + ' · ' + rarName(cfg.rarity) + ' · Lv.' + Save.state.heroes[id].level;
    document.querySelectorAll('[data-sel-hero]').forEach(function (b) { b.classList.toggle('active', b.dataset.selHero === id); });
    const info = $('sel-info-col'); if (info) info.innerHTML = selInfoHTML(id);
    const stc = $('sel-stats-col'); if (stc) stc.innerHTML = selStatsHTML(id);
    bindSelectInfo();
    syncPreviewChrome();
    const qTag = $('gl-mode-tag');
    if (qTag) { const q = Save.state.settings.quality; qTag.textContent = q === 'low' ? 'LOW' : q === 'medium' ? 'MED' : 'HIGH'; }
  }

  // [v3.2] 3D 미리보기 폴백 UI 정리 — WebGL 미지원 기기에서는 '드래그로 회전' 라벨을 숨기고 2D 미리보기 배지 표시
  function syncPreviewChrome() {
    const fallback = !!(UIv2.gl && UIv2.gl.webgl === false);
    const hint = document.querySelector('.gl-hint');
    if (hint) hint.classList.toggle('hidden', fallback);
    const badge = document.querySelector('.gl-badge');
    if (badge) {
      badge.classList.toggle('fallback', fallback);
      if (fallback) badge.textContent = '◈ 2D PREVIEW · WEBGL 미지원';
      else if (badge.textContent.indexOf('2D PREVIEW') >= 0) badge.innerHTML = '◈ 3D WEBGL <span id="gl-mode-tag">HIGH</span>';
    }
  }

  function bindSelectInfo() {
    const wpnBtn = $('sel-wpn-btn');
    if (wpnBtn) wpnBtn.addEventListener('click', function () {
      const id = UIv2.selectHero;
      UI.currentHero = id;
      UI.showScreen('heroes');
      setTimeout(function () {
        const el = $('v2-weapon-panel');
        if (el && el.scrollIntoView) { try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }
      }, 60);
    });
    const eq = $('sel-team-equip');
    if (eq) eq.addEventListener('click', function () {
      const id = UIv2.selectHero;
      const st = Save.state;
      const cur = st.team[0];
      const oldIdx = st.team.indexOf(id);
      if (id !== cur) {
        if (oldIdx >= 0) st.team[oldIdx] = cur;
        st.team[0] = id;
        const uniq = [];
        st.team.forEach(function (x) { if (uniq.indexOf(x) < 0) uniq.push(x); });
        D.PLAYABLE_HERO_IDS.forEach(function (hid) { if (uniq.length < 3 && uniq.indexOf(hid) < 0) uniq.push(hid); });
        st.team = uniq.slice(0, 3);
        Save.commit();
        sfx('equip');
        UI.toast(D.HEROES_DB[id].name + '을(를) 출전 팀 1번 슬롯에 편성했습니다.', 'ok');
        updateSelectDynamic();
      } else {
        UI.toast('이미 1번 슬롯 영웅입니다.', 'ok');
      }
    });
    const gh = $('sel-go-heroes');
    if (gh) gh.addEventListener('click', function () { UI.currentHero = UIv2.selectHero; sfx('click'); UI.showScreen('heroes'); });
    const gs = $('sel-go-stages');
    if (gs) gs.addEventListener('click', function () {
      const id = UIv2.selectHero; const st = Save.state;
      if (st.team.indexOf(id) < 0) {
        const cur = st.team[0]; const oldIdx = st.team.indexOf(id);
        if (oldIdx >= 0) st.team[oldIdx] = cur;
        st.team[0] = id; const uniq = []; st.team.forEach(function (x) { if (uniq.indexOf(x) < 0) uniq.push(x); });
        D.PLAYABLE_HERO_IDS.forEach(function (hid) { if (uniq.length < 3 && uniq.indexOf(hid) < 0) uniq.push(hid); });
        st.team = uniq.slice(0, 3); Save.save();
      }
      sfx('confirm'); UI.showScreen('stages');
    });
  }

  UIv2.renderSelect = function () {
    const ownedHero = function (id) { const hs = Save.state.heroes[id]; return !!(hs && hs.owned); };
    if (D.PLAYABLE_HERO_IDS.indexOf(UIv2.selectHero) < 0 || !ownedHero(UIv2.selectHero)) {
      UIv2.selectHero = D.PLAYABLE_HERO_IDS.filter(ownedHero)[0] || D.PLAYABLE_HERO_IDS[0];
    }
    let body = $('select-body');
    if (!body) return;
    if (!$('hero3d-canvas')) buildSelectSkeleton();
    // canvas가 새로 만들어졌으면 3D 마운트
    const cv = $('hero3d-canvas');
    if (cv && (!UIv2.gl || UIv2.gl.canvas !== cv)) {
      if (global.HeroGL) {
        const wpn = Save.weaponStats(UIv2.selectHero);
        UIv2.gl = global.HeroGL.mount(cv, { heroId: UIv2.selectHero, tier: wpn.tier, quality: Save.state.settings.quality });
      }
    }
    updateSelectDynamic();
    if (UIv2.gl) {
      UIv2.gl.setQuality(Save.state.settings.quality);
      UIv2.gl.setHero(UIv2.selectHero, Save.weaponStats(UIv2.selectHero).tier);
      UIv2.gl.resize();
      UIv2.gl.start();
    }
  };

  /* ===================== 영웅 관리: 무기 · 특성 패널 ===================== */
  UIv2.weaponPanelHTML = function (heroId) {
    const cfg = D.HEROES_DB[heroId];
    const wpn = Save.weaponStats(heroId);
    const wcfg = V2.WEAPONS_DB[heroId] || [];
    const st = Save.state;
    const enhCost = Save.weaponEnhanceCost(heroId);
    let h = '<div class="panel mt10"><div class="panel-title"><span>전용 무기</span><small>무기 등급 · 강화 +' + V2.WEAPON_ENH_MAX + ' · 영웅 전용</small></div>';
    h += '<div class="weapon-card"><span class="wc-ico" style="color:' + wpn.color + '">⚔</span><div class="wc-main">' +
      '<div class="wc-name" style="color:' + wpn.color + '">' + esc(wpn.name) + (wpn.enh ? ' +' + wpn.enh : '') + ' <span class="tag">' + rarName(wpn.rarity) + '</span></div>' +
      '<div class="wc-sub">피해 ×' + wpn.dmgMul.toFixed(2) + ' · 공격속도 ×' + wpn.atkSpdMul.toFixed(2) + ' · 사거리 ×' + wpn.rangeMul.toFixed(2) + '</div>' +
      '<div class="wc-sub">' + esc(wpn.desc) + '</div></div></div>';
    h += '<div class="weapon-tier-row">' + wcfg.map(function (w, i) {
      const own = wpn.owned[i];
      return '<div class="weapon-tier ' + (i === wpn.tier ? 'on' : own ? 'owned' : 'locked') + '" data-wtier="' + i + '">' +
        '<b style="color:' + rarColor(w.rarity) + '">' + rarName(w.rarity) + '</b><small>' + esc(w.name) + '</small>' +
        '<small style="color:#9fe8ff">×' + w.dmgMul.toFixed(2) + '</small></div>';
    }).join('') + '</div>';
    h += '<div class="weapon-acts">';
    h += '<button class="btn gold sm" id="wpn-enhance" ' + (wpn.enh >= V2.WEAPON_ENH_MAX || st.currencies.gold < enhCost ? 'disabled' : '') + '>' + (wpn.enh >= V2.WEAPON_ENH_MAX ? '강화 MAX' : '무기 강화 +1 🪙 ' + fmt(enhCost)) + '</button>';
    wcfg.forEach(function (w, i) {
      if (i === 0) return;
      if (wpn.owned[i]) {
        if (i !== wpn.tier) h += '<button class="btn cyan sm" data-w-eq="' + i + '">' + esc(w.name) + ' 장착</button>';
      } else if (wpn.owned[i - 1]) {
        const cc = V2.WEAPON_CRAFT_COST[i];
        h += '<button class="btn purple sm" data-w-craft="' + i + '" ' + (st.currencies.gold < cc.gold || st.currencies.skillCore < cc.core ? 'disabled' : '') + '>' + rarName(w.rarity) + ' 제작 🪙' + fmt(cc.gold) + ' · ⬡' + cc.core + '</button>';
      }
    });
    h += '</div></div>';
    return h;
  };

  UIv2.talentPanelHTML = function (heroId) {
    const nodes = Save.talentNodes(heroId);
    const tp = Save.talentPoints(heroId);
    const branches = ['공격', '생존', '스킬'];
    let h = '<div class="panel mt10"><div class="panel-title"><span>특성 트리</span><small>영웅 레벨 5마다 +1 포인트</small><span class="tp-chip" id="tp-chip" style="margin-left:auto">특성 포인트 ' + tp.avail + ' / ' + tp.total + '</span></div>';
    h += '<div class="talent-grid">';
    branches.forEach(function (br) {
      h += '<div class="talent-branch"><div class="tb-name">' + br + '</div>';
      nodes.filter(function (n) { return n.branch === br; }).sort(function (a, b) { return a.tier - b.tier; }).forEach(function (n) {
        const reqOk = !n.req || (nodes.find(function (x) { return x.id === n.req; }) || {}).unlocked;
        const can = !n.unlocked && reqOk && tp.avail > 0;
        h += '<button class="talent-node ' + (n.unlocked ? 'unlocked' : 'locked') + (can ? ' btnlike' : '') + '" data-talent="' + n.id + '" ' + (can ? '' : 'disabled') + '>' +
          '<span class="tn-ico">' + (n.unlocked ? '✔' : (reqOk ? '◇' : '🔒')) + '</span>' +
          '<b>' + esc(n.name) + '</b><small>' + esc(n.desc) + '</small>' +
          (!n.unlocked ? '<span class="tn-cost">1P</span>' : '') + '</button>';
      });
      h += '</div>';
    });
    h += '</div><div class="weapon-acts"><button class="btn ghost sm" id="talent-reset">특성 초기화 (포인트 반환)</button></div></div>';
    return h;
  };

  UIv2.afterHeroesRender = function (heroId) {
    // 좌측: 3D 미리보기 진입 버튼
    const p3d = $('v2-hero-3d-panel');
    if (p3d) {
      p3d.innerHTML = '<div class="panel mt10"><div class="panel-title"><span>3D 미리보기</span><small>회전 · 무기 등급 반영</small></div>' +
        '<div class="btn-row"><button class="btn cyan block" id="btn-hero-3d">🧊 ' + esc(D.HEROES_DB[heroId].name) + ' 3D로 보기</button></div></div>';
      const b = p3d.querySelector('#btn-hero-3d');
      if (b) b.addEventListener('click', function () { sfx('select'); UIv2.selectHero = heroId; UI.showScreen('select'); });
    }
    // 무기 패널
    const wp = $('v2-weapon-panel');
    if (wp) {
      wp.innerHTML = UIv2.weaponPanelHTML(heroId);
      const enh = wp.querySelector('#wpn-enhance');
      if (enh) enh.addEventListener('click', function () {
        const r = Save.enhanceWeapon(heroId);
        if (r.ok) { sfx('enhance'); UI.toast(r.msg, 'ok'); if (r.achievements && r.achievements.length) notifyAchievements(r.achievements); } else { sfx('error'); UI.toast(r.msg, 'error'); }
        UI.refresh();
      });
      wp.querySelectorAll('[data-w-eq]').forEach(function (b) {
        b.addEventListener('click', function () {
          const r = Save.equipWeapon(heroId, parseInt(b.dataset.wEq, 10));
          if (r.ok) { sfx('equip'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
          UI.refresh();
        });
      });
      wp.querySelectorAll('[data-w-craft]').forEach(function (b) {
        b.addEventListener('click', function () {
          const r = Save.craftWeapon(heroId, parseInt(b.dataset.wCraft, 10));
          if (r.ok) { sfx('evolve'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
          UI.refresh();
        });
      });
      wp.querySelectorAll('[data-wtier]').forEach(function (b) {
        b.addEventListener('click', function () {
          const tier = parseInt(b.dataset.wtier, 10);
          const w = Save.weaponStats(heroId);
          if (!w.owned[tier]) { UI.toast('아직 보유하지 않은 등급입니다. 이전 등급 제작 후 해금됩니다.', 'error'); sfx('error'); return; }
          if (tier === w.tier) return;
          const r = Save.equipWeapon(heroId, tier);
          if (r.ok) { sfx('equip'); UI.toast(r.msg, 'ok'); } UI.refresh();
        });
      });
    }
    // 특성 패널
    const tpl = $('v2-talent-panel');
    if (tpl) {
      tpl.innerHTML = UIv2.talentPanelHTML(heroId);
      tpl.querySelectorAll('[data-talent]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.disabled) return;
          const r = Save.unlockTalent(heroId, b.dataset.talent);
          if (r.ok) { sfx('evolve'); UI.toast(r.msg, 'ok'); if (r.achievements && r.achievements.length) notifyAchievements(r.achievements); } else { sfx('error'); UI.toast(r.msg, 'error'); }
          UI.refresh();
        });
      });
      const rst = tpl.querySelector('#talent-reset');
      if (rst) rst.addEventListener('click', function () {
        const r = Save.resetTalents(heroId);
        sfx('click'); UI.toast(r.msg, 'ok'); UI.refresh();
      });
    }
  };

  function notifyAchievements(list) {
    if (!list || !list.length) return;
    setTimeout(function () { sfx('achievement'); }, 250);
    list.forEach(function (a) { UI.toast('🏆 업적 달성: ' + a.name + ' — ' + a.desc, 'ok'); });
  }

  /* ===================== 미션 · 업적 화면 ===================== */
  UIv2.renderMissions = function () {
    const body = $('missions-body');
    if (!body) return;
    const st = Save.state;
    const tab = UIv2.missionTab;
    let h = '<div class="tab-row mission-tabs">' +
      '<button class="tab-btn ' + (tab === 'daily' ? 'active' : '') + '" data-mtab="daily">📋 일일 미션</button>' +
      '<button class="tab-btn ' + (tab === 'ach' ? 'active' : '') + '" data-mtab="ach">🏆 업적</button>' +
      '</div>';
    if (tab === 'daily') {
      const list = Save.dailyMissionStatus();
      h += '<div class="panel"><div class="panel-title"><span>일일 미션</span><small>' + Save.todayStr() + ' · 매일 자정 초기화</small></div>';
      list.forEach(function (m) {
        const pct = Math.min(100, m.progress / m.target * 100);
        const can = m.done && !m.claimed;
        h += '<div class="mission-row ' + (m.claimed ? 'claimed' : m.done ? 'done' : '') + '">' +
          '<span class="ms-ico">' + (m.claimed ? '✔' : m.done ? '🎁' : '📋') + '</span>' +
          '<div class="ms-main"><div class="ms-name">' + esc(m.name) + '</div>' +
          '<div class="ms-sub">보상: ' + esc(Save.rewardText(m.reward)) + ' · 진행 ' + Math.min(m.progress, m.target) + ' / ' + m.target + '</div>' +
          '<div class="mission-bar"><i style="width:' + pct + '%"></i></div></div>' +
          (m.claimed ? '<span class="small">수령 완료</span>' : '<button class="btn xs ' + (can ? 'gold' : 'ghost') + '" data-mclaim="' + m.id + '" ' + (can ? '' : 'disabled') + '>' + (can ? '보상 받기' : '진행 중') + '</button>') +
          '</div>';
      });
      h += '</div>';
      h += '<div class="panel mt10"><div class="panel-title"><span>업적 진행 요약</span></div><p class="small">누적 처치 ' + st.progress.totalKills + ' · 최고 콤보 ' + (st.progress.maxCombo || 0) + ' · 궁극기 ' + st.progress.totalUltimates + '회 · 랜덤 보스 격파 ' + (st.progress.randomBossKills || 0) + '회 · 보스 클리어 ' + st.progress.bossClears + '회</p></div>';
    } else {
      const list = Save.achievementStatus();
      const done = list.filter(function (a) { return a.unlocked; }).length;
      h += '<div class="panel"><div class="panel-title"><span>업적</span><small>달성 ' + done + ' / ' + list.length + '</small></div><div class="ach-grid">';
      list.forEach(function (a) {
        const d = a.def;
        h += '<div class="ach-card ' + (a.unlocked ? 'unlocked' : 'locked') + '">' +
          '<b>' + (a.unlocked ? '🏆 ' : '🔒 ') + esc(d.name) + '</b>' +
          '<small>' + esc(d.desc) + '</small>' +
          '<span class="ach-reward">보상: ' + esc(Save.rewardText(d.reward)) + '</span>' +
          (a.unlocked && !a.claimed ? '<button class="btn xs gold" data-achclaim="' + d.id + '">보상 받기</button>' : (a.claimed ? '<span class="small">수령 완료</span>' : '')) +
          '</div>';
      });
      h += '</div></div>';
    }
    body.innerHTML = h;
    body.querySelectorAll('[data-mtab]').forEach(function (b) {
      b.addEventListener('click', function () { UIv2.missionTab = b.dataset.mtab; sfx('click'); UIv2.renderMissions(); });
    });
    body.querySelectorAll('[data-mclaim]').forEach(function (b) {
      b.addEventListener('click', function () {
        const r = Save.claimMission(b.dataset.mclaim);
        if (r.ok) { sfx('mission'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
        UI.refresh();
      });
    });
    body.querySelectorAll('[data-achclaim]').forEach(function (b) {
      b.addEventListener('click', function () {
        const r = Save.claimAchievement(b.dataset.achclaim);
        if (r.ok) { sfx('achievement'); UI.toast(r.msg, 'ok'); } else { sfx('error'); UI.toast(r.msg, 'error'); }
        UI.refresh();
      });
    });
  };

  /* ===================== 신규 영웅 해금 이벤트 ===================== */
  UIv2.showWelcome = function () {
    const st = Save.state;
    if (!st || st.v2Seen) return false;
    const cards = V2.NEW_HEROES.map(function (id) {
      const h = D.HEROES_DB[id];
      const info = V2.HERO_UNLOCK_INFO[id] || {};
      return '<div class="unlock-card" style="border-color:' + (info.color || '#7fe3ff') + '66">' +
        '<span class="uc-new">NEW</span>' +
        (h.art
          ? '<div class="uc-art"><img src="' + h.art + '" alt="' + esc(h.name) + '"></div>'
          : '<div class="uc-ico" style="background:linear-gradient(160deg,' + (h.color || '#1e3a8a') + ',' + (h.color2 || '#0b1220') + ')">' + esc(String(h.name).slice(0, 1)) + '</div>') +
        '<div class="uc-name">' + esc(h.name) + '</div>' +
        '<div class="uc-sub">' + esc(info.en || '') + ' · ' + esc(h.role) + '</div>' +
        '<div class="uc-tag">' + esc(info.tag || h.desc || '') + '</div>' +
        '</div>';
    }).join('');
    const inner = '<div class="unlock-modal">' +
      '<h3>신규 영웅 4종 해금!</h3>' +
      '<p>HEROES v2.0 PREMIUM 업그레이드 — 7인의 영웅이 모두 출전할 수 있습니다.</p>' +
      '<div class="unlock-cards">' + cards + '</div>' +
      '<div class="panel mt10" style="text-align:left"><div class="small">· 영웅별 고유 패시브 3종 · 액티브 3종 + 궁극기 · 특성 트리<br>· 전용 무기 4등급(희귀/영웅/전설/신화) · 무기 강화<br>· 3D WebGL 영웅 미리보기 · 일일 미션 · 업적 · 랜덤 보스</div></div>' +
      '<div class="modal-actions"><button class="btn primary" id="welcome-ok">확인 — 모험 시작!</button></div></div>';
    UI.openModal(inner, function (box) {
      box.querySelector('#welcome-ok').addEventListener('click', function () {
        st.v2Seen = true; Save.commit();
        sfx('achievement');
        UI.closeModal();
        UI.toast('신규 영웅 4종(헐크 · 닥터 스트레인지 · 비전 · 닥터 둠)이 합류했습니다!', 'ok');
      });
    }, { noHistory: true });
    setTimeout(function () { sfx('achievement'); }, 400);
    return true;
  };

  global.UIv2 = UIv2;
})(window);
