/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — BATTLE (실제 3D 전투 판정·프레임 시뮬레이션)
 *  - 60fps 고정 스텝: 선딜/판정/후딜 프레임, 히트스톱, 히트스턴, 콤보 보정
 *  - 거리·전방 각도·높이 기반 히트 판정 (근접 콘·투사체·빔·AoE·돌진)
 *  - 방어(80% 경감)·회피 무적 프레임(12F)·넉백/다운/기상 무적(30F)
 *  - 궁극기 게이지 100% → 카메라 줌인 시네마틱 → 캐릭터별 고유 연출 → 넉백
 *  - MODE A 1v1 (3라운드/단판) · MODE B 3v3 태그 (교체·연계·벤치 회복)
 *  - TRAINING (더미 무한 HP·플레이어 무적·게이지 자동)
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const T = global.THREE;
  const C = FH.DATA.COMBAT;
  const ULT_GAIN = C.ULT_GAIN;

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function lerpAngle(a, b, k) { return a + angleDiff(b, a) * k; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function guardCostFor(move) {
    const B = C.BLOCK;
    const tbl = move.ranged ? B.costRanged : B.costMelee;
    let c = tbl[move.kind] !== undefined ? tbl[move.kind] : tbl.special;
    if (move.assist) c = Math.round(c * 0.5);
    if (move.guardPierce) c *= B.pierceCostMult;
    return c;
  }

  function makeBoltMesh(color, radius) {
    const g = new T.Group();
    const core = new T.Mesh(new T.SphereGeometry(radius, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff }));
    const halo = new T.Mesh(new T.SphereGeometry(radius * 1.75, 12, 10), new T.MeshBasicMaterial({ color: new T.Color(color), transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }));
    g.add(core); g.add(halo);
    return g;
  }

  /* =================================================================
   * Battle
   * ================================================================= */
  function Battle(opts) {
    opts = opts || {};
    this.mode = opts.mode || '1v1';           // '1v1' | '3v3' | 'training'
    this.arenaId = opts.arenaId || 'neo';
    this.difficulty = opts.difficulty || 'NORMAL';
    this.roundsConfig = this.mode === '1v1' ? (opts.rounds || 3) : 1;
    this.neededWins = Math.ceil(this.roundsConfig / 2);
    this.quality = opts.quality || 'HIGH';
    this.shadows = opts.shadows !== false;
    this.onEvent = opts.onEvent || function () {};
    this.playerSide = 'player';

    this.scene = new T.Scene();
    this.arena = FH.Arena.build(this.arenaId, { shadows: this.shadows, shadowSize: this.quality === 'HIGH' ? 1024 : 512 });
    this.scene.add(this.arena.group);
    this.scene.fog = new T.FogExp2(this.arena.def.fog, this.arena.defaultFog.density);
    this.scene.background = new T.Color(this.arena.def.sky);
    // v2: 금속·바닥 반사광용 경량 환경 큐브맵
    try { if (FH.Arena && FH.Arena.getEnvMap) { const em = FH.Arena.getEnvMap(); if (em) { this.scene.environment = em; if ('environmentIntensity' in this.scene) this.scene.environmentIntensity = 0.42; } } } catch (e) {}
    // 파이터 가독성용 필 라이트 (카메라 쪽에서 비추는 중성광 + 앰비언트)
    const fill = new T.DirectionalLight(0xffffff, 1.25); fill.position.set(-4, 9, -10); this.scene.add(fill);
    const fill2 = new T.DirectionalLight(0xdfeaff, 0.65); fill2.position.set(5, 6, 7); this.scene.add(fill2);
    this.scene.add(new T.AmbientLight(0x9fb4e0, 0.32));

    this.camera = new T.PerspectiveCamera(56, opts.aspect || (16 / 9), 0.1, 220);
    this.fx = new FH.FX(this.scene);
    this.fx.camera = this.camera;
    this.cam = new FH.BattleCamera(this.camera);

    this.frame = 0; this.time = 0;
    this.timeAcc = 0; this.timeScale = 1; this.slowmoT = 0;
    this.hitstopF = 0;
    this.state = 'intro'; // intro | fight | ko | matchEnd
    this.introF = 0; this.koF = 0; this.endF = 0;
    this.round = 1;
    this.roundTimeF = C.ROUND_TIME * 60;
    this.matchTime = 0;
    this.projectiles = [];
    this.assists = [];
    this.fields = [];
    this.koLoser = null;
    this.matchWinner = null;
    this.resultSent = false;
    this.result = null;
    this.bestCombo = 0;
    this.damageDealt = 0;
    this.roundsDraw = 0;

    this.input = { mx: 0, mz: 0, jump: false, jumpHold: false, block: false, light: false, heavy: false, special: false, dodge: false, ultimate: false, assist: false, swap: -1 };
    // 인풋 버퍼: 중립·공격 중 11F(약 180ms) — 모션 끝무렵에 눌러도 다음 가능한 프레임에 즉시 발동
    // 피격·넉백·다운·기상으로 조작이 잠긴 동안 들어온 선입력(공격/강타/특수/회피/궁극)은 경직 해제 프레임까지 유지(최대 75F≈1.25초)
    this.BUFFER_F = 11;
    this.BUFFER_LOCK_F = 75;
    this._bufHoldF = 0;
    this.buf = { jump: 0, light: 0, heavy: 0, special: 0, dodge: 0, ultimate: 0, assist: 0 };
    this.bufSwap = -1; this.bufSwapF = 0;
    this.bufferedFired = 0;

    this.teams = {
      player: this._makeTeam('player', opts.playerTeam || ['mymanman'], false),
      cpu: this._makeTeam('cpu', opts.cpuTeam || ['captain'], true)
    };

    this._placeInitial();
    this._syncCameraSnap();
    this._emitBgm();
    this._introStart();

    if (this.quality === 'HIGH') {
      this.teams.player.members.forEach(function (m) { m.rig.setOutline(true); });
      this.teams.cpu.members.forEach(function (m) { m.rig.setOutline(true); });
    }
  }

  Battle.prototype._emit = function (ev) { try { this.onEvent(ev); } catch (e) {} };

  Battle.prototype._makeTeam = function (side, ids, isCpu) {
    const team = { side: side, isCpu: isCpu, members: [], active: 0, roundsWon: 0, swapCd: 0, assistCd: 0 };
    for (let i = 0; i < ids.length; i++) {
      const hero = FH.DATA.HERO_MAP[ids[i]] || FH.DATA.HEROES[0];
      const rig = new FH.Rig(hero, { isPlayer: side === 'player' });
      this.scene.add(rig.group);
      const m = {
        hero: hero, side: side, index: i, isCpu: isCpu, rig: rig,
        stats: hero.stats, maxHp: hero.stats.hp, hp: hero.stats.hp, alive: true,
        gauge: 0, pos: new T.Vector3(0, 0, 0), vel: new T.Vector3(0, 0, 0),
        guard: C.BLOCK.guardMax * (hero.trait.key === 'shield' ? 1.2 : 1),
        guardMax: C.BLOCK.guardMax * (hero.trait.key === 'shield' ? 1.2 : 1),
        heat: 0, heatCoolF: 0, overheatF: 0, slowF: 0, slowAmt: 0, slowSkip: 0,
        bleedF: 0, bleedDps: 0, bleedTickF: 0, bleedBy: null,
        counterF: 0, atkBonus: 0, cancelF: 0, airJumps: hero.trait.key === 'doubleJump' ? 1 : 0,
        hoverClass: hero.hoverClass || 'glide', hoverT: 0, hovering: false,
        hoverMax: ((C.HOVER && C.HOVER[hero.hoverClass || 'glide']) || C.HOVER.glide).max,
        superChargeCd: 0, wardCd: 0, wardF: 0,
        mvx: 0, mvz: 0, y: 0, vy: 0, grounded: true, facing: 0,
        state: 'idle', stateF: 0, move: null, hasHit: false, attackSerial: 0,
        cd: { special: 0, dodge: 0 },
        cdMax: { special: hero.specialCd || C.SPECIAL.cd, dodge: Math.round(C.DODGE.cd * (hero.trait.key === 'webBind' ? 0.7 : 1)) },
        invuln: 0, hitstunF: 0, knockF: 0,
        pendingKO: false, blockstun: 0, recoverF: 0,
        comboCount: 0, comboWindow: 0,
        dodgeDirX: 0, dodgeDirZ: 0,
        animPhase: 0, benchTimer: 0, benchStartHp: hero.stats.hp, benchRegen: 0,
        ai: isCpu ? FH.AI.createAI(this.difficulty) : null,
        assisting: false, wasActive: i === 0
      };
      team.members.push(m);
    }
    return team;
  };

  Battle.prototype.activeOf = function (side) {
    const t = this.teams[side];
    return t.members[t.active] || null;
  };
  Battle.prototype.playerActive = function () { return this.activeOf('player'); };
  Battle.prototype.enemyActive = function (side) { return this.activeOf(side === 'player' ? 'cpu' : 'player'); };
  Battle.prototype.enemyActives = function (side) {
    const e = this.enemyActive(side);
    return e && e.alive ? [e] : [];
  };
  Battle.prototype.aliveCount = function (team) {
    let n = 0;
    for (let i = 0; i < team.members.length; i++) if (team.members[i].alive) n++;
    return n;
  };
  Battle.prototype.isLastSurvivor = function (m) {
    if (this.mode !== '3v3') return false;
    return this.aliveCount(this.teams[m.side]) === 1 && m.alive;
  };

  /* ---------------- 초기 배치 / 라운드 ---------------- */
  Battle.prototype._placeInitial = function () {
    /* [Phase 2 근접 개편] 초기 교전 거리: 1v1 5.0m → 3.8m · 3v3 5.4m → 4.2m (씽·헐크 같은 근접 파워형이 바로 붙어서 싸울 수 있게) */
    const sep = this.mode === '1v1' ? 1.9 : 2.1;
    ['player', 'cpu'].forEach(function (side) {
      const team = this.teams[side];
      team.members.forEach(function (m, i) {
        m.rig.group.visible = (i === team.active);
      });
      const a = team.members[team.active];
      if (!a) return;
      a.pos.set(0, 0, side === 'player' ? -sep : sep);
      a.facing = side === 'player' ? 0 : Math.PI;
      a.y = 0; a.vy = 0; a.grounded = true; a.vel.set(0, 0, 0); a.mvx = 0; a.mvz = 0;
      a.rig.group.position.set(a.pos.x, 0, a.pos.z);
      a.rig.group.rotation.y = a.facing;
    }, this);
  };
  Battle.prototype._resetRound = function () {
    this.roundTimeF = C.ROUND_TIME * 60;
    this._clearBuffer();
    this.hitstopF = 0; this.slowmoT = 0; this.timeScale = 1;
    this.projectiles.forEach(function (p) { p.dead = true; });
    this.assists.forEach(function (a) { a.done = true; });
    this.fields.length = 0;
    ['player', 'cpu'].forEach(function (side) {
      const team = this.teams[side];
      team.swapCd = 0; team.assistCd = 0;
      if (this.mode === '1v1') {
        const a = team.members[team.active];
        if (a) { a.hp = a.maxHp; a.alive = true; a.gauge = Math.max(a.gauge, 20); }
      }
      team.members.forEach(function (m) {
        m.vel.set(0, 0, 0); m.mvx = 0; m.mvz = 0; m.y = 0; m.vy = 0; m.grounded = true;
        m.state = 'idle'; m.stateF = 0; m.move = null; m.hitstunF = 0; m.knockF = 0;
        m.invuln = 0; m.pendingKO = false; m.comboCount = 0; m.comboWindow = 0; m.blockstun = 0; m.recoverF = 0;
        m.assisting = false;
        m.guard = m.guardMax; m.heat = 0; m.heatCoolF = 0; m.overheatF = 0; m.slowF = 0; m.slowAmt = 0; m.slowSkip = 0;
        m.bleedF = 0; m.bleedDps = 0; m.bleedTickF = 0; m.bleedBy = null; m.counterF = 0; m.atkBonus = 0;
        m.cancelF = 0; m.airJumps = m.hero.trait.key === 'doubleJump' ? 1 : 0; m.superChargeCd = 0; m.wardCd = 0; m.wardF = 0;
        m.hoverT = 0; m.hovering = false;
        if (m.alive) { m.rig.setState('idle'); }
        m.rig.tilt.position.y = 0; m.rig.tilt.rotation.x = 0; m.rig.tilt.rotation.z = 0;
        m.rig.group.visible = (m !== team.members[team.active]) ? false : m.alive;
      });
      const act = team.members[team.active];
      if (act) {
        act.pos.set(0, 0, side === 'player' ? -1.9 : 1.9);   /* [Phase 2 근접 개편] 라운드 재배치 5.0m → 3.8m */
        act.facing = side === 'player' ? 0 : Math.PI;
        act.rig.group.position.set(act.pos.x, 0, act.pos.z);
        act.rig.group.rotation.y = act.facing;
      }
    }, this);
    this.koLoser = null; this.koF = 0;
  };

  Battle.prototype._introStart = function () {
    this.state = 'intro'; this.introF = 0;
    this._clearBuffer();
    const totalRounds = this.roundsConfig;
    this._emit({ type: 'roundStart', round: this.round, total: totalRounds, mode: this.mode });
    this.cam.startCine('intro', 1.55, {});
    if (this.mode !== 'training') FH.Audio.announce('ready');
  };

  Battle.prototype._emitBgm = function () {
    if (this.mode === 'training') FH.Audio.playBgm('heroes_select');
    else if (this.mode === '3v3') FH.Audio.playBgm('bgm_tag_suno');
    else FH.Audio.playBgm(this.arena.def.bgm || 'bgm_fight_suno');
  };

  Battle.prototype._syncCameraSnap = function () {
    this.cam.reset();
    this.cam.update(1 / 60, this);
    this.cam.cur.copy(this.cam._p); this.cam.look.copy(this.cam._l); this.cam.started = true;
    this.cam.update(1 / 60, this);
  };

  /* ---------------- 외부 입력 ---------------- */
  Battle.prototype.setInput = function (inp) {
    const cur = this.input;
    cur.mx = inp.mx || 0; cur.mz = inp.mz || 0;
    cur.block = !!inp.block;
    const B = this.BUFFER_F;
    if (inp.jump) { cur.jump = true; this.buf.jump = B; }
    cur.jumpHold = !!inp.jumpHold;
    if (inp.light) { cur.light = true; this.buf.light = B; }
    if (inp.heavy) { cur.heavy = true; this.buf.heavy = B; }
    if (inp.special) { cur.special = true; this.buf.special = B; }
    if (inp.dodge) { cur.dodge = true; this.buf.dodge = B; }
    if (inp.ultimate) { cur.ultimate = true; this.buf.ultimate = B; }
    if (inp.assist) { cur.assist = true; this.buf.assist = B; }
    if (inp.swap !== undefined && inp.swap >= 0) { cur.swap = inp.swap; this.bufSwap = inp.swap; this.bufSwapF = B; }
  };
  Battle.prototype._clearBuffer = function () {
    const b = this.buf;
    b.jump = b.light = b.heavy = b.special = b.dodge = b.ultimate = b.assist = 0;
    this.bufSwap = -1; this.bufSwapF = 0;
    this._bufHoldF = 0;
  };
  // 조작이 잠긴 경직 상태(피격·넉백·다운·기상·가드 브레이크) — 이 동안 들어온 선입력은 해제 프레임까지 버퍼에 유지
  Battle.prototype._bufferLocked = function (m) {
    return !!m && (m.state === 'hit' || m.state === 'knockback' || m.state === 'knockdown' || m.state === 'getup' || m.state === 'guardBreak');
  };
  Battle.prototype._hasBuffered = function () {
    const b = this.buf;
    return b.jump > 0 || b.light > 0 || b.heavy > 0 || b.special > 0 || b.dodge > 0 || b.ultimate > 0 || b.assist > 0 || this.bufSwapF > 0;
  };
  // 고정 스텝당 1F씩 감쇠 (히트스톱 중에는 감쇠하지 않음)
  Battle.prototype._tickBuffer = function () {
    const b = this.buf;
    if (!this._hasBuffered()) { this._bufHoldF = 0; return; }
    if (this._bufferLocked(this.playerActive())) {
      // 경직 중 선입력은 감쇠를 보류해 경직이 풀리는 프레임에 바로 발동. 단 무한정 쌓이지 않게 최대 BUFFER_LOCK_F까지만 유지
      if (this._bufHoldF < this.BUFFER_LOCK_F) { this._bufHoldF++; return; }
    } else {
      this._bufHoldF = 0;
    }
    if (b.jump > 0) b.jump--;
    if (b.light > 0) b.light--;
    if (b.heavy > 0) b.heavy--;
    if (b.special > 0) b.special--;
    if (b.dodge > 0) b.dodge--;
    if (b.ultimate > 0) b.ultimate--;
    if (b.assist > 0) b.assist--;
    if (this.bufSwapF > 0) this.bufSwapF--;
  };
  Battle.prototype._consumeInput = function () {
    const c = this.input, b = this.buf;
    const out = {
      mx: c.mx, mz: c.mz, block: c.block,
      jump: c.jump || b.jump > 0, jumpHold: !!c.jumpHold, light: c.light || b.light > 0, heavy: c.heavy || b.heavy > 0,
      special: c.special || b.special > 0, dodge: c.dodge || b.dodge > 0, ultimate: c.ultimate || b.ultimate > 0,
      assist: c.assist || b.assist > 0,
      swap: c.swap >= 0 ? c.swap : (this.bufSwapF > 0 ? this.bufSwap : -1)
    };
    c.jump = c.light = c.heavy = c.special = c.dodge = c.ultimate = c.assist = false; c.swap = -1;
    return out;
  };
  Battle.prototype.camInput = function (dx, dy) { this.cam.orbit(dx, dy); };
  Battle.prototype.zoomInput = function (d) { this.cam.zoomBy(d); };

  /* ---------------- 메인 업데이트 (매 rAF) ---------------- */
  Battle.prototype.update = function (dtReal) {
    dtReal = Math.min(0.05, dtReal);
    this.time += dtReal;
    if (this.slowmoT > 0) { this.slowmoT -= dtReal; this.timeScale = 0.32; } else this.timeScale = 1;
    if (this._paused) { this.cam.update(dtReal, this); return; }
    this.timeAcc += dtReal * this.timeScale;
    let steps = 0;
    while (this.timeAcc >= 1 / 60 && steps < 4) { this.step(); this.timeAcc -= 1 / 60; steps++; }
    if (steps === 4) this.timeAcc = 0;
    // 비주얼은 실제 시간으로 (히트스톱 중에도 카메라 셰이크·이펙트는 계속)
    this.fx.update(dtReal);
    this.arena.update(dtReal, this.time);
    this.cam.update(dtReal, this);
  };

  Battle.prototype.pause = function (on) { this._paused = !!on; };

  /* ---------------- 고정 60fps 스텝 ---------------- */
  Battle.prototype.step = function () {
    this.frame++;
    const dt = 1 / 60;

    if (this.state === 'intro') {
      this.introF++;
      if (this.mode === 'training') {
        if (this.introF === 20) this._emit({ type: 'banner', text: 'TRAINING', sub: '무한 체력 · 자유 연습', cls: 'go' });
        if (this.introF >= 45) { this.state = 'fight'; this._emit({ type: 'roundStart', round: 1, total: 1, mode: 'training' }); }
      } else {
        if (this.introF === 40) {
          let txt = 'ROUND ' + this.round, ann = 'round' + this.round;
          let isFinal = this.round === this.roundsConfig && this.roundsConfig > 1;
          if (this.round >= 3 && this.roundsConfig === 3) { txt = 'FINAL ROUND'; isFinal = true; }
          if (this.roundsConfig === 1) { txt = 'SINGLE BATTLE'; ann = 'round1'; isFinal = false; }
          else if (isFinal) ann = 'final';
          this._emit({ type: 'banner', text: txt, sub: this.arena.def.name, cls: 'round' });
          FH.Audio.announce(ann);
        }
        if (this.introF === 104) {
          this.state = 'fight'; this.roundTimeF = C.ROUND_TIME * 60;
          this._emit({ type: 'banner', text: 'FIGHT!', sub: '', cls: 'go' });
          FH.Audio.announce('fight'); FH.Audio.sfx('bell');
        }
      }
      this._updateRigsOnly(dt);
      return;
    }

    if (this.state === 'ko') {
      this.koF++;
      // KO된 파이터 물리만 진행
      const loser = this.koLoser;
      if (loser) this._physicsOnly(loser, dt);
      this._updateRigsOnly(dt);
      if (this.koF >= 120 && !this._koProcessed) {
        this._koProcessed = true;
        this._processKO(loser);
      }
      return;
    }

    if (this.state === 'matchEnd') {
      this.endF++;
      this._updateRigsOnly(dt);
      if (this.endF >= 70 && !this.resultSent) {
        this.resultSent = true;
        this._emit({ type: 'matchEnd', result: this.result });
      }
      return;
    }

    // === state === 'fight' ===
    if (this.hitstopF > 0) { this.hitstopF--; this._updateRigsStill(); return; }
    this.matchTime += dt;
    this._tickBuffer();

    // 라운드 타이머
    if (this.mode !== 'training') {
      this.roundTimeF--;
      if (this.roundTimeF <= 0) { this._timeUp(); return; }
    } else {
      const p = this.playerActive();
      if (p) p.gauge = C.ULT_MAX; // 트레이닝: 게이지 자동 MAX
    }

    // 팀 쿨다운
    ['player', 'cpu'].forEach(function (side) {
      const t = this.teams[side];
      if (t.swapCd > 0) t.swapCd--;
      if (t.assistCd > 0) t.assistCd--;
      // 벤치 회복 (3초 대기 후 초당 최대 HP 1%, 상한 20%)
      if (this.mode === '3v3') {
        const aliveN = this.aliveCount(t);
        t.members.forEach(function (m, i) {
          if (i === t.active || !m.alive || m.assisting) return;
          if (aliveN <= 1) { m.benchTimer = 0; return; }
          m.benchTimer++;
          if (m.benchTimer > C.TAG.BENCH_REGEN_DELAY_F) {
            const cap = Math.min(m.maxHp, m.benchStartHp + m.maxHp * C.TAG.BENCH_REGEN_CAP);
            if (m.hp < cap) {
              m.hp = Math.min(cap, m.hp + m.maxHp * C.TAG.BENCH_REGEN_PER_SEC * dt);
            }
          }
        });
      }
    }, this);

    // 파이터 입력·AI
    ['player', 'cpu'].forEach(function (side) {
      const team = this.teams[side];
      const m = team.members[team.active];
      if (!m || !m.alive || m.assisting) return;
      let inp;
      if (side === 'player') inp = this._consumeInput();
      else inp = FH.AI.think(this, m);
      if (inp.swap >= 0) this.trySwap(side, inp.swap);
      if (inp.assist) this.tryAssist(side);
      this.updateFighter(m, inp, dt);
    }, this);

    this._updateAssists(dt);
    this._updateProjectiles(dt);
    this._updateFields(dt);
    this._updateDots(dt);
    this._separate();
    this._updateRigsOnly(dt);

    // 궁극기 게이지 자연 충전
    if (this.mode !== 'training') {
      ['player', 'cpu'].forEach(function (side) {
        const m = this.activeOf(side);
        if (m && m.alive) {
          const before = m.gauge;
          m.gauge = Math.min(C.ULT_MAX, m.gauge + ULT_GAIN.passivePerSec * dt);
          if (before < C.ULT_MAX && m.gauge >= C.ULT_MAX && side === 'player') { FH.Audio.sfx('gauge'); this._emit({ type: 'gaugeFull', side: side }); }
        }
      }, this);
    }
  };

  /* ---------------- Fighter 상태 머신 ---------------- */
  Battle.prototype.updateFighter = function (m, inp, dt) {
    if (m.cd.special > 0) m.cd.special--;
    if (m.cd.dodge > 0) m.cd.dodge--;
    if (m.invuln > 0) m.invuln--;
    if (m.comboWindow > 0) m.comboWindow--;
    if (m.recoverF > 0) m.recoverF--;
    if (m.blockstun > 0) m.blockstun--;
    if (m.counterF > 0) m.counterF--;
    if (m.cancelF > 0) m.cancelF--;
    if (m.slowF > 0) m.slowF--;
    if (m.superChargeCd > 0) m.superChargeCd--;
    if (m.overheatF > 0) {
      m.overheatF--;
      if (m.overheatF === 0) this._emit({ type: 'cooled', side: m.side });
    } else if (m.heat > 0) {
      m.heatCoolF++;
      if (m.heatCoolF >= C.HEAT.coolF) { m.heatCoolF = 0; m.heat = Math.max(0, m.heat - 1); }
    }
    // 가드 게이지 회복 (방어 중·가드 브레이크 중에는 회복하지 않음)
    if (m.guard < m.guardMax && m.state !== 'block' && m.state !== 'guardBreak') {
      m.guard = Math.min(m.guardMax, m.guard + C.BLOCK.regenPerSec * dt);
    }
    // 고유 패시브
    if (m.alive) {
      if (m.hero.trait.key === 'bleed' && m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.004 * dt);
      if (m.hero.trait.key === 'psionicWard') {
        if (m.wardF > 0) m.wardF--;
        if (m.wardCd > 0) m.wardCd--;
        else if (this._hasEnemyProjectileNear(m, 3.0)) { this._psionicWard(m); m.wardCd = 600; m.wardF = 60; }
      }
    }
    if (m.state === 'hit' || m.state === 'knockback' || m.state === 'knockdown' || m.state === 'getup' || m.state === 'victory' || m.state === 'defeat' || m.state === 'tagIn' || m.state === 'guardBreak') {
      m.stateF++;
      // 외부 속도 적용
      m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt;
      m.vel.multiplyScalar(Math.exp(-7 * dt));
      let freed = false;
      if (m.state === 'hit') {
        // 피격 공중 체공 중에도 중력 적용(허공 정지 방지)
        if (!m.grounded) { m.vy -= C.JUMP.gravity * dt; m.y += m.vy * dt; if (m.y <= 0) { m.y = 0; m.vy = 0; m.grounded = true; } }
        if (m.stateF >= m.hitstunF) { m.state = 'idle'; m.stateF = 0; freed = true; }
      } else if (m.state === 'knockback') {
        m.vy -= 19 * dt; m.y += m.vy * dt;
        if (m.y <= 0) { m.y = 0; m.grounded = true; }
        if (m.stateF >= m.knockF) {
          m.vel.set(0, 0, 0);
          if (m.pendingKO) { m.state = 'ko'; m.stateF = 0; m.y = 0; m.grounded = true; }
          else { m.state = 'knockdown'; m.stateF = 0; }
        }
      } else if (m.state === 'knockdown') {
        if (m.stateF >= 26) {
          m.state = 'getup'; m.stateF = 0; m.invuln = C.GETUP_INVULN_F;
        }
      } else if (m.state === 'getup') {
        if (m.stateF >= 26) { m.state = 'idle'; m.stateF = 0; freed = true; }
      } else if (m.state === 'tagIn') {
        if (m.stateF >= 24) { m.state = 'idle'; m.stateF = 0; freed = true; }
      } else if (m.state === 'guardBreak') {
        if (m.stateF >= C.BLOCK.guardBreakF) { m.guard = m.guardMax * C.BLOCK.guardBreakRecover; m.state = 'idle'; m.stateF = 0; freed = true; }
      }
      this._clampPos(m);
      // 경직이 끝난 바로 그 프레임에 버퍼된 입력이 있으면 즉시 발동
      if (freed) this._neutralUpdate(m, inp, dt);
      return;
    }

    // 공격 상태
    if (m.state === 'light' || m.state === 'heavy' || m.state === 'special' || m.state === 'ultimate') {
      m.stateF++;
      if (m.slowF > 0) { m.slowSkip = (m.slowSkip || 0) + 1; if (m.slowSkip % 4 === 0) m.stateF--; } // 시간 감속: 공격속도 -25%
      const move = m.move;
      // 공중 물리
      if (!m.grounded) {
        m.vy -= 19 * dt; m.y += m.vy * dt;
        if (m.y <= 0) { m.y = 0; m.vy = 0; m.grounded = true; }
      }
      // [Phase 2 근접 개편] ① 근접 기본기 '스텝인' — 시작 프레임에 상대가 판정 거리 밖이면 전방으로 파고든다(약 0.45m / 강 0.85m)
      if (move.type === 'melee' && m.hero.style === 'melee' && m.grounded && m.stateF <= move.startup) {
        const tIn = this.enemyActive(m.side);
        if (tIn && tIn.alive) {
          const ddx = tIn.pos.x - m.pos.x, ddz = tIn.pos.z - m.pos.z, dd = Math.hypot(ddx, ddz) || 1;
          const fxx = Math.sin(m.facing), fzz = Math.cos(m.facing);
          const stepCap = move.kind === 'heavy' ? 0.85 : 0.45;
          const used = move._stepIn || 0;
          if ((ddx / dd) * fxx + (ddz / dd) * fzz > 0.35 && dd > 0.95 && dd < move.range + stepCap + 0.6 && used < stepCap) {
            const st = Math.min(dd - 0.95, stepCap - used, 7.0 * dt);
            if (st > 0) { m.pos.x += (ddx / dd) * st; m.pos.z += (ddz / dd) * st; move._stepIn = used + st; if (m.stateF <= 1) this.fx.afterimage(m.pos, m.hero.colors.glow, 0.16); }
          }
        }
      }
      // [Phase 2 근접 개편] ② 근접 돌진 특수기 시작 프레임 유도 보정 — 상대 방향으로 빠르게 선회해 빗나가지 않게
      if (move.type === 'dash' && m.state === 'special' && m.stateF < move.startup) {
        const tIn2 = this.enemyActive(m.side);
        if (tIn2 && tIn2.alive) {
          const want2 = Math.atan2(tIn2.pos.x - m.pos.x, tIn2.pos.z - m.pos.z);
          m.facing = lerpAngle(m.facing, want2, 1 - Math.exp(-12 * dt));
        }
      }
      // 돌진형: active 구간에 전진 (특수기·비관통은 적중 즉시 정지 → 맞힌 자리에서 바로 붙어 이어 치기)
      if (move.type === 'dash' && m.stateF >= move.startup && m.stateF < move.startup + move.active && !(m.hasHit && !move.pierce && move.kind !== 'ultimate' && m.hero.style === 'melee')) {
        const fx_ = Math.sin(m.facing), fz_ = Math.cos(m.facing);
        m.pos.x += fx_ * move.dashSpeed * dt; m.pos.z += fz_ * move.dashSpeed * dt;
        m.dashTrail = (m.dashTrail || 0) + 1;
        if (m.dashTrail % 4 === 0) this.fx.afterimage(m.pos, m.hero.colors.glow, 0.25);
        if (move.kind === 'ultimate' && m.dashTrail % 2 === 0) {
          const ucol = move.ultColor || m.hero.colors.glow;
          this.fx.pulse(new T.Vector3(m.pos.x, m.y + 0.9, m.pos.z), ucol, 0.85, 0.22);
        }
        // 토르초 '화염 대시': 대시 경로에 1.5초 잔불 장판
        if (m.hero.trait.key === 'flameDash' && m.state === 'special' && m.dashTrail % 3 === 0) {
          this.fields.push({ x: m.pos.x, z: m.pos.z, radius: 1.2, life: 1.5, atk: m.stats.atk, side: m.side, owner: m, tickF: 0 });
          this.fx.groundRing(new T.Vector3(m.pos.x, 0.02, m.pos.z), m.hero.colors.main, 1.2, 0.35);
        }
      }
      // 판정
      if (m.stateF === move.startup) this._fireMove(m, move);
      if (move.barrage) {
        // 연속 난타: active 구간에서 hitGapF 간격으로 barrage(타격 수)회 다중 타격
        if (m.stateF >= move.startup && m.stateF < move.startup + move.active && m.stateF >= (move._nextTick || 0)) {
          this._barrageTick(m, move);
          move._nextTick = m.stateF + move.hitGapF;
        }
      } else if (move.type === 'melee' || move.type === 'dash' || move.type === 'beam') {
        if (m.stateF >= move.startup && m.stateF < move.startup + move.active && !m.hasHit) this._meleeCheck(m, move);
      }
      // 미스터 판타스틱 '확장 리치': 기본기 판정 중 전방의 일반 투사체를 쳐서 상쇄
      if (m.hero.trait.key === 'stretch' && (m.state === 'light' || m.state === 'heavy') && m.stateF >= move.startup && m.stateF < move.startup + move.active) this._parryProjectiles(m, move);
      // 근접 약공격 히트 캔슬: 적중 후 후딜 중 입력을 즉시 받아 약→약→약 진콤보
      if (m.state === 'light' && m.hasHit && m.cancelF > 0 && m.stateF >= move.startup + move.active) {
        if (inp.special && m.cd.special <= 0) { this._startAttack(m, 'special'); return; }
        if (inp.heavy) { this._startAttack(m, 'heavy'); return; }
        if (inp.light) { this._startAttack(m, 'light'); return; }
      }
      if (m.stateF >= move.total) {
        m.state = m.grounded ? 'idle' : 'jump';
        m.stateF = 0; m.move = null; m.hasHit = false;
        this._clampPos(m);
        // 모션 마지막 프레임에 버퍼된 입력이 있으면 같은 프레임에 즉시 이어 발동
        this._neutralUpdate(m, inp, dt);
        return;
      }
      this._clampPos(m);
      return;
    }

    // 회피
    if (m.state === 'dodge') {
      m.stateF++;
      const d = C.DODGE;
      if (m.stateF === d.startup) m.invuln = Math.max(m.invuln, d.invuln);
      if (m.stateF > d.startup && m.stateF <= d.startup + d.invuln) {
        const sp = d.dist / (d.invuln / 60);
        m.pos.x += m.dodgeDirX * sp * dt; m.pos.z += m.dodgeDirZ * sp * dt;
        if (m.stateF % 4 === 0) this.fx.afterimage(m.pos, m.hero.colors.glow, 0.22);
      }
      if (m.stateF >= d.startup + d.invuln + d.recovery) {
        m.state = 'idle'; m.stateF = 0; m.counterF = d.counterF;
        this._clampPos(m);
        this._neutralUpdate(m, inp, dt);
        return;
      }
      this._clampPos(m);
      return;
    }

    // 방어
    if (m.state === 'block') {
      m.stateF++;
      if (!inp.block && m.blockstun <= 0) { m.state = 'idle'; m.stateF = 0; m.recoverF = C.BLOCK.release; }
      // 인비저블 우먼 '방어 이동': 방어 중 이동속도 45%로 이동
      if (m.hero.trait.key === 'guardWalk' && (inp.mx || inp.mz)) {
        const gl = Math.hypot(inp.mx, inp.mz) || 1;
        m.pos.x += (inp.mx / gl) * m.stats.spd * 0.45 * dt;
        m.pos.z += (inp.mz / gl) * m.stats.spd * 0.45 * dt;
      }
      // 밀려나는 속도
      m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt;
      m.vel.multiplyScalar(Math.exp(-10 * dt));
      this._clampPos(m);
      return;
    }

    // 중립: idle / walk / run / jump
    this._neutralUpdate(m, inp, dt);
  };

  /* 중립 입력 처리 — 공격/회피/경직 종료 프레임에서도 즉시 호출되어 버퍼 입력을 받아준다 */
  Battle.prototype._neutralUpdate = function (m, inp, dt) {
    const isPlayer = m.side === 'player';
    const enemy = this.enemyActive(m.side);
    const hero = m.hero;
    const rangedStyle = hero.style === 'ranged';
    // 점프/중력 — 공중에서 점프를 누르고 있으면(jumpHold) 비행형은 호버·수평 비행, 일반은 활공·낙하 감속 (최대 체공 시간 제한)
    const HOV = (C.HOVER && (C.HOVER[m.hoverClass] || C.HOVER.glide)) || C.HOVER.glide;
    if (!m.grounded) {
      const canHover = !!inp.jumpHold && m.hoverT < HOV.max;
      m.hovering = canHover;
      if (canHover) {
        m.hoverT += dt;
        if (m.vy > HOV.capUp) {
          m.vy -= C.JUMP.gravity * dt;                       /* 초기 도약 상승은 정상 중력으로 감속 */
        } else {
          m.vy -= C.JUMP.gravity * HOV.gravMul * dt;          /* 중력 대폭 감소 */
          if (m.vy < HOV.maxFall) m.vy = HOV.maxFall;         /* 최대 낙하 속도 제한 */
          if (HOV.sink < 0 && m.vy < HOV.sink) m.vy += (HOV.sink - m.vy) * Math.min(1, 6 * dt);  /* 호버(부양)·활공 수렴 */
        }
      } else {
        m.vy -= C.JUMP.gravity * dt;
      }
      m.y += m.vy * dt;
      if (m.y <= 0) { m.y = 0; m.vy = 0; m.grounded = true; m.hoverT = 0; m.hovering = false; m.airJumps = hero.trait.key === 'doubleJump' ? 1 : 0; if (m.state === 'jump') m.state = 'idle'; }
    } else { m.airJumps = hero.trait.key === 'doubleJump' ? 1 : 0; m.hoverT = 0; m.hovering = false; }
    // 바라보기 (락온)
    if (enemy) {
      const want = Math.atan2(enemy.pos.x - m.pos.x, enemy.pos.z - m.pos.z);
      m.facing = lerpAngle(m.facing, want, 1 - Math.exp(-14 * dt));
    }

    // 1) 방어 (지상 · 가드 게이지 보유)
    if (inp.block && m.grounded && m.guard > 0) { m.state = 'block'; m.stateF = 0; return; }
    // 2) 궁극기
    if (inp.ultimate && m.gauge >= C.ULT_MAX && enemy && m.pos.distanceTo(enemy.pos) <= C.ULT_MIN_RANGE) {
      this._startAttack(m, 'ultimate'); return;
    }
    // 3) 회피 (방향 입력대로 · 무입력 시 후방 · 회피 종료 후 21F 반격 보정)
    if (inp.dodge && m.cd.dodge <= 0 && m.recoverF <= 0) {
      let dx = inp.mx, dz = inp.mz;
      if (Math.hypot(dx, dz) < 0.2) { dx = -Math.sin(m.facing); dz = -Math.cos(m.facing); }
      const len = Math.hypot(dx, dz) || 1;
      m.dodgeDirX = dx / len; m.dodgeDirZ = dz / len;
      m.state = 'dodge'; m.stateF = 0; m.cd.dodge = m.cdMax.dodge; m.counterF = 0; m.atkBonus = 0;
      if (isPlayer) this.buf.dodge = 0;
      FH.Audio.sfx('dodge');
      return;
    }
    // 4) 공격 (원거리는 과열 잠금 중 일반 공격 불가 · 특수기는 별도 쿨타임)
    if (m.recoverF <= 0) {
      if (inp.special && m.cd.special <= 0) { this._startAttack(m, 'special'); return; }
      if (!(rangedStyle && m.overheatF > 0)) {
        if (inp.heavy) { this._startAttack(m, 'heavy'); return; }
        if (inp.light) { this._startAttack(m, 'light'); return; }
      }
    }
    // 5) 점프 (+ 아이언맨 2단 점프)
    if (inp.jump) {
      if (m.grounded) {
        m.vy = C.JUMP.vy; m.grounded = false; m.state = 'jump'; m.stateF = 0;
        m.airJumps = hero.trait.key === 'doubleJump' ? 1 : 0;
        if (isPlayer) this.buf.jump = 0;
        FH.Audio.sfx('jump');
      } else if (hero.trait.key === 'doubleJump' && m.airJumps > 0) {
        m.vy = C.JUMP.doubleVy; m.airJumps--; m.state = 'jump'; m.stateF = 0;
        this.fx.pulse(new T.Vector3(m.pos.x, m.y + 0.8, m.pos.z), hero.colors.glow, 0.7, 0.3);
        if (isPlayer) this.buf.jump = 0;
        FH.Audio.sfx('jump');
      }
    }
    // 6) 이동 (감속 · 공중 조작 60%)
    let mx = inp.mx, mz = inp.mz;
    const mag = Math.hypot(mx, mz);
    if (mag > 0.001) { mx /= Math.max(1, mag); mz /= Math.max(1, mag); }
    let spd = m.stats.spd;
    if (m.slowF > 0 && m.slowAmt > 0) spd *= (1 - m.slowAmt);
    const accel = m.grounded ? 14 : (m.hovering ? HOV.airAccel : (hero.trait.key === 'doubleJump' ? 8 : 4));
    const airK = m.grounded ? 1 : (m.hovering ? HOV.airControl : C.JUMP.airControl);
    m.mvx += (mx * spd * airK - m.mvx) * (1 - Math.exp(-accel * dt));
    m.mvz += (mz * spd * airK - m.mvz) * (1 - Math.exp(-accel * dt));
    m.pos.x += m.mvx * dt; m.pos.z += m.mvz * dt;
    // 외부 속도
    m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt;
    m.vel.multiplyScalar(Math.exp(-7 * dt));
    this._clampPos(m);
  };

  Battle.prototype._clampPos = function (m) {
    const R = this.arena.def.radius - 0.75;
    const r = Math.hypot(m.pos.x, m.pos.z);
    if (r > R) { m.pos.x *= R / r; m.pos.z *= R / r; if (m.vel) { const nx = m.pos.x / R, nz = m.pos.z / R; const d = m.vel.x * nx + m.vel.z * nz; if (d > 0) { m.vel.x -= d * nx; m.vel.z -= d * nz; } } }
  };

  /* ---------------- 공격 시작 ---------------- */
  Battle.prototype._buildMove = function (m, kind) {
    const hero = m.hero;
    const meleeStyle = hero.style === 'melee';
    const rangedStyle = !meleeStyle;
    const reach = (hero.stats.reach || 1) * (hero.trait.key === 'stretch' ? 1.35 : 1);
    const tk = hero.trait.key;
    if (kind === 'light' || kind === 'heavy') {
      if (meleeStyle) {
        const base = kind === 'light' ? C.LIGHT : C.HEAVY;
        const total = base.startup + base.active + base.recovery;
        return {
          kind: kind, type: 'melee', ranged: false, mult: base.mult,
          startup: base.startup, active: base.active, recovery: base.recovery, total: total,
          hitstun: base.hitstun, hitstop: base.hitstop, shake: base.shake, knockback: base.knockback,
          gauge: kind === 'light' ? ULT_GAIN.light : ULT_GAIN.heavy, spark: kind === 'light' ? 0.25 : 0.65,
          range: base.range * reach, angle: base.angle,
          knockdown: kind === 'heavy', launch: kind === 'heavy',
          cancelF: kind === 'light' ? base.cancelF : 0
        };
      }
      // 원거리 기본기: 느린 프레임·낮은 배율·거리 감쇠·과열
      const R = C.RANGED[kind];
      const total = R.startup + R.active + R.recovery;
      return {
        kind: kind, type: 'bolt', ranged: true, mult: R.mult,
        startup: R.startup, active: R.active, recovery: R.recovery, total: total,
        hitstun: kind === 'light' ? 14 : 20, hitstop: kind === 'light' ? 45 : 90, shake: kind === 'light' ? 0.08 : 0.20,
        knockback: kind === 'light' ? 0.35 : 1.20, gauge: R.gauge, spark: kind === 'light' ? 0.25 : 0.65,
        range: R.range, angle: 0, knockdown: kind === 'heavy', launch: kind === 'heavy',
        proj: { speed: R.speed, radius: R.radius, life: R.life, y: R.y },
        falloffStart: R.falloffStart, falloffMin: R.falloffMin, falloffMax: R.range,
        guardPierce: tk === 'focusBeam',
        explode: tk === 'explode' && kind === 'heavy'
      };
    }
    if (kind === 'special') {
      const base = C.SPECIAL;
      const total = base.startup + base.active + base.recovery;
      const sp = hero.special || {};
      const move = {
        kind: 'special', type: 'dash', ranged: rangedStyle, mult: base.mult,
        startup: base.startup, active: base.active, recovery: base.recovery, total: total,
        hitstun: base.hitstun, hitstop: base.hitstop, shake: base.shake, knockback: base.knockback,
        gauge: rangedStyle ? ULT_GAIN.specialRanged : ULT_GAIN.special, spark: 1.0,
        range: base.range, angle: base.angle, knockdown: true, launch: true, pierce: false
      };
      if (sp.kind === 'beam') {
        move.type = 'beam'; move.range = sp.range || 9.0; move.angle = 40;
        if (tk === 'pierceBeam') move.guardPierce = true;
      } else if (sp.kind === 'aoe') {
        move.type = 'aoe'; move.range = sp.radius || 3.6; move.angle = 360;
      } else if (sp.kind === 'projectile') {
        move.type = 'bolt';
        move.proj = { speed: 15, radius: 0.92, life: 0.8, y: 1.25 };
        move.range = 12; move.falloffStart = C.RANGED.proj.falloffStart; move.falloffMin = C.RANGED.proj.falloffMin; move.falloffMax = 12;
      } else {
        move.type = 'dash'; move.range = sp.range || 2.4; move.angle = sp.angle || 150;
        move.dist = sp.dist || 3.0; move.dashSpeed = move.dist / (move.active / 60);
        // 스파이더맨 '거미줄 구속': 0.7초 속박 + 끌어오기(다운 아님)
        if (tk === 'webBind') { move.knockdown = false; move.launch = false; move.hitstun = 42; move.knockback = 0.15; move.webBind = true; }
      }
      return move;
    }
    // ultimate — 영웅별 필살기 2~3종 중 랜덤 선택(직전 발동과 겹치지 않게)
    const base = C.ULTIMATE;
    const list = (FH.DATA.ultList ? FH.DATA.ultList(hero) : (hero.ultimates || [hero.ultimate || {}]));
    let ult = list[0] || hero.ultimate || {};
    if (list.length > 1) {
      const lastId = m.lastUltId;
      let pool = [];
      for (let i = 0; i < list.length; i++) { const u = list[i]; if (u && (u.id || u.name) !== lastId) pool.push(u); }
      if (!pool.length) pool = list;
      ult = pool[Math.floor(Math.random() * pool.length)];
    }
    m.lastUltId = ult.id || ult.name; m.lastUltName = ult.name || '';
    const uk = ult.kind || 'aoe';
    const ultCol = ult.color || hero.colors.glow;
    const hits = Math.max(1, Math.min(9, uk === 'barrage' ? (ult.hits || 6) : 1));
    const gap = 5;
    const actives = uk === 'barrage' ? 8 + (hits - 1) * gap : base.active;
    const total = base.startup + actives + base.recovery;
    const move = {
      kind: 'ultimate', type: 'aoe', ranged: rangedStyle, mult: (ult.mult || base.mult), startup: base.startup, active: actives, recovery: base.recovery, total: total,
      hitstun: base.hitstun, hitstop: base.hitstop, shake: base.shake, knockback: base.knockback,
      gauge: 0, spark: 1.8, range: ult.range || (base.range + 0.6), angle: 360, knockdown: true, launch: true, unblockable: true,
      ult: ult, ultId: ult.id || ult.name || 'ult', ultName: ult.name || '', ultEn: ult.en || '', ultKind: uk, ultColor: ultCol, ultHits: hits
    };
    if (uk === 'beam') { move.type = 'beam'; move.range = ult.range || 13.0; move.angle = 70; move.beamWidth = ult.width || 2.0; move.beamDur = 0.62; }
    else if (uk === 'dash') { move.type = 'dash'; move.range = 3.4; move.angle = 360; move.dist = ult.dist || 4.5; move.dashSpeed = 26 * ((ult.dist || 4.5) / 4.5); move.startupVisual = true; move.knockback = 3.2; }
    else if (uk === 'slam') { move.type = 'aoe'; move.range = ult.range || 4.6; move.angle = 360; move.hitstop = Math.max(base.hitstop, 190); move.shake = Math.max(base.shake, 0.58); move.knockback = base.knockback + 0.3; move.slam = true; }
    else if (uk === 'barrage') {
      move.type = 'aoe'; move.range = ult.range || 5.0; move.angle = 360; move.barrage = hits; move.hitGapF = gap;
      // 콤보 스케일 합으로 나눠 타격당 배율 산출 → 총 기대 피해가 다른 필살기와 동급
      let ssum = 0; for (let i = 0; i < hits; i++) ssum += C.COMBO_SCALE[Math.min(i, C.COMBO_SCALE.length - 1)];
      move.tickMult = move.mult / Math.max(0.1, ssum);
      move.hitstun0 = 12; move.hitstop0 = 30; move.shake0 = 0.16; move.knockback0 = 0.3;
      move.hitstun = 30; move.hitstop = 130; move.shake = 0.42; move.knockback = 2.2; move.knockdown = false; move.launch = false;
    }
    else { move.type = 'aoe'; move.range = ult.range || (base.range + 0.6); move.angle = 360; }
    return move;
  };

  Battle.prototype._startAttack = function (m, kind) {
    const move = this._buildMove(m, kind);
    const enemy = this.enemyActive(m.side);
    if (enemy) m.facing = Math.atan2(enemy.pos.x - m.pos.x, enemy.pos.z - m.pos.z);
    m.state = kind; m.stateF = 0; m.move = move; m.hasHit = false; m.attackSerial++;
    m.dashTrail = 0;
    // 회피 직후 반격 보정(+15%)은 다음 첫 공격 1회에만 적용
    if (m.counterF > 0) { m.atkBonus = C.DODGE.counterMult; m.counterF = 0; } else { m.atkBonus = 0; }
    if (m.side === 'player') { if (this.buf[kind] !== undefined) this.buf[kind] = 0; }
    if (kind === 'special') m.cd.special = m.cdMax.special;
    if (kind === 'ultimate') { m.gauge = 0; this._beginUltimate(m, move); }
    // 원거리 일반 공격: 과열 누적 → 5 도달 시 1.5초 발사 잠금
    if (move.ranged && move.type === 'bolt' && (kind === 'light' || kind === 'heavy')) {
      m.heat += (kind === 'light' ? C.HEAT.lightGain : C.HEAT.heavyGain);
      m.heatCoolF = 0;
      if (m.heat >= C.HEAT.max) {
        m.heat = 0; m.overheatF = C.HEAT.lockF;
        this._emit({ type: 'overheat', side: m.side });
        if (m.side === 'player') FH.Audio.sfx('denied');
      }
    }
    // 진 엘레이 '염동력 장막': 특수기 발동 시 주변(3.5m) 적 투사체 제거
    if (kind === 'special' && m.hero.trait.key === 'psionicWard') this._psionicWard(m, 3.5);
    if (kind === 'light') FH.Audio.sfx('swing');
    else if (kind === 'heavy') FH.Audio.sfx('whoosh');
    else if (kind === 'special') FH.Audio.sfx('whoosh');
  };

  Battle.prototype._beginUltimate = function (m, move) {
    const ult = move.ult || m.hero.ultimate || {};
    const uk = move.ultKind || ult.kind || 'aoe';
    const col = move.ultColor || m.hero.colors.glow;
    const main = m.hero.colors.main;
    m.invuln = Math.max(m.invuln, 40);
    this.cam.startCine('ultimate', 1.7, { attacker: m, target: this.enemyActive(m.side), side: m.side });
    this.slowmoT = 0.55;
    FH.Audio.sfx('charge');
    FH.Audio.playSting('heroes_ultimate', 0.5);
    if (m.side === 'player') FH.Audio.voice(m.hero.id);   // 필살기 컷인과 함께 영웅 보이스
    this._emit({ type: 'ultimateStart', side: m.side, hero: m.hero, name: ult.name || m.hero.ultimate.name, en: ult.en || m.hero.ultimate.en, ultKind: uk, ultId: move.ultId });
    // 차지 이펙트 — 필살기 종류·색상에 따라 다르게
    this.fx.groundRing(m.pos, main, 3.2, 0.7);
    this.fx.pulse(new T.Vector3(m.pos.x, m.y + 1.1, m.pos.z), col, 0.7, 0.7);
    if (uk === 'beam') {
      // 발사 예고: 가는 조준선 빔
      const fx_ = Math.sin(m.facing), fz_ = Math.cos(m.facing);
      const from = new T.Vector3(m.pos.x + fx_ * 0.6, m.y + 1.22, m.pos.z + fz_ * 0.6);
      const to = new T.Vector3(m.pos.x + fx_ * (move.range || 13), m.y + 1.2, m.pos.z + fz_ * 13);
      this.fx.beam(from, to, col, 0.26, 0.55);
    } else if (uk === 'slam') {
      this.fx.groundRing(m.pos, col, 2.4, 0.55);
    } else if (uk === 'barrage') {
      for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2; this.fx.lightning(new T.Vector3(m.pos.x + Math.cos(a) * 1.6, 0.2, m.pos.z + Math.sin(a) * 1.6), col, i * 0.08); }
    } else if (uk === 'dash') {
      this.fx.pulse(new T.Vector3(m.pos.x, m.y + 0.6, m.pos.z), col, 0.5, 0.4);
    } else {
      this.fx.groundRing(m.pos, col, 2.4, 0.5);
    }
  };

  /* ---------------- 발사/판정 ---------------- */
  Battle.prototype._fireMove = function (m, move) {
    const hero = m.hero;
    const fx_ = Math.sin(m.facing), fz_ = Math.cos(m.facing);
    const hand = new T.Vector3(m.pos.x + fx_ * 0.95, m.y + 1.22, m.pos.z + fz_ * 0.95);
    if (move.type === 'bolt') {
      this._spawnProjectile(m, move.proj, move, move.kind === 'special' ? 'orb' : 'bolt');
      return;
    }
    if (move.type === 'beam') {
      const from = hand;
      const to = new T.Vector3(m.pos.x + fx_ * move.range, m.y + 1.2, m.pos.z + fz_ * move.range);
      const w = move.kind === 'ultimate' ? (move.beamWidth || 1.9) : 0.85;
      const bc = (move.kind === 'ultimate' && move.ultColor) ? move.ultColor : hero.colors.glow;
      this.fx.beam(from, to, bc, w, move.kind === 'ultimate' ? (move.beamDur || 0.6) : 0.4);
      if (move.kind === 'ultimate') {
        this.fx.beam(from, to, 0xffffff, w * 0.34, 0.42);   // 흰색 코어 빔 2중 연출
        this.fx.groundRing(m.pos, hero.colors.main, 4.5, 0.6);
        this.fx.groundRing(m.pos, bc, 2.8, 0.45);
        this.fx.pulse(new T.Vector3(from.x, from.y, from.z), bc, 1.1, 0.4);
      }
      FH.Audio.sfx(move.kind === 'ultimate' ? 'hit_ult' : 'blast');
      m.hasHit = false; // _meleeCheck에서 처리
      return;
    }
    if (move.type === 'aoe') {
      const r = move.range;
      const col = (move.kind === 'ultimate' && move.ultColor) ? move.ultColor : hero.colors.glow;
      if (move.kind === 'ultimate' && move.barrage) {
        // 연속 난타: 시작 연출만 — 실제 타격은 전투 루프의 _barrageTick 이 반복 처리
        this.fx.groundRing(m.pos, hero.colors.main, r + 0.4, 0.6);
        this.fx.pulse(new T.Vector3(m.pos.x, m.y + 0.9, m.pos.z), col, 1.6, 0.45);
        FH.Audio.sfx('hit_ult');
        const te = this.enemyActive(m.side);
        for (let i = 0; i < move.barrage + 2; i++) {
          const src = (te && i % 4 !== 3) ? te.pos : m.pos;
          const a = Math.random() * Math.PI * 2, rr = Math.random() * r * 0.6;
          this.fx.lightning(new T.Vector3(src.x + Math.cos(a) * rr, 0.2, src.z + Math.sin(a) * rr), col, i * 0.06);
        }
        return;
      }
      if (move.kind === 'ultimate' && move.slam) {
        // 대지 강타: 3중 충격파 링 + 방사형 낙뢰 + 큰 화면 흔들림
        this.fx.groundRing(m.pos, hero.colors.main, r + 0.9, 0.66);
        this.fx.groundRing(m.pos, col, r * 0.66, 0.46);
        this.fx.groundRing(m.pos, 0xffffff, r * 0.34, 0.32);
        this.fx.pulse(new T.Vector3(m.pos.x, m.y + 0.35, m.pos.z), col, 2.6, 0.5);
        this.cam.shake(0.66);
        for (let i = 0; i < 4; i++) {
          const a = Math.PI * 2 * i / 4 + 0.4;
          this.fx.lightning(new T.Vector3(m.pos.x + Math.cos(a) * r * 0.62, 0.2, m.pos.z + Math.sin(a) * r * 0.62), col, i * 0.04);
        }
        FH.Audio.sfx('hit_ult');
        this._meleeCheck(m, move);
        m.hasHit = true;
        return;
      }
      this.fx.groundRing(m.pos, hero.colors.main, r + 0.5, 0.55);
      this.fx.groundRing(m.pos, col, r * 0.7, 0.4);
      this.fx.pulse(new T.Vector3(m.pos.x, m.y + 0.9, m.pos.z), col, move.kind === 'ultimate' ? 2.2 : 1.2, 0.5);
      FH.Audio.sfx(move.kind === 'ultimate' ? 'hit_ult' : 'hit_special');
      // 낙뢰 연출 (스톰/토르/진 그레이 등 모든 AoE에 색상별로)
      const n = move.kind === 'ultimate' ? 7 : 3;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, rr = Math.random() * r * 0.8;
        this.fx.lightning(new T.Vector3(m.pos.x + Math.cos(a) * rr, 0.2, m.pos.z + Math.sin(a) * rr), col, i * 0.05);
      }
      if (move.kind === 'ultimate') {
        // 궁극기 AoE: 대상이 사거리 안이면 모두 타격 (한 번)
        this._meleeCheck(m, move);
        m.hasHit = true;
      } else {
        // 특수기 AoE: 등장 프레임 1회 판정
        this._meleeCheck(m, move);
      }
      return;
    }
    // melee/dash: active 매 프레임 _meleeCheck 호출
  };

  Battle.prototype._spawnProjectile = function (owner, cfg, move, visual) {
    const fx_ = Math.sin(owner.facing), fz_ = Math.cos(owner.facing);
    const pos = new T.Vector3(owner.pos.x + fx_ * 1.0, (cfg.y || 1.18) + owner.y, owner.pos.z + fz_ * 1.0);
    const mesh = makeBoltMesh(owner.hero.colors.glow, cfg.radius);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    let life = cfg.life;
    if (move.range && cfg.speed * life > move.range) life = move.range / cfg.speed;
    this.projectiles.push({
      pos: pos, dir: new T.Vector3(fx_, 0, fz_), speed: cfg.speed, radius: cfg.radius,
      life: life, maxLife: life, owner: owner, move: move, mesh: mesh, side: owner.side,
      visual: visual || 'bolt', isAssist: !!owner.assisting, traveled: 0, reflected: false
    });
  };

  Battle.prototype._meleeCheck = function (m, move) {
    if (m.hasHit) return;
    const enemies = this.enemyActives(m.side);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || !e.alive) continue;
      const dx = e.pos.x - m.pos.x, dz = e.pos.z - m.pos.z;
      const dist = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      const diff = Math.abs(angleDiff(ang, m.facing));
      const inRange = dist <= (move.range + C.BODY_RADIUS);
      const inAngle = move.angle >= 360 || diff <= (move.angle * Math.PI / 180) / 2 + 0.001;
      const inHeight = Math.abs(e.y - m.y) <= 2.3;
      if (inRange && inAngle && inHeight) {
        const hp = new T.Vector3((m.pos.x + e.pos.x) / 2, 1.15 + (e.y + m.y) / 2, (m.pos.z + e.pos.z) / 2);
        const res = this.resolveHit(m, e, move, hp);
        if (res !== 'miss' && res !== 'invuln') {
          m.hasHit = true;
          if (!move.pierce) break;
        }
      }
    }
  };

  /* 연속 난타(barrage) 궁극기: 타격 1회분 — 타격당 배율은 tickMult, 마지막 타격은 넉다운 */
  Battle.prototype._barrageTick = function (m, move) {
    const col = move.ultColor || m.hero.colors.glow;
    const e = this.enemyActive(m.side);
    move._tick = (move._tick || 0) + 1;
    const last = move._tick >= move.barrage;
    const sub = {
      kind: 'ultimate', barrageTick: true, type: 'aoe', ranged: move.ranged, mult: move.tickMult,
      startup: move.startup, active: move.active, recovery: move.recovery, total: move.total,
      hitstun: last ? move.hitstun : (move.hitstun0 || 12), hitstop: last ? move.hitstop : (move.hitstop0 || 30),
      shake: last ? move.shake : (move.shake0 || 0.16), knockback: last ? move.knockback : (move.knockback0 || 0.3),
      gauge: 0, spark: last ? 1.3 : 0.7, range: move.range, angle: 360, knockdown: last, launch: last,
      unblockable: true, ultColor: col, ultKind: move.ultKind, ultId: move.ultId
    };
    m.hasHit = false;
    this._meleeCheck(m, sub);
    if (e) {
      const p = new T.Vector3(e.pos.x, 1.0 + (e.y || 0), e.pos.z);
      this.fx.pulse(p, col, last ? 1.9 : 0.9, last ? 0.45 : 0.24);
      if (last) { this.fx.groundRing(e.pos, m.hero.colors.main, 4.6, 0.6); this.slowmoT = Math.max(this.slowmoT, 0.4); }
    }
    m.hasHit = true;
  };

  Battle.prototype._isBlockingHit = function (tgt, att) {
    if (tgt.state !== 'block' || tgt.guard <= 0) return false;
    const dx = att.pos.x - tgt.pos.x, dz = att.pos.z - tgt.pos.z;
    const ang = Math.atan2(dx, dz);
    const diff = Math.abs(angleDiff(ang, tgt.facing));
    return diff <= (C.BLOCK.angle * Math.PI / 180) / 2;
  };

  /* ---------------- 핵심: 피해 판정 ---------------- */
  Battle.prototype.resolveHit = function (att, tgt, move, hitPos, meta) {
    meta = meta || {};
    if (!tgt.alive) return 'dead';
    if (this.mode === 'training' && tgt.side === 'player') return 'invuln';
    if (tgt.invuln > 0 || tgt.state === 'getup' || tgt.state === 'tagIn') {
      this._emit({ type: 'dodge', side: tgt.side });
      return 'invuln';
    }
    const B = C.BLOCK;
    const isProj = move.type === 'bolt' || move.type === 'beam' || (move.ranged && move.type === 'aoe');
    const blocked = !move.unblockable && this._isBlockingHit(tgt, att);
    let dmg = att.stats.atk * move.mult * (1 - tgt.stats.def / 500);
    // 거리 감쇠 (투사체: 3.5m까지 100% → 최대 사거리에서 65%, 선형 보간)
    if (meta.traveled !== undefined && move.falloffMax && move.falloffMax > move.falloffStart) {
      const k = Math.max(0, Math.min(1, (meta.traveled - move.falloffStart) / (move.falloffMax - move.falloffStart)));
      dmg *= 1 - (1 - move.falloffMin) * k;
    }
    let combo = 0, scale = 1, guardCost = 0;
    if (blocked) {
      let reduce = isProj ? B.reduceProj : B.reduceMelee;
      guardCost = guardCostFor(move);
      if (move.guardPierce) reduce = B.pierceReduce; // 가드 관통(비전X·사이클롭스): 경감 50%만 적용, 가드 소모 2배
      dmg *= reduce;
    } else {
      combo = att.comboWindow > 0 ? att.comboCount + 1 : 1;
      scale = C.COMBO_SCALE[Math.min(combo - 1, C.COMBO_SCALE.length - 1)];
      dmg *= scale;
      if (att.atkBonus) { dmg *= att.atkBonus; att.atkBonus = 0; } // 회피 직후 반격 보정(+15%, 1회)
      if (this.isLastSurvivor(att)) dmg *= C.TAG.LAST_SURVIVOR_ATK;
      // 헐크 '분노': HP 35% 이하 공격력 +15%
      if (att.hero.trait.key === 'rage' && att.hp / att.maxHp <= 0.35) dmg *= 1.15;
    }
    dmg = Math.max(B.minChip, Math.round(dmg));
    tgt.hp = Math.max(0, tgt.hp - dmg);
    if (this.mode === 'training' && tgt.side === 'cpu' && tgt.hp <= 0) {
      this._emit({ type: 'dummyReset' });
      tgt.hp = tgt.maxHp;
    }
    if (att.side === 'player') this.damageDealt += dmg;
    if (combo > this.bestCombo) this.bestCombo = combo;

    const dirX = (tgt.pos.x - att.pos.x), dirZ = (tgt.pos.z - att.pos.z);
    const dl = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / dl, nz = dirZ / dl;
    const hs = Math.max(1, Math.round((move.hitstop || 60) / 16.67)); // ms → 60fps 프레임
    this.hitstopF = Math.max(this.hitstopF, hs);

    if (blocked) {
      // 가드 게이지 소모 → 0이면 가드 브레이크(0.83초 스턴 후 60% 회복)
      tgt.guard = Math.max(0, tgt.guard - guardCost);
      att.gauge = Math.min(C.ULT_MAX, att.gauge + (move.gauge || 0) * 0.25);
      this.fx.spark(hitPos, 0xbfe4ff, 0.55);
      FH.Audio.sfx('block');
      this.cam.shake((move.shake || 0.1) * 0.35);
      this.cam.punch((move.kind === 'ultimate' ? 0.42 : move.kind === 'special' ? 0.22 : 0.12));
      if (tgt.guard <= 0) {
        tgt.blockstun = 0; tgt.state = 'guardBreak'; tgt.stateF = 0; tgt.mvx = 0; tgt.mvz = 0; tgt.comboWindow = 0;
        tgt.vel.x += nx * 2.2; tgt.vel.z += nz * 2.2;
        this.fx.spark(hitPos, 0xffd166, 1.4); this.fx.pulse(new T.Vector3(tgt.pos.x, 1.2 + tgt.y, tgt.pos.z), 0xffd166, 1.1, 0.4);
        this.cam.shake(0.28); FH.Audio.sfx('hit_heavy');
        this._emit({ type: 'guardBreak', side: tgt.side, x: hitPos.x, y: hitPos.y, z: hitPos.z });
      } else {
        tgt.blockstun = B.blockstun;
        tgt.vel.x += nx * (isProj ? 1.6 : 3.0); tgt.vel.z += nz * (isProj ? 1.6 : 3.0);
        tgt.gauge = Math.min(C.ULT_MAX, tgt.gauge + 2);
      }
      this._emit({ type: 'hit', dmg: dmg, combo: 0, blocked: true, kind: move.kind, targetSide: tgt.side, x: hitPos.x, y: hitPos.y, z: hitPos.z });
      return 'hit';
    }

    // --- 비방어 적중 ---
    att.gauge = Math.min(C.ULT_MAX, att.gauge + (move.gauge || 0));
    tgt.gauge = Math.min(C.ULT_MAX, tgt.gauge + ULT_GAIN.taken);
    if (att.gauge >= C.ULT_MAX && att.side === 'player') { FH.Audio.sfx('gauge'); this._emit({ type: 'gaugeFull', side: att.side }); }
    att.comboCount = combo; att.comboWindow = (move.hitstun || 14) + C.COMBO_RESET_F;
    const ultCol = (move.kind === 'ultimate' && move.ultColor) ? move.ultColor : att.hero.colors.glow;
    const sparkCol = (move.kind === 'ultimate') ? ultCol : (Math.random() < 0.5 ? att.hero.colors.glow : 0xffffff);
    this.fx.spark(hitPos, sparkCol, 0.55 + (move.spark || 0.25) * 1.5);
    if (move.kind === 'ultimate' && !move.barrageTick) { this.fx.groundRing(tgt.pos, att.hero.colors.main, 5.0, 0.7); this.fx.pulse(hitPos, ultCol, 1.8, 0.5); this.slowmoT = Math.max(this.slowmoT, 0.55); }
    if (move.kind === 'light') FH.Audio.sfx('hit_light');
    else if (move.kind === 'heavy') FH.Audio.sfx('hit_heavy');
    else if (move.kind === 'special') FH.Audio.sfx('hit_special');
    else FH.Audio.sfx('hit_ult');
    this.cam.shake(move.shake || 0.1);
    // [v2] Impact Engine 2.0 — 공격 등급별 카메라 펀치 + 이중 확산 충격파 + 지면 임팩트
    try {
      const hsMul = move.hitstop ? Math.min(1.35, move.hitstop / 110) : 1;
      if (move.kind === 'ultimate') {
        if (!move.barrageTick) { this.cam.punch(0.95 * hsMul); this.fx.shockPair(tgt.pos, ultCol, 4.6, 0.62); }
        else this.cam.punch(0.22 * hsMul);
      } else if (move.kind === 'special') {
        this.cam.punch(0.5 * hsMul); this.fx.shockPair(tgt.pos, sparkCol, 2.9, 0.46);
      } else if (move.kind === 'heavy') {
        this.cam.punch(0.34 * hsMul); this.fx.groundRing(tgt.pos, att.hero.colors.main, 2.3, 0.36, 0); this.fx.groundRing(tgt.pos, 0xffffff, 1.7, 0.3, 0.04);
      } else {
        this.cam.punch(0.13 * hsMul);
      }
      if (move.kind === 'ultimate' && !move.barrageTick) this.fx.spark(new T.Vector3(tgt.pos.x, 1.3 + tgt.y, tgt.pos.z), ultCol, 2.2);
    } catch (eImp) {}
    tgt.rig.flash(ultCol, 0.14);

    // 근접 약공격 적중 시 히트 캔슬 창(8F)
    if (move.kind === 'light' && move.type === 'melee' && move.cancelF) att.cancelF = move.cancelF;

    // 고유 적중 특성 (출혈·감속·번개 감전)
    this._applyHitTraits(att, tgt, move);

    tgt.comboWindow = 0;
    if (tgt.hp <= 0) { this.knockOut(tgt, att, move); return 'hit'; }

    // 슈퍼아머 판정
    let armored = false;
    // 파워형: 강타·특수·궁극기 모션 중 약공격을 맞으면 경직 무시
    if (tgt.hero.type === 'POWER' && tgt.state !== 'hit' && tgt.state !== 'knockback' && tgt.state !== 'knockdown' && tgt.state !== 'guardBreak') {
      if ((tgt.state === 'heavy' || tgt.state === 'special' || tgt.state === 'ultimate') && tgt.move && tgt.stateF <= tgt.move.startup + tgt.move.active && move.kind === 'light') armored = true;
    }
    // 헐크 '분노': 8초마다 1회 경직 무시
    if (!armored && tgt.hero.trait.key === 'rage' && tgt.superChargeCd <= 0) {
      armored = true; tgt.superChargeCd = 480;
      this._emit({ type: 'superArmor', side: tgt.side });
    }
    if (armored) {
      this._emit({ type: 'hit', dmg: dmg, combo: combo, blocked: false, armored: true, kind: move.kind, targetSide: tgt.side, x: hitPos.x, y: hitPos.y, z: hitPos.z });
      return 'hit';
    }

    // 경직 / 넉백 (씽: 넉백 60% 감소·강공격 경직 30% 감소)
    tgt.mvx = 0; tgt.mvz = 0;
    const rock = tgt.hero.trait.key === 'rockBody';
    const kb = (move.knockback || 0.35) * 8 * (rock ? 0.4 : 1);
    tgt.vel.x += nx * kb; tgt.vel.z += nz * kb;
    let stun = move.hitstun || 12;
    if (rock && move.kind === 'heavy') stun = Math.round(stun * 0.7);
    const heavyKnock = !!move.knockdown || tgt.hp <= 0;
    if (heavyKnock) {
      tgt.state = 'knockback'; tgt.stateF = 0; tgt.knockF = 14; tgt.hitstunF = stun;
      tgt.vy = move.kind === 'ultimate' || move.kind === 'special' ? 3.4 : 2.2; tgt.grounded = false;
    } else {
      tgt.state = 'hit'; tgt.stateF = 0; tgt.hitstunF = stun;
      // 스파이더맨 거미줄 구속: 적을 1.2m 끌어당긴다
      if (move.webBind) {
        const pull = Math.min(1.2, Math.max(0, dl - 1.3));
        tgt.pos.x -= nx * pull; tgt.pos.z -= nz * pull;
        this.fx.pulse(new T.Vector3(tgt.pos.x, 1.0, tgt.pos.z), 0xffffff, 0.9, 0.4);
      }
    }
    this._emit({ type: 'hit', dmg: dmg, combo: combo, blocked: false, kind: move.kind, targetSide: tgt.side, x: hitPos.x, y: hitPos.y, z: hitPos.z });
    return 'hit';
  };

  Battle.prototype._applyHitTraits = function (att, tgt, move) {
    const tk = att.hero.trait.key;
    if (tk === 'bleed') {
      tgt.bleedF = 180; tgt.bleedDps = tgt.maxHp * 0.005; tgt.bleedBy = att; tgt.bleedTickF = 0; // 3초, 대상 최대 HP 0.5%/s (지속시간 갱신)
    } else if (tk === 'timeSlow' && move.kind === 'special') {
      tgt.slowF = 90; tgt.slowAmt = 0.25; // 1.5초 이동·공격 -25%
    } else if (tk === 'stormSlow' && move.kind === 'special') {
      const enemies = this.enemyActives(att.side);
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.alive && Math.hypot(e.pos.x - att.pos.x, e.pos.z - att.pos.z) <= 3.5 + C.BODY_RADIUS) { e.slowF = 120; e.slowAmt = 0.25; }
      }
    } else if (tk === 'thunder' && move.kind === 'special') {
      // 토르 '번개 강타': 주변 2.5m 감전(1초 이동 -20%)
      const enemies = this.enemyActives(att.side);
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - tgt.pos.x, e.pos.z - tgt.pos.z) <= 2.5 + C.BODY_RADIUS) {
          e.slowF = 60; e.slowAmt = 0.20;
          this.fx.lightning(new T.Vector3(e.pos.x, 0.2, e.pos.z), 0x7fdcff, 0.02);
        }
      }
    }
  };

  Battle.prototype._parryProjectiles = function (m, move) {
    const maxR = move.range + 1.4;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.dead || p.side === m.side || p.move.kind === 'ultimate' || p.move.assist) continue;
      const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > maxR) continue;
      const ang = Math.atan2(dx, dz);
      if (Math.abs(angleDiff(ang, m.facing)) > Math.PI * 0.42) continue;
      if (Math.abs(p.pos.y - (m.y + 1.1)) > 1.6) continue;
      p.dead = true;
      this.fx.spark(p.pos, 0xffe066, 0.9);
      FH.Audio.sfx('block');
      this._emit({ type: 'parry', side: m.side, x: p.pos.x, y: p.pos.y, z: p.pos.z });
    }
  };

  Battle.prototype._psionicWard = function (m, radius) {
    const R = radius || 3.0;
    let cleared = 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.dead || p.side === m.side || p.move.kind === 'ultimate') continue;
      if (Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) <= R) { p.dead = true; this.fx.spark(p.pos, 0xffb347, 0.8); cleared++; }
    }
    this.fx.groundRing(m.pos, m.hero.colors.glow, R, 0.5);
    this.fx.pulse(new T.Vector3(m.pos.x, 1.1 + m.y, m.pos.z), m.hero.colors.glow, 1.2, 0.4);
    if (cleared > 0) this._emit({ type: 'ward', side: m.side, cleared: cleared });
    return cleared;
  };

  Battle.prototype._hasEnemyProjectileNear = function (m, R) {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.dead || p.side === m.side || p.move.kind === 'ultimate') continue;
      if (Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) <= R) return true;
    }
    return false;
  };

  Battle.prototype._explodeProjectile = function (p) {
    const center = p.pos.clone();
    const r = 1.8;
    this.fx.groundRing(new T.Vector3(center.x, 0.02, center.z), 0x7dffb0, r, 0.45);
    this.fx.pulse(center, 0x7dffb0, 1.5, 0.4);
    FH.Audio.sfx('blast');
    const enemies = this.enemyActives(p.side);
    const exMove = {
      kind: 'heavy', type: 'aoe', ranged: true, mult: p.move.mult * 0.5,
      hitstun: 16, hitstop: 60, shake: 0.18, knockback: 0.6, gauge: 0, spark: 0.7,
      knockdown: false, launch: false, unblockable: false
    };
    for (let k = 0; k < enemies.length; k++) {
      const e = enemies[k];
      if (!e || !e.alive) continue;
      if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) <= r + C.BODY_RADIUS && Math.abs(e.y + 1.0 - center.y) <= 1.5) {
        this.resolveHit(p.owner, e, exMove, center, {});
      }
    }
  };

  Battle.prototype._updateFields = function (dt) {
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      f.life -= dt;
      if (f.life <= 0) { this.fields.splice(i, 1); continue; }
      f.tickF = (f.tickF || 0) + dt * 60;
      if (f.tickF < 30) continue;
      f.tickF = 0;
      const enemies = this.enemyActives(f.side);
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k];
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - f.x, e.pos.z - f.z) <= f.radius + C.BODY_RADIUS && e.y < 1.3) {
          const dmg = Math.max(1, Math.round(f.atk * 0.075)); // 30F마다 = 초당 ATK 15%
          e.hp = Math.max(0, e.hp - dmg);
          if (f.owner && f.owner.side === 'player') this.damageDealt += dmg;
          this.fx.spark(new T.Vector3(e.pos.x, 0.8, e.pos.z), 0xff8a3d, 0.5);
          this._emit({ type: 'hit', dmg: dmg, combo: 0, blocked: false, kind: 'field', targetSide: e.side, x: e.pos.x, y: 0.8, z: e.pos.z });
          if (e.hp <= 0) this.knockOut(e, f.owner || e, { kind: 'special', hitstop: 100, shake: 0.3 });
        }
      }
    }
  };

  Battle.prototype._updateDots = function (dt) {
    const sides = ['player', 'cpu'];
    for (let s = 0; s < 2; s++) {
      const t = this.teams[sides[s]];
      for (let i = 0; i < t.members.length; i++) {
        const m = t.members[i];
        if (!m.alive || m.bleedF <= 0) continue;
        m.bleedF--;
        m.bleedTickF++;
        if (m.bleedTickF >= 30) {
          m.bleedTickF = 0;
          const dmg = Math.max(1, Math.round(m.bleedDps * 0.5));
          m.hp = Math.max(0, m.hp - dmg);
          if (m.bleedBy && m.bleedBy.side === 'player') this.damageDealt += dmg;
          this.fx.spark(new T.Vector3(m.pos.x, 1.1 + m.y, m.pos.z), 0xff4a4a, 0.45);
          this._emit({ type: 'hit', dmg: dmg, combo: 0, blocked: false, kind: 'bleed', targetSide: m.side, x: m.pos.x, y: 1.2, z: m.pos.z });
          if (m.hp <= 0 && m.alive) this.knockOut(m, m.bleedBy || m, { kind: 'light', hitstop: 80, shake: 0.2 });
        }
      }
    }
  };

  Battle.prototype._updateProjectiles = function (dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.dead) { this._removeProj(p); this.projectiles.splice(i, 1); continue; }
      p.life -= dt;
      p.traveled = (p.traveled || 0) + p.speed * dt;
      p.pos.addScaledVector(p.dir, p.speed * dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y += dt * 12;
      const sc = 1 + Math.sin(this.time * 30 + i) * 0.08; p.mesh.scale.setScalar(sc);
      let hit = false;
      const targets = this.enemyActives(p.side);
      for (let k = 0; k < targets.length; k++) {
        const e = targets[k];
        const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z;
        const d = Math.hypot(dx, dz);
        if (d <= p.radius + C.BODY_RADIUS && Math.abs(p.pos.y - (e.y + 1.0)) <= C.PROJ_HIT_H) {
          // 캡틴 '방패 반사': 방어 중이면 70% 확률로 투사체를 되돌려 보낸다
          if (e.hero.trait.key === 'shield' && !p.reflected && p.move.kind !== 'ultimate' && this._isBlockingHit(e, p.owner) && Math.random() < 0.7) {
            const origKind = p.move.kind;
            const cost = C.BLOCK.costRanged[origKind] !== undefined ? C.BLOCK.costRanged[origKind] : C.BLOCK.costRanged.special;
            e.guard = Math.max(0, e.guard - cost);
            if (e.guard <= 0) {
              e.state = 'guardBreak'; e.stateF = 0; e.mvx = 0; e.mvz = 0;
              this._emit({ type: 'guardBreak', side: e.side, x: e.pos.x, y: 1.2, z: e.pos.z });
            }
            p.reflected = true; p.side = e.side; p.owner = e;
            p.dir.multiplyScalar(-1);
            p.pos.set(e.pos.x + p.dir.x * 0.8, p.pos.y, e.pos.z + p.dir.z * 0.8);
            p.move = { kind: origKind === 'special' ? 'heavy' : 'light', type: 'bolt', ranged: true, mult: origKind === 'special' ? 1.2 : 1.0, hitstun: 16, hitstop: 60, shake: 0.18, knockback: 0.8, gauge: 0, spark: 0.6, knockdown: false, launch: false, unblockable: false };
            p.traveled = 0; p.life = Math.max(p.life, 0.55);
            this.fx.spark(p.pos, 0x9fd0ff, 1.0);
            FH.Audio.sfx('block');
            this._emit({ type: 'reflect', side: e.side, x: p.pos.x, y: p.pos.y, z: p.pos.z });
            continue;
          }
          const res = this.resolveHit(p.owner, e, p.move, new T.Vector3(p.pos.x, p.pos.y, p.pos.z), { traveled: p.traveled });
          if (res === 'hit') { hit = true; break; }
        }
      }
      const r = Math.hypot(p.pos.x, p.pos.z);
      const expired = p.life <= 0 || r > this.arena.def.radius + 6;
      // 닥터 둠 '착탄 폭발': 강공격 착탄(또는 지속 종료) 시 반경 1.8m 폭발
      if ((hit || expired) && p.move.explode && !p.reflected) this._explodeProjectile(p);
      if (hit || expired || p.dead) {
        this.fx.pulse(p.pos, p.owner.hero.colors.glow, p.radius * 1.3, 0.22);
        this._removeProj(p); this.projectiles.splice(i, 1);
      }
    }
  };

  Battle.prototype._removeProj = function (p) {
    /* [v2.2] 투사체 메시 제거 시 지오메트리·재질 반납 (경기 중 발사될 때마다 누적되던 누수 수정) */
    const m = p.mesh; if (!m) return;
    if (m.parent) m.parent.remove(m);
    try {
      if (m.traverse) m.traverse(function (o) {
        if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
        const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        ms.forEach(function (mm) { try { mm.dispose(); } catch (e) {} });
      });
    } catch (e) {}
    p.mesh = null;
  };

  /* ---------------- 3v3: 교체 / 연계 ---------------- */
  Battle.prototype.trySwap = function (side, targetIdx) {
    if (this.mode !== '3v3') return false;
    const team = this.teams[side];
    if (team.swapCd > 0) return false;
    const cur = team.members[team.active];
    const nxt = team.members[targetIdx];
    if (!nxt || nxt === cur || !nxt.alive || !cur || !cur.alive) return false;
    if (cur.state !== 'idle' && cur.state !== 'block' && cur.state !== 'walk' && cur.state !== 'run') return false;
    /* [v7.15 · 2026-12-29] 연계 공격 중인 멤버로 교체하면 연계를 먼저 정리한다.
       (정리하지 않으면 연계가 끝나는 순간 _updateAssists 가 '지금 조작 중인 활성 캐릭터'를
        visible=false 로 숨겨 투명인간이 되고 입력까지 막혔다) */
    if (nxt.assisting) this._cancelAssist(nxt);
    // 퇴장
    cur.rig.group.visible = false; cur.state = 'idle'; cur.stateF = 0; cur.move = null; cur.vel.set(0, 0, 0); cur.mvx = 0; cur.mvz = 0;
    cur.benchTimer = 0; cur.benchStartHp = cur.hp;
    // 등장
    nxt.pos.copy(cur.pos); nxt.y = 0; nxt.vy = 0; nxt.grounded = true; nxt.vel.set(0, 0, 0); nxt.mvx = 0; nxt.mvz = 0;
    nxt.facing = cur.facing; nxt.hp = Math.max(1, nxt.hp);
    nxt.state = 'tagIn'; nxt.stateF = 0; nxt.invuln = Math.max(nxt.invuln, C.TAG.INVULN_F + 6); nxt.move = null;
    nxt.comboCount = 0; nxt.comboWindow = 0; nxt.benchTimer = 0;
    nxt.rig.group.visible = true; nxt.rig.group.position.set(nxt.pos.x, 0, nxt.pos.z); nxt.rig.group.rotation.y = nxt.facing;
    nxt.rig.setState('tagIn', 24 / 60);
    team.active = targetIdx; team.swapCd = C.TAG.SWAP_CD_F;
    this.fx.groundRing(nxt.pos, nxt.hero.colors.glow, 2.6, 0.45);
    this.fx.pulse(new T.Vector3(nxt.pos.x, 1.1, nxt.pos.z), nxt.hero.colors.glow, 0.9, 0.35);
    FH.Audio.sfx('tag');
    if (side === 'player') { FH.Audio.announce('tag'); FH.Audio.voice(nxt.hero.id); this.bufSwapF = 0; this.bufSwap = -1; }
    this._emit({ type: 'swap', side: side, idx: targetIdx, hero: nxt.hero });
    return true;
  };

  Battle.prototype.tryAssist = function (side) {
    if (this.mode !== '3v3') return false;
    const team = this.teams[side];
    if (team.assistCd > 0) return false;
    const cur = team.members[team.active];
    if (!cur || !cur.alive) return false;
    if (cur.comboWindow <= 0) return false; // 공격 적중 후 0.5초 이내 입력
    let idx = -1;
    for (let i = 0; i < team.members.length; i++) {
      const m = team.members[i];
      if (i !== team.active && m.alive && !m.assisting) { idx = i; break; }
    }
    if (idx < 0) return false;
    const a = team.members[idx];
    team.assistCd = C.TAG.ASSIST_CD_F;
    a.assisting = true; a.state = 'idle'; a.stateF = 0; a.y = 0; a.grounded = true; a.vel.set(0, 0, 0);
    // 현재 캐릭터 옆에 등장
    const rightX = Math.cos(cur.facing), rightZ = -Math.sin(cur.facing);
    const backX = -Math.sin(cur.facing), backZ = -Math.cos(cur.facing);
    a.pos.set(cur.pos.x + rightX * 1.45 + backX * 1.1, 0, cur.pos.z + rightZ * 1.45 + backZ * 1.1);
    const enemy = this.enemyActive(side);
    a.facing = enemy ? Math.atan2(enemy.pos.x - a.pos.x, enemy.pos.z - a.pos.z) : cur.facing;
    a.rig.group.visible = true; a.rig.group.position.set(a.pos.x, 0, a.pos.z); a.rig.group.rotation.y = a.facing;
    a.rig.setState('special', 18 / 60, { startup: 8, active: 4, recovery: 6 });
    this.assists.push({ member: a, team: team, t: 0, dur: C.TAG.ASSIST_STAY, fired: false, side: side });
    this.fx.groundRing(a.pos, a.hero.colors.glow, 2.2, 0.4);
    FH.Audio.sfx('tag');
    if (side === 'player') this.buf.assist = 0;
    this._emit({ type: 'assist', side: side, hero: a.hero });
    return true;
  };

  /* [v7.15 · 2026-12-29] 연계 중단 — 연계 기록을 걷어내고 상태를 되돌린다(교체·KO 투입 경합용) */
  Battle.prototype._cancelAssist = function (m) {
    for (let i = this.assists.length - 1; i >= 0; i--) {
      if (this.assists[i] && this.assists[i].member === m) this.assists.splice(i, 1);
    }
    if (m) m.assisting = false;
  };

  Battle.prototype._updateAssists = function (dt) {
    for (let i = this.assists.length - 1; i >= 0; i--) {
      const a = this.assists[i];
      const m = a.member;
      if (a.done || !m.alive) {
        m.assisting = false;
        /* [v7.15] 지금 활성 캐릭터라면 절대 숨기지 않는다(투명인간 고착 방지) */
        const actNow = a.team.members[a.team.active];
        if (m !== actNow || !m.alive) m.rig.group.visible = false;
        this.assists.splice(i, 1); continue;
      }
      a.t += dt;
      // 등장 후 0.3초에 연계 공격 발동
      if (!a.fired && a.t >= 0.3) {
        a.fired = true;
        const enemy = this.enemyActive(a.side);
        const move = { kind: 'special', type: m.hero.style === 'ranged' ? 'bolt' : 'melee', ranged: m.hero.style === 'ranged', assist: true, mult: C.TAG.ASSIST_DMG_RATIO, hitstun: 16, hitstop: 70, shake: 0.18, knockback: 1.0, spark: 0.8, gauge: 0, knockdown: false, unblockable: false, range: 2.6, angle: 360 };
        if (m.hero.style === 'ranged') {
          const cfg = { speed: 22, radius: 0.6, life: 0.5, y: 1.15 };
          const fx_ = Math.sin(m.facing), fz_ = Math.cos(m.facing);
          const pos = new T.Vector3(m.pos.x + fx_ * 0.9, 1.18, m.pos.z + fz_ * 0.9);
          const mesh = makeBoltMesh(m.hero.colors.glow, cfg.radius); mesh.position.copy(pos); this.scene.add(mesh);
          this.projectiles.push({ pos: pos, dir: new T.Vector3(fx_, 0, fz_), speed: cfg.speed, radius: cfg.radius, life: cfg.life, maxLife: cfg.life, owner: m, move: move, mesh: mesh, side: a.side, traveled: 0, reflected: false });
          FH.Audio.sfx('blast');
        } else if (enemy) {
          // 근접 어시스트: 적에게 순간 돌진 후 타격
          const dx = enemy.pos.x - m.pos.x, dz = enemy.pos.z - m.pos.z; const d = Math.hypot(dx, dz) || 1;
          const tx = enemy.pos.x - (dx / d) * 1.6, tz = enemy.pos.z - (dz / d) * 1.6;
          this.fx.afterimage(m.pos, m.hero.colors.glow, 0.3);
          m.pos.set(tx, 0, tz); m.rig.group.position.set(tx, 0, tz);
          m.facing = Math.atan2(dx, dz); m.rig.group.rotation.y = m.facing;
          const hp = new T.Vector3((tx + enemy.pos.x) / 2, 1.15, (tz + enemy.pos.z) / 2);
          this.fx.spark(hp, m.hero.colors.glow, 1.2);
          this.resolveHit(m, enemy, move, hp);
        }
      }
      if (a.t >= a.dur) { a.done = true; }
      m.rig.update(dt, {});
    }
  };

  /* ---------------- 개별 물리 (KO 상태) ---------------- */
  Battle.prototype._physicsOnly = function (m, dt) {
    if (m.state === 'knockback') {
      m.stateF++;
      m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt;
      m.vel.multiplyScalar(Math.exp(-5 * dt));
      m.vy -= 19 * dt; m.y += m.vy * dt;
      if (m.y <= 0) { m.y = 0; m.grounded = true; if (m.stateF > 6) { m.state = 'ko'; m.stateF = 0; } }
      if (m.stateF >= 40 && m.state !== 'ko') { m.state = 'ko'; m.stateF = 0; m.y = 0; }
      this._clampPos(m);
    }
  };

  Battle.prototype._separate = function () {
    const p = this.playerActive(), e = this.enemyActive('player');
    if (!p || !e || !p.alive || !e.alive) return;
    if (!(p.state === 'idle' || p.state === 'block' || p.state === 'jump' || p.state === 'hit') || !(e.state === 'idle' || e.state === 'block' || e.state === 'jump' || e.state === 'hit')) return;
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z; const d = Math.hypot(dx, dz);
    const min = 1.05;   /* [Phase 2 근접 개편] 1.15 → 1.05 (붙어서 교전 가능) */
    if (d > 0.001 && d < min) {
      const push = (min - d) / 2; const nx = dx / d, nz = dz / d;
      p.pos.x -= nx * push; p.pos.z -= nz * push; e.pos.x += nx * push; e.pos.z += nz * push;
    }
  };

  /* ---------------- KO / 라운드 / 매치 ---------------- */
  Battle.prototype.knockOut = function (tgt, att, move) {
    tgt.alive = false; tgt.pendingKO = true; tgt.hp = 0;
    tgt.state = 'knockback'; tgt.stateF = 0; tgt.knockF = 18; tgt.hitstunF = 30;
    tgt.vy = 3.6; tgt.grounded = false;
    this.slowmoT = 0.8;
    this.state = 'ko'; this.koF = 0; this._koProcessed = false; this.koLoser = tgt;
    const startYaw = Math.atan2(this.camera.position.x - tgt.pos.x, this.camera.position.z - tgt.pos.z);
    this.cam.startCine('ko', 2.2, { loser: tgt, startYaw: startYaw });
    FH.Audio.announce('ko'); FH.Audio.sfx('ko');
    this._emit({ type: 'banner', text: 'K.O.', sub: '', cls: 'ko' });
    this._emit({ type: 'ko', side: tgt.side, winner: tgt.side === 'player' ? 'cpu' : 'player' });
  };

  Battle.prototype._processKO = function (loser) {
    const loserSide = loser ? loser.side : 'cpu';
    const winnerSide = loserSide === 'player' ? 'cpu' : 'player';
    if (this.mode === '3v3') {
      const lteam = this.teams[loserSide];
      // 다음 생존자 자동 투입
      let nextIdx = -1;
      for (let i = 0; i < lteam.members.length; i++) { if (i !== lteam.active && lteam.members[i].alive) { nextIdx = i; break; } }
      if (nextIdx >= 0) {
        const cur = lteam.members[lteam.active];
        const nxt = lteam.members[nextIdx];
        if (nxt.assisting) this._cancelAssist(nxt);   /* [v7.15] 연계 중 멤버가 투입될 때 연계 정리 */
        cur.rig.group.visible = false;
        nxt.pos.copy(cur.pos); nxt.y = 0; nxt.vy = 0; nxt.grounded = true; nxt.vel.set(0, 0, 0); nxt.mvx = 0; nxt.mvz = 0;
        nxt.state = 'tagIn'; nxt.stateF = 0; nxt.invuln = C.TAG.INVULN_F + 10; nxt.move = null; nxt.comboCount = 0; nxt.comboWindow = 0; nxt.benchTimer = 0;
        nxt.rig.group.visible = true; nxt.rig.group.position.set(nxt.pos.x, 0, nxt.pos.z); nxt.rig.group.rotation.y = nxt.facing;
        nxt.rig.setState('tagIn', 24 / 60);
        lteam.active = nextIdx; lteam.swapCd = 90;
        this._clearBuffer();
        this.fx.groundRing(nxt.pos, nxt.hero.colors.glow, 2.6, 0.45);
        FH.Audio.sfx('tag'); if (loserSide === 'player') FH.Audio.announce('tag');
        this._emit({ type: 'swap', side: loserSide, idx: nextIdx, hero: nxt.hero, auto: true });
        // 라운드 재개
        this.state = 'fight'; this.koLoser = null; this.hitstopF = 0; this.slowmoT = 0;
        this.cam.setMode('follow');
        this._emit({ type: 'banner', text: nxt.hero.name, sub: 'TAG IN!', cls: 'round' });
        return;
      }
      this._matchEnd(winnerSide);
      return;
    }
    // 1v1 / training
    if (this.mode === 'training') {
      // 트레이닝에서는 KO 없음 (hp 1 이상) — 안전장치
      this.state = 'fight'; return;
    }
    const wteam = this.teams[winnerSide];
    wteam.roundsWon++;
    if (wteam.roundsWon >= this.neededWins) { this._matchEnd(winnerSide); return; }
    // 다음 라운드
    this.round++;
    this._resetRound();
    this._introStart();
  };

  Battle.prototype._timeUp = function () {
    const p = this.playerActive(), e = this.enemyActive('player');
    const pp = p ? p.hp / p.maxHp : 0, ep = e ? e.hp / e.maxHp : 0;
    if (this.mode === '3v3') {
      let pt = 0, ct = 0;
      this.teams.player.members.forEach(function (m) { pt += m.alive ? m.hp / m.maxHp : 0; });
      this.teams.cpu.members.forEach(function (m) { ct += m.alive ? m.hp / m.maxHp : 0; });
      this._emit({ type: 'banner', text: 'TIME UP', sub: '', cls: 'ko' });
      this._matchEnd(pt >= ct ? 'player' : 'cpu');
      return;
    }
    const winnerSide = pp >= ep ? 'player' : 'cpu';
    const loserSide = winnerSide === 'player' ? 'cpu' : 'player';
    const loser = this.teams[loserSide].members[this.teams[loserSide].active];
    this._emit({ type: 'banner', text: 'TIME UP', sub: '', cls: 'ko' });
    FH.Audio.announce('ko');
    if (loser) { loser.alive = false; loser.pendingKO = true; loser.state = 'defeat'; loser.stateF = 0; }
    this.state = 'ko'; this.koF = 70; this._koProcessed = false; this.koLoser = loser;
    const startYaw = Math.atan2(this.camera.position.x - loser.pos.x, this.camera.position.z - loser.pos.z);
    this.cam.startCine('ko', 2.0, { loser: loser, startYaw: startYaw });
  };

  Battle.prototype._matchEnd = function (winnerSide) {
    this.state = 'matchEnd'; this.endF = 0; this.matchWinner = winnerSide;
    this.slowmoT = 0.9;
    const w = this.teams[winnerSide].members[this.teams[winnerSide].active];
    const l = this.teams[winnerSide === 'player' ? 'cpu' : 'player'].members[this.teams[winnerSide === 'player' ? 'cpu' : 'player'].active];
    ['player', 'cpu'].forEach(function (side) {
      const m = this.activeOf(side);
      if (m && m.alive) { m.state = side === winnerSide ? 'victory' : 'defeat'; m.stateF = 0; m.vel.set(0, 0, 0); m.mvx = 0; m.mvz = 0; }
    }, this);
    this.projectiles.forEach(function (p) { p.dead = true; });
    const startYaw = Math.atan2(this.camera.position.x - w.pos.x, this.camera.position.z - w.pos.z);
    this.cam.startCine('victory', 3.0, { winner: w, startYaw: startYaw });
    const isWin = winnerSide === 'player';
    FH.Audio.announce(isWin ? 'win' : 'lose');
    FH.Audio.sfx(isWin ? 'victory' : 'defeat');
    // v2: Suno 승리 팡파레(16.8초) 우선, 패배는 기존 스팅 유지
    FH.Audio.playSting(isWin ? 'bgm_victory_suno' : 'heroes_victory', isWin ? 0.72 : 0.6);
    if (isWin) FH.Audio.voice(w.hero.id);
    this.result = {
      win: isWin, winnerSide: winnerSide, mode: this.mode,
      heroId: this.playerActive() ? this.playerActive().hero.id : null,
      opponentId: l ? l.hero.id : null,
      playerTeam: this.teams.player.members.map(function (m) { return m.hero.id; }),
      cpuTeam: this.teams.cpu.members.map(function (m) { return m.hero.id; }),
      team: this.teams.player.members.map(function (m) { return m.hero.id; }),
      arenaId: this.arenaId, difficulty: this.difficulty,
      time: Math.round(this.matchTime * 10) / 10,
      bestCombo: this.bestCombo, damageDealt: this.damageDealt,
      roundsWon: this.teams.player.roundsWon, roundsLost: this.teams.cpu.roundsWon,
      winnerHero: w ? w.hero.id : null
    };
  };

  /* ---------------- Rig 동기화 ---------------- */
  Battle.prototype._rigStateFor = function (m) {
    switch (m.state) {
      case 'light': case 'heavy': case 'special': case 'ultimate':
        return m.state;
      case 'block': return 'block';
      case 'guardBreak': return 'hit';
      case 'dodge': return 'dodge';
      case 'hit': return 'hit';
      case 'knockback': return 'knockback';
      case 'knockdown': case 'ko': return 'knockdown';
      case 'getup': return 'getup';
      case 'tagIn': return 'tagIn';
      case 'victory': return 'victory';
      case 'defeat': return 'defeat';
      default:
        if (!m.grounded) return 'jump';
        const sp = Math.hypot(m.mvx, m.mvz);
        if (sp > m.stats.spd * 0.72) return 'run';
        if (sp > 0.35) return 'walk';
        return 'idle';
    }
  };

  /* [v7.15 · 2026-12-29] 활성 파이터 가시성 자가 치유 — 어떤 경로로도 현재 조작 중인 캐릭터가
     투명해지지 않도록 매 프레임 보정한다(교체·연계·KO 투입 경합, 컨텍스트 복구 후 등). */
  Battle.prototype._ensureActiveVisible = function () {
    for (let ti = 0; ti < 2; ti++) {
      const team = this.teams[ti === 0 ? 'player' : 'cpu'];
      if (!team) continue;
      const act = team.members[team.active];
      if (act && act.alive && !act.assisting && act.rig && act.rig.group && act.rig.group.visible === false) {
        act.rig.group.visible = true;
        if (act.rig.group.position) act.rig.group.position.set(act.pos.x, act.y || 0, act.pos.z);
      }
      for (let i = 0; i < team.members.length; i++) {
        const m = team.members[i];
        if (m === act || m.assisting || !m.rig || !m.rig.group) continue;
        if (m.rig.group.visible) m.rig.group.visible = false;
      }
    }
  };

  Battle.prototype._updateRigsOnly = function (dt) {
    this._ensureActiveVisible();
    const members = [];
    ['player', 'cpu'].forEach(function (side) { this.teams[side].members.forEach(function (m) { members.push(m); }); }, this);
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      if (!m.rig.group.visible || m.assisting) continue;
      const rs = this._rigStateFor(m);
      if (m.rig.state !== rs) {
        if (rs === 'light' || rs === 'heavy' || rs === 'special' || rs === 'ultimate') {
          m.rig.setState(rs, m.move ? m.move.total / 60 : 0.5, m.move || { startup: 5, active: 4, recovery: 9 });
        } else if (rs === 'dodge') {
          m.rig.setState('dodge', (C.DODGE.startup + C.DODGE.invuln + C.DODGE.recovery) / 60);
        } else if (rs === 'getup') {
          m.rig.setState('getup', 26 / 60);
        } else if (rs === 'tagIn') {
          m.rig.setState('tagIn', 24 / 60);
        } else {
          m.rig.setState(rs, 0);
        }
      }
      // 걷기/달리기 위상
      let ctx = {};
      if (rs === 'walk' || rs === 'run') {
        const sp = Math.hypot(m.mvx, m.mvz);
        m.animPhase += sp * dt * (rs === 'run' ? 2.6 : 3.4);
        ctx.phase = m.animPhase;
      } else if (rs === 'jump') { ctx.vy = m.vy; }
      m.rig.update(dt, ctx);
      m.rig.group.position.set(m.pos.x, m.y || 0, m.pos.z);   /* 점프·호버 높이(m.y)를 3D 모델에 반영 */
      m.rig.group.rotation.y = m.facing;
      m.rig.group.visible = true;
    }
  };

  Battle.prototype._updateRigsStill = function () {
    // 히트스톱 프레임: 포즈 유지 (rig 갱신 안 함)
  };

  /* ---------------- HUD 상태 ---------------- */
  Battle.prototype.hudState = function () {
    const p = this.playerActive(), e = this.enemyActive('player');
    const mk = function (m) {
      if (!m) return null;
      return { id: m.hero.id, name: m.hero.name, hp: m.hp, maxHp: m.maxHp, hpPct: Math.max(0, m.hp / m.maxHp), gauge: m.gauge, alive: m.alive, type: m.hero.type, colors: m.hero.colors, state: m.state,
        guard: m.guard, guardMax: m.guardMax, guardPct: Math.max(0, m.guard / m.guardMax), heat: m.heat, heatMax: C.HEAT.max, overheatF: m.overheatF, ranged: m.hero.style === 'ranged', trait: m.hero.trait.name,
        y: +(m.y || 0).toFixed(3), vy: +(m.vy || 0).toFixed(2), grounded: !!m.grounded,
        hoverClass: m.hoverClass || 'glide', hoverT: +(m.hoverT || 0).toFixed(2), hoverMax: m.hoverMax || 0, hovering: !!m.hovering };
    };
    const teamOf = function (side) {
      const t = this.teams[side];
      return { active: t.active, swapCd: t.swapCd, assistCd: t.assistCd, members: t.members.map(function (m) { return { id: m.hero.id, name: m.hero.name, hp: m.hp, maxHp: m.maxHp, alive: m.alive, gauge: m.gauge, type: m.hero.type }; }) };
    }.bind(this);
    return {
      state: this.state, round: this.round, totalRounds: this.roundsConfig,
      time: Math.max(0, Math.ceil(this.roundTimeF / 60)),
      player: mk(p), enemy: mk(e),
      playerTeam: teamOf('player'), cpuTeam: teamOf('cpu'),
      combo: p ? p.comboCount : 0, comboWindow: p ? p.comboWindow : 0,
      roundsWon: this.teams.player.roundsWon, roundsLost: this.teams.cpu.roundsWon,
      mode: this.mode, gate: (p && p.gauge >= C.ULT_MAX),
      buffer: { jump: this.buf.jump, light: this.buf.light, heavy: this.buf.heavy, special: this.buf.special, dodge: this.buf.dodge, ultimate: this.buf.ultimate, assist: this.buf.assist, swapF: this.bufSwapF }
    };
  };

  Battle.prototype.dispose = function () {
    this._paused = true;
    this.fx.clear();
    /* [v2.1] 투사체 메시의 지오메트리·재질 반납 (씬 제거만 하던 누수 수정) */
    this.projectiles.forEach(function (p) {
      const m = p.mesh; if (!m) return;
      if (m.parent) m.parent.remove(m);
      try {
        if (m.traverse) m.traverse(function (o) {
          if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
          const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
          ms.forEach(function (mm) { try { mm.dispose(); } catch (e) {} });
        });
      } catch (e) {}
    });
    this.projectiles.length = 0;
    ['player', 'cpu'].forEach(function (side) { this.teams[side].members.forEach(function (m) { m.rig.dispose(); }); }, this);
    if (this.arena) {
      /* [v2.1] 아레나 지오메트리·재질·CanvasTexture 반납 (매 경기 새로 build 되므로 누적 방지) */
      try { if (FH.Arena && FH.Arena.dispose) FH.Arena.dispose(this.arena); } catch (e) {}
      if (this.arena.group && this.arena.group.parent) this.arena.group.parent.remove(this.arena.group);
    }
  };

  FH.Battle = Battle;
})(window);
