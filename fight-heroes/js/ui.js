/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — INPUT & UI (DOM)
 *  - PC 키보드/마우스 + 모바일 가상 조이스틱·버튼
 *  - 화면 전환(타이틀/선택/경기장/도감/설정/결과/일시정지), HUD 갱신
 *  - 저장 설정/전적 표시
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const D = FH.DATA;
  const $ = function (id) { return document.getElementById(id); };

  /* =================================================================
   * INPUT
   * ================================================================= */
  function Input() {
    const self = this;
    this.keys = {};
    this.edges = { jump: false, light: false, heavy: false, special: false, dodge: false, ultimate: false, assist: false, swap: -1, pause: false };
    this.stick = { x: 0, y: 0, active: false, id: null };
    this.blockHeld = false;
    this.blockTouch = false;
    this.jumpHeld = false;        // 모바일 터치 점프 홀드(꾹 누르기 → 호버·활공)
    this.touchButtons = {};       // name → button element (상태 표시용)
    this.camDx = 0; this.camDy = 0; this.zoomD = 0;
    this.drag = { on: false, x: 0, y: 0, id: null };
    this.swapCycle = false;

    const EDGE = { KeyJ: 'light', KeyK: 'heavy', KeyL: 'special', Space: 'jump', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyU: 'ultimate', KeyE: 'assist' };
    global.addEventListener('keydown', function (e) {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!e.repeat) {
        if (EDGE[e.code]) self.edges[EDGE[e.code]] = true;
        if (e.code === 'Digit1') self.edges.swap = 0;
        if (e.code === 'Digit2') self.edges.swap = 1;
        if (e.code === 'Digit3') self.edges.swap = 2;
        if (e.code === 'Escape' || e.code === 'KeyP') self.edges.pause = true;
      }
      self.keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    });
    global.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
    global.addEventListener('blur', function () {
      self.keys = {}; self.blockHeld = false; self.blockTouch = false; self.jumpHeld = false;
      self.stick.x = 0; self.stick.y = 0; self.stick.active = false; self.stick.id = null;
      self.drag.on = false; self.drag.id = null;
      // 눌린 채로 포커스를 잃은 버튼/스틱 상태 정리
      document.querySelectorAll('.tbtn.pressed').forEach(function (el) { el.classList.remove('pressed'); });
      if (self._resetButtonPointers) self._resetButtonPointers();
      const sb = $('stickBase'); if (sb) sb.classList.remove('on');
      const k = $('stickKnob'); if (k) k.style.transform = '';
    });

    // 마우스 드래그 → 카메라, 휠 → 줌
    const canvas = $('gl');
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') { self.drag.on = true; self.drag.x = e.clientX; self.drag.y = e.clientY; self.drag.id = e.pointerId; }
    });
    global.addEventListener('pointermove', function (e) {
      if (self.drag.on && e.pointerId === self.drag.id) {
        self.camDx += (e.clientX - self.drag.x); self.camDy += (e.clientY - self.drag.y);
        self.drag.x = e.clientX; self.drag.y = e.clientY;
      }
      if (self.stick.active && e.pointerId === self.stick.id) self._moveStick(e);
    });
    global.addEventListener('pointerup', function (e) {
      if (self.drag.on && e.pointerId === self.drag.id) { self.drag.on = false; self.drag.id = null; }
      if (self.stick.active && e.pointerId === self.stick.id) self._endStick();
    });
    global.addEventListener('pointercancel', function (e) {
      if (self.stick.active && e.pointerId === self.stick.id) self._endStick();
    });
    canvas.addEventListener('wheel', function (e) { self.zoomD += e.deltaY; e.preventDefault(); }, { passive: false });

    // 가상 조이스틱 (멀티터치: 포인터 ID별 독립 추적 + 포인터 캡처)
    const base = $('stickBase'), knob = $('stickKnob');
    base.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (self.stick.active) return; // 다른 손가락이 이미 조이스틱을 잡고 있으면 무시
      self.stick.active = true; self.stick.id = e.pointerId;
      base.classList.add('on');
      try { base.setPointerCapture(e.pointerId); } catch (err) {}
      self._moveStick(e);
    });
    base.addEventListener('lostpointercapture', function (e) {
      if (self.stick.active && e.pointerId === self.stick.id) self._endStick();
    });
    base.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    base.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    this._moveStick = function (e) {
      const r = base.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = r.width * 0.36;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, len / max);
      const nx = (dx / len) * k, ny = (dy / len) * k;
      self.stick.x = nx; self.stick.y = -ny; // up = +Y
      knob.style.transform = 'translate(' + (nx * max) + 'px,' + (ny * max) + 'px)';
    };
    this._endStick = function () {
      self.stick.active = false; self.stick.id = null; self.stick.x = 0; self.stick.y = 0;
      base.classList.remove('on');
      knob.style.transform = '';
    };

    // 터치 버튼 — pointerleave로 눌림이 조기 취소되지 않도록 pointerup/pointercancel/lostpointercapture만 사용.
    // 포인터 ID를 버튼별로 추적해 여러 손가락이 동시에 눌러도 상태가 꼬이지 않게 한다.
    // 안전장치: 캡처 실패·취소·창 blur로 버튼이 pointerup을 놓쳐도 전역 pointerup/pointercancel에서 눌림을 해제한다.
    const btns = document.querySelectorAll('.tbtn');
    const btnPointers = new Map();   // pointerId → up 함수 (전역 안전 해제용)
    self._btnResets = [];
    const assignPointer = function (id, fn) {
      const old = btnPointers.get(id);
      if (old) old();                 // 같은 pointerId에 중복 pointerdown이 오면 이전 눌림 정리
      btnPointers.set(id, fn);
    };
    self._resetButtonPointers = function () {
      btnPointers.clear();
      self._btnResets.forEach(function (fn) { try { fn(); } catch (err) {} });
    };
    global.addEventListener('pointerup', function (e) { const fn = btnPointers.get(e.pointerId); if (fn) fn(e); });
    global.addEventListener('pointercancel', function (e) { const fn = btnPointers.get(e.pointerId); if (fn) fn(e); });
    btns.forEach(function (b) {
      const name = b.getAttribute('data-btn');
      self.touchButtons[name] = b;
      const activeIds = new Set();
      const releaseAll = function () {
        activeIds.clear();
        b.classList.remove('pressed');
        if (name === 'block') self.blockTouch = false;
        if (name === 'jump') self.jumpHeld = false;
      };
      self._btnResets.push(releaseAll);
      const down = function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        if (activeIds.has(e.pointerId)) return;   // 같은 포인터의 중복 down 무시
        activeIds.add(e.pointerId);
        assignPointer(e.pointerId, up);
        b.classList.add('pressed');
        b.classList.remove('denied');
        // 즉시 시각 피드백(짧은 탭도 보이게)
        b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
        clearTimeout(b._flashT); b._flashT = setTimeout(function () { b.classList.remove('flash'); }, 340);
        if (name === 'block') self.blockTouch = true;
        else if (name === 'swap') self.swapCycle = true;
        else if (name === 'jump') self.jumpHeld = true;
        // swap은 swapCycle로만 처리한다(edges.swap은 숫자 인덱스 채널이라 true로 오염시키지 않음)
        if (name !== 'swap' && self.edges[name] !== undefined) self.edges[name] = true;
        try { b.setPointerCapture(e.pointerId); } catch (err) {}
        // 사용 불가(쿨타임·게이지·조건) 사유 안내
        if (FH.UI && FH.UI.touchDenied) FH.UI.touchDenied(name, b);
      };
      const up = function (e) {
        if (e && e.pointerId !== undefined && btnPointers.get(e.pointerId) === up) btnPointers.delete(e.pointerId);
        if (e && e.pointerId !== undefined) activeIds.delete(e.pointerId);
        else activeIds.clear();
        if (activeIds.size > 0) return;
        b.classList.remove('pressed');
        if (name === 'block') self.blockTouch = false;
        if (name === 'jump') self.jumpHeld = false;
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', up);
      b.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      b.addEventListener('dragstart', function (e) { e.preventDefault(); });
    });
  }

  Input.prototype.poll = function () {
    // 키보드 이동 (WASD) + 조이스틱
    let kx = 0, ky = 0;
    if (this.keys.KeyW) ky += 1;
    if (this.keys.KeyS) ky -= 1;
    if (this.keys.KeyA) kx -= 1;
    if (this.keys.KeyD) kx += 1;
    let mx = kx, my = ky;
    if (this.stick.active) {
      if (Math.hypot(this.stick.x, this.stick.y) > 0.14) { mx = this.stick.x; my = this.stick.y; }
    }
    // 카메라 키보드
    let camDx = this.camDx, camDy = this.camDy;
    if (this.keys.ArrowLeft) camDx -= 8;
    if (this.keys.ArrowRight) camDx += 8;
    if (this.keys.ArrowUp) camDy -= 5;
    if (this.keys.ArrowDown) camDy += 5;
    this.camDx = 0; this.camDy = 0;
    const zoomD = this.zoomD; this.zoomD = 0;
    const out = {
      mx: mx, my: my,
      block: !!this.keys.KeyI || this.blockTouch,
      jump: this.edges.jump, jumpHold: !!this.keys.Space || !!this.jumpHeld, light: this.edges.light, heavy: this.edges.heavy, special: this.edges.special,
      dodge: this.edges.dodge, ultimate: this.edges.ultimate, assist: this.edges.assist,
      swap: this.edges.swap, swapCycle: this.swapCycle, pause: this.edges.pause,
      camDx: camDx, camDy: camDy, zoomD: zoomD
    };
    this.edges = { jump: false, light: false, heavy: false, special: false, dodge: false, ultimate: false, assist: false, swap: -1, pause: false };
    this.swapCycle = false;
    return out;
  };
  Input.prototype.clearEdges = function () {
    this.edges = { jump: false, light: false, heavy: false, special: false, dodge: false, ultimate: false, assist: false, swap: -1, pause: false };
    this.swapCycle = false;
  };

  /* =================================================================
   * UI
   * ================================================================= */
  const UI = {
    screens: ['scr-loading', 'scr-title', 'scr-select', 'scr-arena', 'scr-collection', 'scr-settings', 'scr-result', 'scr-pause'],
    cur: 'scr-loading',
    hudOn: false,
    _cache: {},
    _lagP: 0, _lagE: 0,

    init: function () {
      this.screens.forEach(function (id) { const el = $(id); if (el) el.classList.remove('active'); });
      this.buildHeroGrid('heroGrid', 'select');
      this.buildHeroGrid('colGrid', 'collection');
      this.buildArenaGrid();
      this.syncSettingsUI();
    },

    show: function (id) {
      this.screens.forEach(function (s) { const el = $(s); if (el) el.classList.toggle('active', s === id); });
      this.cur = id;
      if (id === 'scr-loading') { /* nothing */ }
    },
    hideAll: function () { this.show(''); },
    toast: function (msg) {
      const t = $('toast'); t.textContent = msg; t.classList.add('on');
      clearTimeout(this._toastT); this._toastT = setTimeout(function () { t.classList.remove('on'); }, 1600);
    },

    /* ---------- 로딩 ---------- */
    setLoading: function (pct, text) {
      $('loadFill').style.width = Math.max(0, Math.min(100, pct)) + '%';
      $('loadText').textContent = text || ('히어로 데이터 로딩 중… ' + Math.round(pct) + '%');
    },

    /* ---------- 히어로 그리드 ---------- */
    buildHeroGrid: function (containerId, kind) {
      const grid = $(containerId); if (!grid) return;
      grid.innerHTML = '';
      D.HEROES.forEach(function (h, i) {
        const b = document.createElement('button');
        b.className = 'hero-card'; b.type = 'button';
        b.setAttribute('data-hero', h.id);
        const t = D.TYPES[h.type];
        b.innerHTML = '<span class="hc-no">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<span class="hc-mark">✓</span>' +
          '<img loading="lazy" src="./' + h.portrait + '" alt="' + h.name + '" draggable="false">' +
          '<span class="hc-name">' + h.name + '</span>' +
          '<span class="hc-type" style="color:' + t.color + '">' + t.en + '</span>' +
          '<span class="hc-role">' + (h.role || '') + '</span>';
        if (h.trait && h.trait.name) b.title = h.name + ' — ' + h.trait.name + ': ' + h.trait.desc;
        b.addEventListener('click', function () {
          if (kind === 'select') FH.Game.onHeroPick(h.id);
          else FH.Game.onCollectionPick(h.id);
        });
        b.addEventListener('pointerenter', function () { FH.Audio.sfx('hover'); });
        grid.appendChild(b);
      });
    },
    markHeroCards: function (containerId, selectedId, pickedIds) {
      const grid = $(containerId); if (!grid) return;
      grid.querySelectorAll('.hero-card').forEach(function (c) {
        const id = c.getAttribute('data-hero');
        c.classList.toggle('sel', id === selectedId);
        c.classList.toggle('picked', !!(pickedIds && pickedIds.indexOf(id) >= 0));
      });
    },

    /* ---------- 히어로 정보 패널 ---------- */
    renderHeroInfo: function (hero, p) {
      p = p || '';
      const t = D.TYPES[hero.type];
      const set = function (id, txt) { const el = $(id); if (el) el.textContent = txt; };
      set(p + 'Type', t.en);
      const tb = $(p + 'Type'); if (tb) { tb.style.background = t.color; tb.title = t.ko + ' — ' + t.desc; }
      set(p + 'Rarity', hero.rarity);
      set(p + 'Name', hero.name);
      const titleEl = $(p === 'sel' ? 'selTitle2' : p + 'Title'); if (titleEl) titleEl.textContent = hero.title;
      set(p + 'Desc', hero.desc);
      const traitEl = $(p + 'Trait');
      if (traitEl) traitEl.innerHTML = (hero.trait && hero.trait.name) ? '<b>◆ ' + hero.trait.name + '</b> · ' + hero.trait.desc : '';
      const statsEl = $(p + 'Stats');
      if (statsEl) {
        const mx = { hp: 2400, atk: 200, def: 100, spd: 4.2 };
        const rows = [
          ['HP', hero.stats.hp, hero.stats.hp / mx.hp, '#3ddc97'],
          ['ATK', hero.stats.atk, hero.stats.atk / mx.atk, '#ff6a3d'],
          ['DEF', hero.stats.def, hero.stats.def / mx.def, '#4aa8ff'],
          ['SPD', hero.stats.spd.toFixed(2), hero.stats.spd / mx.spd, '#ffd166']
        ];
        statsEl.innerHTML = rows.map(function (r) {
          return '<div class="stat-row"><span>' + r[0] + '</span><div class="stat-bar"><i style="width:' + Math.round(Math.min(1, r[2]) * 100) + '%;background:' + r[3] + '"></i></div><b>' + r[1] + '</b></div>';
        }).join('') +
          '<div class="stat-row"><span>TYPE</span><div class="stat-bar"><i style="width:100%;background:' + t.color + '"></i></div><b style="font-size:12px;color:' + t.color + '">' + t.ko + '</b></div>';
      }
      const sk = $(p + 'Skills');
      if (sk) {
        const cdSec = Math.round((hero.specialCd || D.COMBAT.SPECIAL.cd) / 60);
        const stretch = hero.trait.key === 'stretch' ? 1.35 : 1;
        const rows = [
          ['J', '약공격', hero.light.name, hero.style === 'melee'
            ? '선딜 5F · 사거리 ' + (1.75 * (hero.stats.reach || 1) * stretch).toFixed(1) + 'm · 적중 시 후딜 캔슬 콤보'
            : '선딜 6F · 원거리 투사체 · 거리 감쇠(최대 65%) · 5발 과열', ''],
          ['K', '강공격', hero.heavy.name, hero.style === 'melee' ? '선딜 12F · 넉백/다운' : '선딜 14F · 원거리 강탄 · 과열 1.5', ''],
          ['L', '특수기', hero.special.name, hero.special.desc + ' (CD ' + cdSec + '초' + (hero.style === 'ranged' ? ' · 원거리' : '') + ')', ''],
          (function () {
            const uls = (D.ultList ? D.ultList(hero) : [hero.ultimate]);
            const nm = uls.map(function (u) { return u.name; }).join(' / ');
            const kinds = uls.map(function (u) { return (D.ULT_KINDS && D.ULT_KINDS[u.kind] ? D.ULT_KINDS[u.kind].ko : u.kind); }).join(', ');
            const ds = uls.length > 1
              ? '랜덤 ' + uls.length + '종(' + kinds + ') — ' + uls.map(function (u) { return u.desc; }).join(' ')
              : hero.ultimate.desc;
            return ['U', '필살기', nm, ds, 'ult'];
          })(),
          ['E', '연계', hero.assist.name, hero.assist.desc + ' (3v3)', '']
        ];
        sk.innerHTML = rows.map(function (r) {
          return '<div class="skill-row ' + r[4] + '"><span class="sk-key">' + r[0] + ' · ' + r[1] + '</span><span class="sk-name">' + r[2] + '</span><span class="sk-desc">' + r[3] + '</span></div>';
        }).join('');
      }
    },

    /* ---------- 경기장 그리드 ---------- */
    buildArenaGrid: function () {
      const grid = $('arenaGrid'); if (!grid) return;
      grid.innerHTML = '';
      D.ARENAS.forEach(function (a) {
        const b = document.createElement('button');
        b.className = 'arena-card'; b.type = 'button'; b.setAttribute('data-arena', a.id);
        b.innerHTML = '<span class="arena-thumb ' + a.id + '"></span><b>' + a.name + '</b><span>' + a.ko + '</span>';
        b.addEventListener('click', function () { FH.Game.onArenaPick(a.id); FH.Audio.sfx('select'); });
        grid.appendChild(b);
      });
    },
    markArenaCards: function (id) {
      const grid = $('arenaGrid'); if (!grid) return;
      grid.querySelectorAll('.arena-card').forEach(function (c) { c.classList.toggle('sel', c.getAttribute('data-arena') === id); });
    },

    /* ---------- 설정 ---------- */
    syncSettingsUI: function () {
      const s = FH.Store.getSettings();
      const segOn = function (id, v) {
        const el = $(id); if (!el) return;
        el.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === String(v)); });
      };
      segOn('setDiff', s.difficulty);
      segOn('setRounds', s.rounds);
      segOn('setQuality', s.quality);
      segOn('setAnn', s.announcer ? '1' : '0');
      segOn('setShadow', s.shadows ? '1' : '0');
      segOn('setShake', s.shake === false ? '0' : '1');
      $('setBgm').value = Math.round(s.bgm * 100); $('setBgmV').textContent = Math.round(s.bgm * 100) + '%';
      $('setSfx').value = Math.round(s.sfx * 100); $('setSfxV').textContent = Math.round(s.sfx * 100) + '%';
      this.syncQuickDiff(s.difficulty);
    },
    syncQuickDiff: function (diff) {
      const q = $('quickDiff'); if (!q) return;
      q.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-diff') === diff); });
    },
    updateRecord: function () {
      const st = FH.Store.getStats();
      const el = $('recordLine'); if (el) el.textContent = '전적 ' + st.wins + '승 ' + st.losses + '패 · 최고 콤보 ' + (st.bestCombo || 0) + ' HIT' + (st.fastestKO ? ' · 최속 KO ' + st.fastestKO + 's' : '');
    },

    /* ---------- HUD ---------- */
    setHud: function (on, mode) {
      const hud = $('hud');
      hud.classList.toggle('on', !!on);
      if (on) {
        // 이전 배틀의 배너·컷인 잔상 제거 (display none→block 시 CSS 애니메이션 재시작 방지)
        $('announce').className = ''; $('ultCut').className = ''; $('hudCombo').className = ''; $('popups').innerHTML = '';
      }
      hud.classList.toggle('mode-3v3', on && mode === '3v3');
      hud.classList.toggle('mode-training', on && mode === 'training');
      $('touch').classList.toggle('on', !!on && document.body.classList.contains('touch-on'));
      document.body.classList.toggle('battle-3v3', on && mode === '3v3');
      this.hudOn = !!on;
    },
    initTeamStrips: function (battle) {
      const build = function (side, elId) {
        const el = $(elId); if (!el) return;
        if (battle.mode !== '3v3') { el.innerHTML = ''; return; }
        el.innerHTML = battle.teams[side].members.map(function (m, i) {
          return '<div class="ts-member" data-i="' + i + '"><img src="./' + m.hero.portrait + '" alt=""><div class="ts-info"><span class="ts-name">' + m.hero.name + '</span><div class="ts-hp"><i></i></div></div></div>';
        }).join('');
      };
      build('player', 'hudPTeam'); build('cpu', 'hudETeam');
    },
    _set: function (id, prop, val) {
      const key = id + ':' + prop;
      if (this._cache[key] === val) return;
      this._cache[key] = val;
      const el = $(id); if (!el) return;
      if (prop === 'width') el.style.width = val;
      else if (prop === 'text') el.textContent = val;
      else if (prop === 'class') el.className = val;
      else if (prop === 'html') el.innerHTML = val;
    },
    hudUpdate: function (battle) {
      const h = battle.hudState();
      const p = h.player, e = h.enemy;
      if (!p || !e) return;
      this._set('hudPName', 'text', p.name);
      this._set('hudEName', 'text', e.name);
      this._set('hudPType', 'text', D.TYPES[p.type].en);
      this._set('hudEType', 'text', D.TYPES[e.type].en);
      const pp = Math.round(p.hpPct * 1000) / 10, ep = Math.round(e.hpPct * 1000) / 10;
      this._set('hudPHp', 'width', pp + '%'); this._set('hudEHp', 'width', ep + '%');
      this._set('hudPHpLag', 'width', pp + '%'); this._set('hudEHpLag', 'width', ep + '%');
      const lowP = p.hpPct < 0.25, lowE = e.hpPct < 0.25;
      const pb = $('hudPHp').parentNode, eb = $('hudEHp').parentNode;
      if (pb.classList.contains('low') !== lowP) pb.classList.toggle('low', lowP);
      if (eb.classList.contains('low') !== lowE) eb.classList.toggle('low', lowE);
      this._set('hudPGauge', 'width', Math.round(p.gauge) + '%');
      this._set('hudEGauge', 'width', Math.round(e.gauge) + '%');
      const pg = $('hudPGauge').parentNode, eg = $('hudEGauge').parentNode;
      const pFull = p.gauge >= 100, eFull = e.gauge >= 100;
      if (pg.classList.contains('full') !== pFull) pg.classList.toggle('full', pFull);
      if (eg.classList.contains('full') !== eFull) eg.classList.toggle('full', eFull);
      // 가드 게이지 · 과열 (원거리)
      const pgd = $('hudPGuard'), egd = $('hudEGuard');
      if (pgd) {
        pgd.style.width = Math.round((p.guardPct || 0) * 100) + '%';
        const w = pgd.parentNode;
        w.classList.toggle('low', (p.guardPct || 0) < 0.3);
        w.classList.toggle('broken', p.state === 'guardBreak');
      }
      if (egd) {
        egd.style.width = Math.round((e.guardPct || 0) * 100) + '%';
        const w = egd.parentNode;
        w.classList.toggle('low', (e.guardPct || 0) < 0.3);
        w.classList.toggle('broken', e.state === 'guardBreak');
      }
      const ph = $('hudPHeat');
      if (ph) {
        ph.classList.toggle('on', !!p.ranged);
        if (p.ranged) {
          const pf = $('hudPHeatFill');
          if (pf) pf.style.width = (p.overheatF > 0 ? 100 : Math.round((p.heat / (p.heatMax || 5)) * 100)) + '%';
          ph.classList.toggle('hot', p.overheatF > 0);
        }
      }
      // 터치 버튼 활성/쿨타임/게이지 상태 (터치 모드에서만)
      this.updateTouchButtons(battle);
      // 타이머
      const tm = battle.mode === 'training' ? '∞' : String(h.time);
      this._set('hudTimer', 'text', tm);
      const tEl = $('hudTimer'); const warn = battle.mode !== 'training' && h.time <= 10;
      if (tEl.classList.contains('warn') !== warn) tEl.classList.toggle('warn', warn);
      this._set('hudRound', 'text', battle.mode === 'training' ? 'TRAINING' : (battle.mode === '3v3' ? '3 VS 3' : 'ROUND ' + h.round));
      // 라운드 핍
      let pips = '';
      if (battle.mode === '1v1') {
        const total = h.totalRounds;
        for (let i = 0; i < total; i++) {
          if (i < h.roundsWon) pips += '<i class="won"></i>';
          else if (i < h.roundsWon + h.roundsLost) pips += '<i class="lost"></i>';
          else pips += '<i></i>';
        }
      }
      if (this._cache['pips'] !== pips) { this._cache['pips'] = pips; $('hudPips').innerHTML = pips; }
      // 팀 스트립
      if (battle.mode === '3v3') {
        [['player', 'hudPTeam'], ['cpu', 'hudETeam']].forEach(function (pair) {
          const team = battle.teams[pair[0]];
          const el = $(pair[1]); if (!el) return;
          const kids = el.children;
          for (let i = 0; i < kids.length; i++) {
            const m = team.members[i]; if (!m) continue;
            const k = kids[i];
            k.classList.toggle('active', i === team.active);
            k.classList.toggle('dead', !m.alive);
            const bar = k.querySelector('.ts-hp i'); if (bar) bar.style.width = Math.max(0, Math.min(100, m.hp / m.maxHp * 100)) + '%';
          }
        });
      }
      // 콤보
      const comboEl = $('hudCombo');
      const showCombo = h.combo >= 2 && h.comboWindow > 0;
      if (comboEl.classList.contains('on') !== showCombo) comboEl.classList.toggle('on', showCombo);
      if (showCombo) this._set('hudComboNum', 'text', h.combo);
      // 트레이닝
      if (battle.mode === 'training') {
        this._set('trainDmg', 'text', String(battle.damageDealt));
        this._set('trainCombo', 'text', String(battle.bestCombo));
      }
    },

    /* ---------- 터치 버튼 활성/쿨타임/게이지 상태 ---------- */
    _tbtnCache: {},
    _tbtn: function (name) {
      let el = this._tbtnCache[name];
      if (!el || !el.isConnected) { el = document.querySelector('.tbtn[data-btn="' + name + '"]'); this._tbtnCache[name] = el; }
      return el;
    },
    _sec: function (frames) {
      const s = frames / 60;
      return s >= 10 ? String(Math.ceil(s)) : s.toFixed(1);
    },
    _tbtnSet: function (name, state, extra) {
      const el = this._tbtn(name);
      if (!el) return;
      if (el.dataset.state !== state) {
        el.dataset.state = state;
        el.classList.toggle('ready', state === 'ready');
        el.classList.toggle('cool', state === 'cool');
        el.classList.toggle('charging', state === 'charging');
        el.classList.toggle('far', state === 'far');
        el.classList.toggle('wait', state === 'wait');
        el.classList.toggle('idle', state === 'idle');
        el.classList.toggle('held', state === 'held');
      }
      const cd = el.querySelector('.tb-cd');
      if (cd) {
        const txt = extra && extra.text != null ? String(extra.text) : '';
        if (cd.textContent !== txt) cd.textContent = txt;
        cd.classList.toggle('show', txt !== '');
        cd.classList.toggle('small', txt.length > 2);
      }
      const ring = el.querySelector('.tb-ring');
      if (ring) {
        const p = extra && extra.p != null ? Math.max(0, Math.min(1, extra.p)) : 0;
        const pv = Math.round(p * 1000) / 1000;
        if (ring._p !== pv) { ring._p = pv; ring.style.setProperty('--p', pv); }
      }
    },
    updateTouchButtons: function (battle) {
      if (!document.body.classList.contains('touch-on')) return;
      const p = battle.playerActive();
      const team = battle.teams.player;
      if (!p || !team) return;
      const CB = D.COMBAT;
      const gauge = Math.max(0, Math.min(CB.ULT_MAX, p.gauge));
      const uFull = gauge >= CB.ULT_MAX;
      const enemy = battle.enemyActive('player');
      const inUltRange = !!enemy && p.pos.distanceTo(enemy.pos) <= CB.ULT_MIN_RANGE;
      const mate = team.members.some(function (m, i) { return i !== team.active && m.alive; });

      // 기본기 — 상태 표시 없음(항상 사용 가능, 버퍼가 받아줌)
      this._tbtnSet('light', 'normal', null);
      this._tbtnSet('heavy', 'normal', null);
      // 점프 — 공중에서 홀드 시(호버·활공) 버튼 강조 + 남은 체공 게이지 링 표시
      if (!p.grounded && p.hoverMax > 0 && (p.hovering || (p.hoverT || 0) < p.hoverMax)) {
        this._tbtnSet('jump', p.hovering ? 'held' : 'normal', { p: Math.max(0, 1 - (p.hoverT || 0) / p.hoverMax) });
      } else this._tbtnSet('jump', 'normal', null);
      // 방어 — 홀드 중 강조
      this._tbtnSet('block', p.state === 'block' ? 'held' : 'normal', null);

      // 특수기 (쿨다운 8초)
      const cdSMax = p.cdMax ? p.cdMax.special : CB.SPECIAL.cd;
      if (p.cd.special > 0) this._tbtnSet('special', 'cool', { p: p.cd.special / cdSMax, text: this._sec(p.cd.special) });
      else this._tbtnSet('special', 'ready', { p: 1 });

      // 회피 (쿨다운 0.75초)
      const cdDMax = p.cdMax ? p.cdMax.dodge : CB.DODGE.cd;
      if (p.cd.dodge > 0) this._tbtnSet('dodge', 'cool', { p: p.cd.dodge / cdDMax, text: this._sec(p.cd.dodge) });
      else this._tbtnSet('dodge', 'ready', { p: 1 });

      // 궁극기 — 게이지 충전 % → 100%에서 사거리 밖이면 '접근', 사거리 안이면 Ready
      if (!uFull) this._tbtnSet('ultimate', 'charging', { p: gauge / CB.ULT_MAX, text: Math.floor(gauge) + '%' });
      else if (!inUltRange) this._tbtnSet('ultimate', 'far', { p: 1, text: '접근' });
      else this._tbtnSet('ultimate', 'ready', { p: 1 });

      // 3v3 전용 — 교체 / 지원
      if (battle.mode === '3v3') {
        if (!mate) {
          this._tbtnSet('swap', 'idle', { text: '단독' });
          this._tbtnSet('assist', 'idle', { text: '단독' });
        } else {
          if (team.swapCd > 0) this._tbtnSet('swap', 'cool', { p: team.swapCd / CB.TAG.SWAP_CD_F, text: this._sec(team.swapCd) });
          else this._tbtnSet('swap', 'ready', { p: 1 });
          if (team.assistCd > 0) this._tbtnSet('assist', 'cool', { p: team.assistCd / CB.TAG.ASSIST_CD_F, text: this._sec(team.assistCd) });
          else if (p.comboWindow <= 0) this._tbtnSet('assist', 'wait', { text: '적중 후' });
          else this._tbtnSet('assist', 'ready', { p: 1 });
        }
      }
    },
    // 사용 불가(쿨타임·게이지·조건) 버튼을 눌렀을 때 — 흔들림 + 이유 토스트
    touchDenied: function (name, btn) {
      if (!btn) return;
      // 원거리 과열 잠금 중 공격/강타 탭 → 이유 안내
      if (name === 'light' || name === 'heavy') {
        const bb = FH.Game && FH.Game.battle; const pp = bb && bb.playerActive();
        if (pp && pp.hero.style === 'ranged' && pp.overheatF > 0) {
          const now0 = (global.performance && performance.now) ? performance.now() : Date.now();
          if (now0 - (this._denyToastT || 0) >= 450) { this._denyToastT = now0; this.toast('과열! ' + (pp.overheatF / 60).toFixed(1) + '초 후 발사'); }
          btn.classList.remove('denied'); void btn.offsetWidth; btn.classList.add('denied');
        }
        return;
      }
      const st = btn.dataset.state || '';
      if (st !== 'cool' && st !== 'charging' && st !== 'far' && st !== 'wait' && st !== 'idle') return;
      btn.classList.remove('denied'); void btn.offsetWidth; btn.classList.add('denied');
      clearTimeout(btn._denyT); btn._denyT = setTimeout(function () { btn.classList.remove('denied'); }, 300);
      const now = (global.performance && performance.now) ? performance.now() : Date.now();
      if (now - (this._denyToastT || 0) < 450) return;
      this._denyToastT = now;
      const b = FH.Game && FH.Game.battle;
      if (!b) return;
      const p = b.playerActive(), team = b.teams.player;
      const CB = D.COMBAT;
      if (!p || !team) return;
      let msg = '';
      if (name === 'special') msg = '특수기 재사용 ' + (p.cd.special / 60).toFixed(1) + '초';
      else if (name === 'dodge') msg = '회피 재사용 ' + (p.cd.dodge / 60).toFixed(1) + '초';
      else if (name === 'ultimate') {
        if (p.gauge < CB.ULT_MAX) msg = '궁극기 게이지 ' + Math.floor(p.gauge) + '% — 공격 적중으로 충전';
        else msg = '궁극기 사거리 밖 — 상대에게 더 접근!';
      }
      else if (name === 'swap') msg = '교체 재사용 ' + (team.swapCd / 60).toFixed(1) + '초';
      else if (name === 'assist') {
        if (team.assistCd > 0) msg = '지원 재사용 ' + (team.assistCd / 60).toFixed(1) + '초';
        else msg = '지원은 공격 적중 직후 0.5초 안에!';
      }
      if (msg) this.toast(msg);
    },

    /* ---------- 연출 ---------- */
    banner: function (text, sub, cls) {
      const el = $('announce');
      el.textContent = text;
      el.className = ''; el.classList.add('show'); if (cls) el.classList.add(cls);
      // 재애니메이션
      void el.offsetWidth;
    },
    comboPop: function () {
      const el = $('hudCombo'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    },
    damagePopup: function (dmg, x, y, z, opts, camera) {
      opts = opts || {};
      let sx = window.innerWidth / 2, sy = window.innerHeight * 0.4;
      try {
        const v = new global.THREE.Vector3(x, y + 0.6, z).project(camera);
        sx = (v.x * 0.5 + 0.5) * window.innerWidth;
        sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
      } catch (e) {}
      const d = document.createElement('div');
      d.className = 'dmg-pop' + (opts.blocked ? ' block' : '') + (opts.kind === 'heavy' ? ' heavy' : '') + (opts.kind === 'ultimate' ? ' ult' : '') + (opts.enemy ? ' enemy' : '');
      d.textContent = opts.blocked ? ('GUARD ' + dmg) : ('-' + dmg);
      d.style.left = sx + 'px'; d.style.top = sy + 'px';
      d.style.fontSize = (opts.kind === 'ultimate' ? 54 : opts.kind === 'heavy' ? 42 : opts.blocked ? 22 : 30) + 'px';
      $('popups').appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 760);
      if (opts.combo && opts.combo >= 2) {
        const c = document.createElement('div');
        c.className = 'dmg-pop combo';
        c.textContent = opts.combo + ' HIT!';
        c.style.left = (sx + 30) + 'px'; c.style.top = (sy - 26) + 'px';
        $('popups').appendChild(c);
        setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 760);
      }
    },
    ultCut: function (hero, name, kind) {
      $('ultCutHero').textContent = hero.en || hero.name;
      $('ultCutName').textContent = name;
      const el = $('ultCut');
      if (kind) el.dataset.kind = kind; else el.removeAttribute('data-kind');
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      clearTimeout(this._ultT); this._ultT = setTimeout(function () { el.classList.remove('on'); }, 1650);
    },
    flash: function () {
      const f = $('flash'); f.classList.add('on'); void f.offsetWidth;
      setTimeout(function () { f.classList.remove('on'); }, 60);
    },

    /* ---------- 결과 ---------- */
    showResult: function (res) {
      const panel = document.querySelector('.result-panel');
      panel.classList.toggle('lose', !res.win);
      $('resKicker').textContent = res.win ? 'VICTORY' : 'DEFEAT';
      $('resTitle').textContent = res.win ? 'WIN' : 'LOSE';
      const ph = D.HERO_MAP[res.heroId] || D.HEROES[0];
      const eh = D.HERO_MAP[res.opponentId] || D.HERO_MAP[res.winnerHero] || (res.winnerSide === 'player' ? ph : (D.HERO_MAP[res.team[1]] || D.HEROES[1]));
      $('resVs').innerHTML =
        '<div class="rv"><img src="./' + ph.portrait + '" alt=""><b>' + ph.name + '</b></div>' +
        '<div class="vs-x">VS</div>' +
        '<div class="rv"><img src="./' + eh.portrait + '" alt=""><b>' + eh.name + '</b></div>';
      const fmt = function (v) { return v === undefined ? '-' : v; };
      $('resStats').innerHTML =
        '<div class="rs"><span>TIME</span><b>' + fmt(res.time) + 's</b></div>' +
        '<div class="rs"><span>MAX COMBO</span><b>' + fmt(res.bestCombo) + '</b></div>' +
        '<div class="rs"><span>DAMAGE</span><b>' + fmt(res.damageDealt) + '</b></div>' +
        '<div class="rs"><span>ROUNDS</span><b>' + res.roundsWon + ' : ' + res.roundsLost + '</b></div>';
      this.show('scr-result');
    },

    /* ---------- 스테이지 영역 (3D 프리뷰 정렬용) ---------- */
    stageInfo: function (which) {
      const el = which === 'collection' ? $('colStage') : $('selectStage');
      const r = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
    },
    stageCenter: function (which) {
      const i = this.stageInfo(which);
      return { x: i.cx, y: i.cy };
    }
  };

  FH.Input = Input;
  FH.UI = UI;
})(window);
