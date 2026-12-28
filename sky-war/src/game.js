/* HEROES: SKY WAR — game.js : 핵심 게임 루프 (플레이어·적 편대·탄막·보스 AI·아이템·궁극기·충돌 판정) */
(function () {
  'use strict';
  var SW = window.SW;
  var TAU = SW.TAU, DEG = SW.DEG;

  var game = SW.game = { G: null, running: false };
  var G = null;

  function hexOf(c) {
    if (typeof c === 'number') return c;
    if (!c) return 0xffffff;
    var v = parseInt(String(c).replace('#', ''), 16);
    return isFinite(v) ? v : 0xffffff;
  }
  /* 3D 연출 훅 (gfx3d.js fxPlay) — 2D 폴백에서는 조용히 무시된다 */
  function fx3(kind, o) { if (SW.g3 && SW.g3.fxPlay) { try { SW.g3.fxPlay(kind, o); } catch (e) { } } }

  var input = SW.input = {
    keys: {},
    ptr: { down: false, id: -1, sx: 0, sy: 0, cx: 0, cy: 0, ox: 0, oy: 0 }
  };

  /* ============================================================
   *  런(run) 생성 · 시작
   * ============================================================ */
  function createRun(shipId, stageIdx) {
    var ship = SW.shipById(shipId);
    var st = SW.STAGES[stageIdx]; if (!st) { stageIdx = 0; st = SW.STAGES[0]; }
    var v = SW.view;
    var P = {
      x: 0, y: v.minY + 6, vx: 0, bank: 0,
      hp: ship.hp, maxHp: ship.hp, inv: 2.2,
      shield: ship.startShield || 0, maxShield: 3,
      weapon: 1, missiles: ship.startMissiles || 0, maxMissiles: 3,
      wingT: 0, wingMax: 2,
      droneT: 0, droneN: 0, droneStyle: '',
      ult: 0, ultOn: false, ultT: 0, ultDur: 0, ultTick: 0, ultSlashT: 0,
      sp1: 0, sp2: 0, sp1Max: ship.specials[0].cd, sp2Max: ship.specials[1].cd,
      boostT: 0, boostSpd: 1, boostRate: 1, guardT: 0, fortT: 0,
      fireT: 0.1, subT: 0.4, hitFx: 0, thrust: 0, r: 1.3,
      alive: true
    };
    G = {
      ship: ship, shipId: ship.id, stageIdx: stageIdx, stage: st,
      active: true, paused: false, over: false,
      time: 0, stageTime: 0, mode: 'waves', modeT: 0,
      score: 0, kills: 0, dmgTaken: 0, shots: 0, hits: 0,
      player: P,
      enemies: [], ebullets: [], pbullets: [], items: [], parts: [], beams: [], chains: [], shocks: [], floaters: [], wings: [], drones: [],
      boss: null, waves: SW.buildWaves(stageIdx), waveIdx: 0, timers: [],
      slowT: 0, shake: 0, flash: 0, speedMul: 0, timeScale: 1, god: false,
      ultWave: 0, ultWaveT: 0, ultShockT: 0, empT: 0, specCast: { tac: 0, sup: 0, ult: 0 },
      tremor: null, calmT: 0, ultBomb: 0, ultBombT: 0, ultSweepT: 0,
      hitstopT: 0, hitstopN: 0, hitstopLast: 0,   /* [v0.7.0 Phase 2] 히트스톱 */
      nextId: 1
    };
    game.G = G;
    input.ptr.down = false;
    input.keys = {};
    return G;
  }

  game.start = function (shipId, stageIdx) {
    createRun(shipId, stageIdx);
    SW.measure();
    if (SW.g3) { SW.g3.attract = false; SW.g3.setPlayer(G.ship); SW.g3.setTheme(G.stage.theme); }
    game.running = true;
    return G;
  };

  game.stop = function () { if (G) { G.active = false; G.paused = false; } game.running = false; };
  game.clear = function () { if (G) { G.active = false; G.paused = false; } G = null; game.G = null; game.running = false; };

  /* ============================================================
   *  프레임 틱 (고정 서브스텝)
   * ============================================================ */
  game.tick = function (dt) {
    if (!G || !G.active || G.paused) return;
    var ts = G.timeScale || 1;
    var rdt = Math.min(0.1, dt);
    /* 미세 진동은 항상 실시간으로 감쇠한다(슬로우모션·시네마틱 중에도 120~180ms 안에 끝) */
    if (G.tremor && G.tremor.t > 0) G.tremor.t = Math.max(0, G.tremor.t - rdt);
    /* [v0.7.0 Phase 2] 히트스톱 — 타격 임팩트 순간 20~90ms 시뮬레이션 정지(VIBE_SCALE 0.60 진동 원칙과 무관).
       프레임을 통째로 버리지 않고 히트스톱 시간만큼만 시뮬레이션을 줄이며, EMP/슬로우 타이머는 실시간으로 진행한다. */
    if (G.hitstopT > 0) {
      var hs = Math.min(rdt, G.hitstopT);
      G.hitstopT = Math.max(0, G.hitstopT - hs);
      if (G.empT > 0) G.empT = Math.max(0, G.empT - hs);
      if (G.slowT > 0) G.slowT = Math.max(0, G.slowT - hs);
      rdt -= hs;
      if (rdt <= 0.0005) return;
    }
    /* 초레어 시네마틱: 실시간으로 2.4초간 진행하면서 게임 시뮬레이션은 0.45배 슬로우모션 */
    if (G.cine && G.cine.t > 0) { G.cine.t -= Math.min(0.25, dt); ts *= 0.45; if (G.cine.t <= 0) G.cine = null; }
    var rem = rdt * ts;
    var guard = 0;
    while (rem > 0.0001 && guard++ < 24) {
      var h = Math.min(rem, 1 / 60);
      step(h);
      rem -= h;
      if (!G || !G.active) break;
    }
  };

  function later(delay, fn) { G.timers.push({ t: G.time + delay, fn: fn }); }

  /* ============================================================
   *  스텝
   * ============================================================ */
  function step(dt) {
    G.time += dt; G.stageTime += dt; G.modeT += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 3.4);
    if (G.calmT > 0) G.calmT = Math.max(0, G.calmT - dt);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 3.0);
    if (G.slowT > 0) { G.slowT -= dt; if (G.slowT < 0) G.slowT = 0; }
    if (G.empT > 0) { G.empT -= dt; if (G.empT < 0) G.empT = 0; }

    /* 예약 타이머 */
    for (var ti = G.timers.length - 1; ti >= 0; ti--) {
      var tm = G.timers[ti];
      if (tm && G.time >= tm.t) { G.timers.splice(ti, 1); try { tm.fn(); } catch (e) { } }
    }

    /* 모드 진행 */
    if (G.mode === 'waves' && G.player.alive) {
      while (G.waveIdx < G.waves.length && G.stageTime >= G.waves[G.waveIdx].t) {
        spawnFormation(G.waves[G.waveIdx]); G.waveIdx++;
      }
      if (G.stageTime >= G.stage.length) {
        G.mode = 'bossIn'; G.modeT = 0;
        SW.audio.sfx('boss_warn');
        if (SW.hooks.onBossWarn) SW.hooks.onBossWarn(G.stage.boss);
      }
    } else if (G.mode === 'bossIn') {
      if (G.modeT >= 2.0) spawnBoss();
    } else if (G.mode === 'clear') {
      if (G.modeT >= 2.1) finishStage();
    } else if (G.mode === 'dead') {
      if (G.modeT >= 1.8) finishGameOver();
    }

    if (G.mode === 'dead' && G.modeT >= 1.8) { updateFx(dt); return; }

    updatePlayer(dt);
    updateUlt(dt);
    updateSpecials(dt);
    updateWings(dt);
    updateDrones(dt);
    updateEnemies(dt);
    if (G.boss) updateBoss(G.boss, dt);
    updatePBullets(dt);
    updateEBullets(dt);
    updateShocks(dt);
    updateItems(dt);
    updateFx(dt);

    /* 정리 */
    for (var i = G.enemies.length - 1; i >= 0; i--) {
      if (G.enemies[i].dead) {
        var e = G.enemies[i]; G.enemies.splice(i, 1);
        if (SW.g3) SW.g3.removeEnemy(e);
      }
    }
    if (G.boss && G.boss.gone && G.boss._h) { SW.g3 && SW.g3.removeBoss(G.boss); }
    /* 멀티플레이 확장 훅: 실제(realtime) 전송이 붙었을 때만 15Hz 스냅샷 전송 */
    if (SW.multiplayer && SW.multiplayer.syncFrame) SW.multiplayer.syncFrame(G, dt);
  }

  /* ============================================================
   *  플레이어
   * ============================================================ */
  function updatePlayer(dt) {
    var p = G.player, v = SW.view;
    if (!p.alive) return;
    if (p.inv > 0) p.inv -= dt;
    /* 필살기 쿨다운·지원 버프 타이머 */
    if (p.sp1 > 0) { p.sp1 = Math.max(0, p.sp1 - dt); if (p.sp1 <= 0) SW.audio.sfx('ult_ready'); }
    if (p.sp2 > 0) { p.sp2 = Math.max(0, p.sp2 - dt); if (p.sp2 <= 0) SW.audio.sfx('ult_ready'); }
    if (p.boostT > 0) { p.boostT -= dt; if (p.boostT <= 0) { p.boostT = 0; p.boostSpd = 1; p.boostRate = 1; } }
    if (p.guardT > 0) p.guardT = Math.max(0, p.guardT - dt);
    if (p.fortT > 0) p.fortT = Math.max(0, p.fortT - dt);

    var k = input.keys;
    var kx = ((k['KeyD'] || k['ArrowRight']) ? 1 : 0) - ((k['KeyA'] || k['ArrowLeft']) ? 1 : 0);
    var ky = ((k['KeyW'] || k['ArrowUp']) ? 1 : 0) - ((k['KeyS'] || k['ArrowDown']) ? 1 : 0);
    var spd = G.ship.speed * (p.ultOn && G.ship.id === 'vibra' ? 1.25 : 1) * (p.boostT > 0 ? (p.boostSpd || 1) : 1);
    var prevX = p.x;
    if (kx || ky) {
      var L = Math.sqrt(kx * kx + ky * ky);
      p.x += kx / L * spd * dt; p.y += ky / L * spd * dt;
      input.ptr.down = false;
    } else if (input.ptr.down) {
      var ptr = input.ptr;
      var tx = ptr.ox + (ptr.cx - ptr.sx) / v.scale;
      var ty = ptr.oy - (ptr.cy - ptr.sy) / v.scale;
      var kk = Math.min(1, dt * 42);
      p.x += (tx - p.x) * kk; p.y += (ty - p.y) * kk;
    }
    p.x = SW.clamp(p.x, v.minX, v.maxX);
    p.y = SW.clamp(p.y, v.minY, v.maxY);
    p.vx = SW.lerp(p.vx, (p.x - prevX) / Math.max(dt, 0.001), Math.min(1, dt * 14));
    p.bank = SW.lerp(p.bank, SW.clamp(p.vx / 72, -0.55, 0.55), Math.min(1, dt * 12));
    p.thrust = SW.lerp(p.thrust, ky > 0 ? 1 : 0, Math.min(1, dt * 8));
    if (p.hitFx > 0) p.hitFx -= dt;

    if (G.mode === 'clear' || G.mode === 'dead' || G.over) return;

    /* 자동 연사 */
    p.fireT -= dt;
    var rateMul = (p.ultOn && G.ship.id === 'vibra') ? 0.55 : 1;
    if (p.boostT > 0 && p.boostRate > 1) rateMul /= p.boostRate;
    if (p.fireT <= 0) {
      p.fireT = Math.max(0.03, G.ship.fireEvery * rateMul - (p.fireT < 0 ? -p.fireT : 0) * 0);
      fireMain();
      SW.audio.sfx('shoot_' + G.ship.id);
    }
    /* 보조 무기 */
    if (p.missiles > 0) {
      p.subT -= dt;
      if (p.subT <= 0) { p.subT = SUB_EVERY[G.ship.id] || 1; fireSub(); }
    }
  }

  var SUB_EVERY = { arc: 0.85, aegis: 0.9, storm: 1.15, vibra: 1.9, titan: 1.3 };

  function pb(x, y, vx, vy, dmg, r, kind, color, extra) {
    if (G.pbullets.length > 280) return null;
    var b = { x: x, y: y, vx: vx, vy: vy, dmg: dmg, r: r, kind: kind, color: color, life: 2.6, pierce: 0, chain: 0, chainDmg: 0, splash: 0, splashRatio: 0.5, homing: 0, lifeMax: 2.6 };
    if (extra) for (var key in extra) b[key] = extra[key];
    G.pbullets.push(b);
    G.shots++;
    return b;
  }

  function fanPB(x, y, n, arcDeg, speed, dmg, r, kind, color) {
    var arc = arcDeg * DEG;
    for (var i = 0; i < n; i++) {
      var a = -arc / 2 + (n === 1 ? 0 : arc * i / (n - 1));
      pb(x + Math.sin(a) * 0.5, y, Math.sin(a) * speed, Math.cos(a) * speed, dmg, r, kind, color);
    }
  }

  function fireMain() {
    var p = G.player, lv = p.weapon, x = p.x, y = p.y + 2.7, id = G.ship.id;
    if (id === 'arc') {
      var sp = 86, c1 = '#ffe08a', c2 = '#ffb84a';
      pb(x - 0.8, y, 0, sp, 5, 0.6, 'bolt', c1);
      pb(x + 0.8, y, 0, sp, 5, 0.6, 'bolt', c1);
      if (lv >= 2) pb(x, y + 0.9, 0, sp, 5, 0.6, 'bolt', '#fff2c0');
      if (lv >= 3) { pb(x - 1.35, y - 0.4, -12, sp, 4.4, 0.55, 'bolt', c2); pb(x + 1.35, y - 0.4, 12, sp, 4.4, 0.55, 'bolt', c2); }
      if (lv >= 4) { pb(x - 0.3, y + 0.5, -3, sp, 5, 0.55, 'bolt', c1); pb(x + 0.3, y + 0.5, 3, sp, 5, 0.55, 'bolt', c1); }
      if (lv >= 5) { pb(x - 1.9, y - 0.9, -22, sp * 0.94, 4.6, 0.55, 'bolt', c2); pb(x + 1.9, y - 0.9, 22, sp * 0.94, 4.6, 0.55, 'bolt', c2); }
    } else if (id === 'aegis') {
      var s2 = 56, d2 = 5, cA = '#7fe0ff';
      if (lv <= 1) fanPB(x, y, 3, 22, s2, d2, 0.9, 'disc', cA);
      else if (lv === 2) fanPB(x, y, 5, 42, s2, d2, 0.9, 'disc', cA);
      else if (lv === 3) fanPB(x, y, 5, 42, s2, 6.2, 0.9, 'disc', cA);
      else if (lv === 4) fanPB(x, y, 7, 60, s2, 6, 0.9, 'disc', cA);
      else { fanPB(x, y, 7, 64, s2, 6, 0.9, 'disc', cA); pb(x - 1.2, y - 0.6, -s2 * 0.95, 0, 5, 0.9, 'disc', '#bfefff'); pb(x + 1.2, y - 0.6, s2 * 0.95, 0, 5, 0.9, 'disc', '#bfefff'); }
    } else if (id === 'storm') {
      var s3 = 46, d3 = 10, cS = '#8ff0ff';
      var ch = 1 + Math.floor(lv / 2), chD = 6 + lv;
      if (lv === 1) pb(x, y, 0, s3, d3, 1.05, 'arc', cS, { chain: ch, chainDmg: chD });
      else if (lv === 2) { pb(x - 0.5, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x + 0.5, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); }
      else if (lv === 3) { pb(x - 0.55, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x + 0.55, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x - 1.0, y - 0.4, -10, s3, 8, 0.9, 'arc', '#c8fbff', { chain: ch, chainDmg: chD }); pb(x + 1.0, y - 0.4, 10, s3, 8, 0.9, 'arc', '#c8fbff', { chain: ch, chainDmg: chD }); }
      else if (lv === 4) { pb(x, y + 0.6, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x - 0.55, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x + 0.55, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x - 1.0, y - 0.4, -10, s3, 8, 0.9, 'arc', '#c8fbff', { chain: ch, chainDmg: chD }); pb(x + 1.0, y - 0.4, 10, s3, 8, 0.9, 'arc', '#c8fbff', { chain: ch, chainDmg: chD }); }
      else { pb(x, y + 0.6, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x - 0.55, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x + 0.55, y, 0, s3, d3, 1.0, 'arc', cS, { chain: ch, chainDmg: chD }); pb(x - 1.0, y - 0.4, -10, s3, 8, 0.9, 'arc', '#c8fbff', { chain: ch, chainDmg: chD }); pb(x + 1.0, y - 0.4, 10, s3, 8, 0.9, 'arc', '#c8fbff', { chain: ch, chainDmg: chD }); pb(x - 1.65, y - 0.9, -19, s3, 8, 0.9, 'arc', '#9fe0ff', { chain: ch, chainDmg: chD }); pb(x + 1.65, y - 0.9, 19, s3, 8, 0.9, 'arc', '#9fe0ff', { chain: ch, chainDmg: chD }); }
    } else if (id === 'vibra') {
      var s4 = 98, d4 = 3.2, cV = '#9df7e0';
      if (lv === 1) pb(x, y, 0, s4, d4, 0.42, 'kinetic', cV);
      else if (lv === 2) { pb(x - 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); pb(x + 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); }
      else if (lv === 3) { pb(x - 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); pb(x + 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); pb(x - 0.9, y - 0.3, -8, s4, 3, 0.4, 'kinetic', '#b06bff'); pb(x + 0.9, y - 0.3, 8, s4, 3, 0.4, 'kinetic', '#b06bff'); }
      else if (lv === 4) { pb(x, y + 0.4, 0, s4, d4, 0.42, 'kinetic', cV); pb(x - 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); pb(x + 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); pb(x - 0.9, y - 0.3, -8, s4, 3, 0.4, 'kinetic', '#b06bff'); pb(x + 0.9, y - 0.3, 8, s4, 3, 0.4, 'kinetic', '#b06bff'); }
      else { pb(x, y + 0.4, 0, s4, d4, 0.42, 'kinetic', cV); pb(x - 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); pb(x + 0.36, y, 0, s4, d4, 0.42, 'kinetic', cV); pb(x - 0.9, y - 0.3, -8, s4, 3, 0.4, 'kinetic', '#b06bff'); pb(x + 0.9, y - 0.3, 8, s4, 3, 0.4, 'kinetic', '#b06bff'); pb(x - 1.05, y - 0.4, -16, s4, 3, 0.4, 'kinetic', '#b06bff'); pb(x + 1.05, y - 0.4, 16, s4, 3, 0.4, 'kinetic', '#b06bff'); }
    } else { /* titan */
      var s5 = 50, d5 = 15, cT = '#ffb347';
      var spl = lv >= 3 ? (lv >= 5 ? 4.2 : 3.5) : 0;
      if (lv === 1) pb(x, y, 0, s5, d5, 1.15, 'shell', cT, { splash: spl });
      else if (lv === 2) { pb(x - 0.62, y, 0, s5, d5, 1.15, 'shell', cT, { splash: spl }); pb(x + 0.62, y, 0, s5, d5, 1.15, 'shell', cT, { splash: spl }); }
      else if (lv === 3) { pb(x - 0.62, y, 0, s5, d5, 1.15, 'shell', cT, { splash: spl }); pb(x + 0.62, y, 0, s5, d5, 1.15, 'shell', cT, { splash: spl }); }
      else { pb(x - 0.62, y, 0, s5, d5, 1.15, 'shell', cT, { splash: spl }); pb(x + 0.62, y, 0, s5, d5, 1.15, 'shell', cT, { splash: spl }); pb(x - 1.25, y - 0.4, -8, s5, 12, 1.05, 'shell', '#ffd27a', { splash: spl }); pb(x + 1.25, y - 0.4, 8, s5, 12, 1.05, 'shell', '#ffd27a', { splash: spl }); }
    }
  }

  function fireSub() {
    var p = G.player, n = p.missiles, id = G.ship.id, x = p.x, y = p.y + 1.2;
    if (id === 'arc') {
      for (var i = 0; i < n; i++) {
        var side = (i % 2 ? 1 : -1);
        pb(x + side * 1.6, y, side * 16, 26, 15, 0.6, 'missile', '#ffd166', { homing: 5.5, speed: 46, life: 2.5, splash: 2.2, splashRatio: 0.5 });
      }
      SW.audio.sfx('missile');
    } else if (id === 'aegis') {
      for (var j = 0; j < n; j++) {
        var sd = (j % 2 ? 1 : -1);
        pb(x + sd * 1.8, y, sd * 20, 30, 11, 0.7, 'disc', '#bfefff', { homing: 4, speed: 42, life: 2.4 });
      }
      SW.audio.sfx('missile');
    } else if (id === 'storm') {
      var tgt = nearestEnemy(x, y, 80);
      var tx, ty;
      if (tgt) { tx = tgt.x; ty = tgt.y; }
      else if (G.boss && !G.boss.dead) { tx = G.boss.x + SW.rand(-G.boss.rx * 0.6, G.boss.rx * 0.6); ty = G.boss.y; }
      else return;
      chainBolt(x, y, tx, ty, 18, '#8ff0ff');
      areaDamage(tx, ty, 3.6, 18);
      SW.audio.sfx('hit');
    } else if (id === 'vibra') {
      G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 13 + n * 2.5, t: 0, dur: 0.55, dmg: 8 + n * 3, color: '#39f3c8', hit: {}, bossHit: false });
      SW.audio.sfx('ui_back');
    } else { /* titan */
      for (var m = 0; m < n; m++) {
        var off = (m - (n - 1) / 2) * 0.9;
        pb(x + off * 1.2, y - 0.3, off * 5, 44, 26, 0.9, 'rocket', '#ff8a3c', { splash: 5.0, splashRatio: 0.6, life: 1.6 });
      }
      SW.audio.sfx('missile');
    }
  }

  function nearestEnemy(x, y, maxD) {
    var best = null, bd = maxD ? maxD * maxD : 1e9;
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (e.dead) continue;
      var d = SW.dist2(x, y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /* ============================================================
   *  미세 진동 — 필살기·전술·지원 발동 순간의 장면 떨림 + 햅틱
   *   · v0.5.2 진동 -40%: tremor 진폭 ×0.60 (1.2~2.1px) · 햅틱 펄스 길이 ×0.60 (core.js SW.HAPTIC_PATTERNS)
   *   · 화면: 1.2~2.1px 진폭, 120~220ms 감쇠 (대형 G.shake 흔들림과 별개 · G.shake 난사 없음)
   *   · 햅틱: HEROES VIB_PATTERNS ×0.60
   *           전술 [14,8,14] · 지원 [20,12,24] · 필살 [33,18,54,18,84] · 초레어 시네마틱 [48,30,96,30,144,36,192]
   * ============================================================ */
  function microVibe(ampPx, ms, kind, haptic) {
    if (!G) return;
    ampPx = SW.clamp(+ampPx || 1.44, 1.2, 2.1);
    ms = SW.clamp(+ms || 150, 120, 220);
    G.tremor = { t: ms / 1000, dur: ms / 1000, amp: ampPx, kind: kind || 'spec' };
    G.calmT = Math.max(G.calmT || 0, ms / 1000 + 0.12);
    if (haptic !== false && SW.haptic) SW.haptic.micro(kind || 'tac');
  }

  /* [v0.7.0 Phase 2] 히트스톱·카메라 펀치 — 일반 잡몹 연사에는 넣지 않고 큰 격파·보스·피격에만 짧게 */
  function hitstop(sec) {
    if (!G) return;
    sec = SW.clamp(+sec || 0.03, 0.015, 0.09);
    if (G.hitstopT < sec) G.hitstopT = sec;
    G.hitstopN = (G.hitstopN || 0) + 1;
    G.hitstopLast = +sec.toFixed(3);
  }
  function camPunch(amp, dur) {
    if (SW.g3 && SW.g3.punchCam) { try { SW.g3.punchCam(amp, dur); } catch (e) { } }
  }

  /* ============================================================
   *  궁극기
   * ============================================================ */
  function addUlt(v) {
    var p = G.player; if (!p.alive) return;
    if (p.ult >= 100) return;
    p.ult = Math.min(100, p.ult + v);
    if (p.ult >= 100) { SW.audio.sfx('ult_ready'); floater(p.x, p.y + 6, 'ULT READY', '#c07bff', 3.4); if (SW.haptic) SW.haptic.event('ready'); }
  }

  game.tryUlt = function () {
    if (!G || !G.active || G.paused || G.over) return false;
    var p = G.player;
    if (!p.alive || p.ult < 100 || p.ultOn) return false;
    var id = G.ship.id, v = SW.view;
    p.ult = 0; p.ultOn = true; p.ultTick = 0;
    G.specCast.ult++;
    SW.audio.sfx('ult');
    G.flash = Math.max(G.flash, 0.7);
    microVibe(1.92, 200, 'ult');
    camPunch(0.85, 0.26);
    if (id === 'arc') {
      /* ARC — 초대형 궤도 레이저 스윕: 화면 전체 높이의 거대 빔이 좌우로 쓸어버린다 */
      p.ultDur = 2.8; G.ultSweepT = 0;
      G.beams.push({ k: 'pbeam', owner: 'ult', x: p.x, y: p.y, w: 7.2, halfW: 4.0, dmg: 26, tickEvery: 0.06, t: 0, dur: 2.8, tick: 0, ult: true, full: true, sweep: true, sweepT: 0, sweepAmp: Math.max(8, v.playHalf - 3.2), sweepHz: 0.55, color: 'rgba(255,214,110,0.88)' });
      fx3('beam', { x: p.x, y: -50, w: 5.6, len: 100, dur: 0.7, color: 0xffc24a });
      fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 24, dur: 0.8, color: 0xffe08a });
      fx3('flash', { x: p.x, y: p.y, r: 5, dur: 0.4, color: 0xfff2c0 });
    } else if (id === 'aegis') {
      /* AEGIS — 이지스 노바: 3중 확산 충격파 + 전화면 플라즈마 폭격 + 무적 방어막 */
      p.ultDur = 2.4; G.ultBomb = 9; G.ultBombT = 0.12;
      for (var i = 0; i < 3; i++) G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 48, t: -i * 0.32, dur: 1.35, dmg: 80, color: '#7fe0ff', hit: {}, bossHit: false, ult: true });
      p.inv = Math.max(p.inv, 4.4);
      fx3('ring', { x: p.x, y: p.y, r0: 4, r1: 50, dur: 1.3, color: 0x7fe0ff });
      fx3('ring', { x: p.x, y: p.y, r0: 2, r1: 70, dur: 1.8, color: 0xbfefff });
      fx3('dome', { x: p.x, y: p.y, r: 7.6, dur: 4.4, color: 0x7fe0ff, follow: true });
    } else if (id === 'storm') {
      /* STORM — 묠니르 폭풍: 2.8초간 22연속 추적 연쇄 낙뢰 폭풍 */
      p.ultDur = 2.8;
      fx3('ring', { x: p.x, y: p.y, r0: 2.5, r1: 22, dur: 0.7, color: 0x8ff0ff });
      fx3('flash', { x: p.x, y: p.y, r: 4.5, dur: 0.4, color: 0xc8fbff });
    } else if (id === 'vibra') {
      /* VIBRA — 팬서 러시: 슬로우 + 분신 연쇄 참격 + 연사 2배 */
      p.ultDur = 3.2; G.slowT = Math.max(G.slowT, 3.2); G.ultShockT = 0; p.ultSlashT = 0;
      fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 26, dur: 0.7, color: 0x39f3c8 });
      fx3('ring', { x: p.x, y: p.y, r0: 2, r1: 40, dur: 1.1, color: 0xb06bff });
      fx3('dome', { x: p.x, y: p.y, r: 5.4, dur: 3.2, color: 0x39f3c8, follow: true });
    } else if (id === 'titan') {
      /* TITAN — 타이탄 브레이커: 방어막 + 3연속 중력파 충격 */
      p.ultDur = 2.4; G.ultWave = 0; G.ultWaveT = 0.05;
      fx3('flash', { x: p.x, y: p.y, r: 5, dur: 0.5, color: 0xffb347 });
      fx3('dome', { x: p.x, y: p.y, r: 8.6, dur: 2.5, color: 0xffb347, follow: true });
    }
    p.ultT = p.ultDur;
    p.inv = Math.max(p.inv, p.ultDur + 0.3);
    G.calmT = Math.max(G.calmT || 0, p.ultDur + 0.25);
    floater(p.x, p.y + 6, G.ship.ultName, '#ffe9a8', 3.6);
    triggerCinematic();
    return true;
  };

  /* ============================================================
   *  필살기 1 · 2 (전술 특수기 / 지원기) — 쿨다운형
   * ============================================================ */
  game.trySpecial = function (slot) {
    if (!G || !G.active || G.paused || G.over) return false;
    var p = G.player;
    if (!p.alive) return false;
    if (slot === 3 || slot === 0 || slot === 'ult') return game.tryUlt();
    var sp = slot === 1 ? G.ship.specials[0] : (slot === 2 ? G.ship.specials[1] : null);
    if (!sp) return false;
    if (slot === 1) { if (p.sp1 > 0) return false; p.sp1 = sp.cd; }
    else { if (p.sp2 > 0) return false; p.sp2 = sp.cd; }
    G.specCast[slot === 1 ? 'tac' : 'sup']++;
    SW.audio.sfx(slot === 1 ? 'spec_tac' : 'spec_sup');
    G.flash = Math.max(G.flash, slot === 1 ? 0.34 : 0.42);
    microVibe(slot === 1 ? 1.44 : 1.56, slot === 1 ? 150 : 160, slot === 1 ? 'tac' : 'sup');
    camPunch(slot === 1 ? 0.45 : 0.52, 0.2);
    if (slot === 1) castTactical(sp, p); else castSupport(sp, p);
    floater(p.x, p.y + 6, sp.name, sp.color || '#ffe9a8', 3.0);
    triggerCinematic();
    return true;
  };

  /* ============================================================
   *  전술 EMP(TAC) · 지원 편대(SUP) — 기체별 설정
   *   · TAC(전술) = 적탄 전체 소거 + 적 사격 봉쇄(EMP) + 슬로우 모션 + 정밀 유도 미사일 일제 사격
   *   · SUP(지원) = 드론 편대(4기) 소환 + HULL 일부 회복 + 방어막 1기 전개 (+ 기체별 보호 필드)
   * ============================================================ */
  var TAC_CFG = {
    arc:   { n: 10, dmg: 16, r: 0.6,  kind: 'missile', color: '#ffd166', homing: 6.0, speed: 52, emp: 1.5, slow: 1.4 },
    aegis: { n: 8,  dmg: 15, r: 0.7,  kind: 'disc',    color: '#7fe0ff', homing: 5.0, speed: 46, emp: 2.0, slow: 1.4 },
    storm: { n: 8,  dmg: 14, r: 0.6,  kind: 'arc',     color: '#8ff0ff', homing: 5.5, speed: 48, emp: 2.2, slow: 1.4, chain: 2, chainDmg: 12 },
    vibra: { n: 12, dmg: 10, r: 0.45, kind: 'kinetic', color: '#9df7e0', homing: 7.0, speed: 60, emp: 1.5, slow: 1.9 },
    titan: { n: 6,  dmg: 28, r: 0.9,  kind: 'rocket',  color: '#ffb347', homing: 4.5, speed: 42, emp: 1.5, slow: 1.2, splash: 4.5 }
  };
  var SUP_CFG = {
    arc:   { n: 4, dur: 9,  heal: 20, color: '#7dff8a', kind: 'bolt',    every: 0.24, dmg: 6,  speed: 86, r: 0.5 },
    aegis: { n: 4, dur: 9,  heal: 25, color: '#7fe0ff', kind: 'disc',    every: 0.28, dmg: 6,  speed: 62, r: 0.8, guardT: 3.0 },
    storm: { n: 4, dur: 8,  heal: 18, color: '#c8fbff', kind: 'arc',     every: 0.36, dmg: 7,  speed: 70, r: 0.8, chain: 1, chainDmg: 5 },
    vibra: { n: 4, dur: 8,  heal: 18, color: '#b06bff', kind: 'kinetic', every: 0.16, dmg: 4,  speed: 90, r: 0.38 },
    titan: { n: 4, dur: 10, heal: 30, color: '#ffd27a', kind: 'shell',   every: 0.42, dmg: 12, speed: 64, r: 0.85, splash: 2.6, fortT: 2.5 }
  };
  /* 드론 편대 위치(플레이어 기준 상대 좌표) — 4기 편대 */
  var DRONE_OFFS = [[-7.6, 1.6], [7.6, 1.6], [-4.2, -3.6], [4.2, -3.6]];

  function castTactical(sp, p) {
    var id = G.ship.id, cfg = TAC_CFG[id] || TAC_CFG.arc;
    var col = cfg.color || sp.color || '#7fe9ff', hex = hexOf(col), i;
    /* 1) 전술 EMP — 적탄 전체 소거 · 적 사격 봉쇄 · 슬로우 모션 */
    G.empT = Math.max(G.empT, cfg.emp);
    G.slowT = Math.max(G.slowT, cfg.slow);
    G.calmT = Math.max(G.calmT || 0, cfg.slow + 0.4);
    clearBullets(true);
    if (G.boss && G.boss.beam) { removeBeam(G.boss.beam); G.boss.beam = null; }
    /* 2) EMP 펄스 연출 — 2D 충격파(피해 0) + 3D 링/슬로우 필드 돔 */
    G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 74, t: 0, dur: 0.75, dmg: 0, color: '#c8fbff', hit: {}, bossHit: true });
    G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 30, t: 0, dur: 0.55, dmg: 0, color: col, hit: {}, bossHit: true });
    fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 74, dur: 0.8, color: 0x9fe6ff });
    fx3('ring', { x: p.x, y: p.y, r0: 2, r1: 30, dur: 0.55, color: hex });
    fx3('dome', { x: p.x, y: p.y, r: 9.0, dur: cfg.slow, color: 0x9fdcff, follow: true });
    fx3('flash', { x: p.x, y: p.y, r: 4, dur: 0.35, color: 0xd8fbff });
    /* 3) 정밀 유도 미사일 일제 사격 — 기체별 탄종·수량 */
    for (i = 0; i < cfg.n; i++) {
      var side = (i % 2) ? 1 : -1, lane = (i - (cfg.n - 1) / 2);
      var extra = { homing: cfg.homing, speed: cfg.speed, life: 2.8 };
      if (cfg.chain) { extra.chain = cfg.chain; extra.chainDmg = cfg.chainDmg; }
      if (cfg.splash) { extra.splash = cfg.splash; extra.splashRatio = 0.5; }
      pb(p.x + side * 0.8, p.y + 1.4, side * (8 + Math.abs(lane) * 2.2), 22, cfg.dmg, cfg.r, cfg.kind, col, extra);
    }
    for (i = 0; i < 4; i++) fx3('flash', { x: p.x + (i - 1.5) * 1.4, y: p.y + 1.6, r: 1.6, dur: 0.22, color: hex });
    SW.audio.sfx('missile');
  }

  function castSupport(sp, p) {
    var id = G.ship.id, cfg = SUP_CFG[id] || SUP_CFG.arc;
    var col = cfg.color || sp.color || '#7fe0ff', hex = hexOf(col), i;
    /* 1) 드론 편대 소환 (4기 — 지속 편대 사격) */
    p.droneT = Math.max(p.droneT, cfg.dur);
    p.droneN = cfg.n;
    p.droneStyle = id;
    G.drones.length = 0;
    G.calmT = Math.max(G.calmT || 0, 1.1);
    /* 2) HULL 일부 회복 + 방어막 1기 전개 (+ 기체별 보호 필드) */
    var heal = Math.max(0, Math.min(cfg.heal, p.maxHp - p.hp));
    if (heal > 0) { p.hp += heal; floater(p.x, p.y + 9.5, 'HULL +' + Math.round(heal), '#7dff8a', 3.2); }
    var shBefore = p.shield;
    p.shield = Math.min(p.maxShield, p.shield + 1);
    if (p.shield > shBefore) floater(p.x + (heal > 0 ? 6.5 : 0), p.y + 9.5, 'SHIELD +' + p.shield, '#5fd8ff', 2.8);
    if (cfg.guardT) p.guardT = Math.max(p.guardT, cfg.guardT);
    if (cfg.fortT) p.fortT = Math.max(p.fortT, cfg.fortT);
    /* 3) 연출 — 2D 충격파 + 3D 링·돔·드론 등장 플래시 */
    G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 18, t: 0, dur: 0.55, dmg: 24, color: col, hit: {}, bossHit: false });
    G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 32, t: 0, dur: 0.85, dmg: 0, color: col, hit: {}, bossHit: true });
    fx3('ring', { x: p.x, y: p.y, r0: 2, r1: 20, dur: 0.6, color: hex });
    fx3('ring', { x: p.x, y: p.y, r0: 2, r1: 34, dur: 0.9, color: hex });
    fx3('flash', { x: p.x, y: p.y, r: 4, dur: 0.4, color: hex });
    if (cfg.guardT) fx3('dome', { x: p.x, y: p.y, r: 7.6, dur: cfg.guardT, color: 0x7fe0ff, follow: true });
    if (cfg.fortT) fx3('dome', { x: p.x, y: p.y, r: 6.4, dur: cfg.fortT, color: 0xffb347, follow: true });
    for (i = 0; i < cfg.n; i++) {
      var o = DRONE_OFFS[i % 4];
      fx3('flash', { x: p.x + o[0], y: p.y + o[1], r: 2.2, dur: 0.45, color: hex });
      fx3('ring', { x: p.x + o[0], y: p.y + o[1], r0: 0.8, r1: 5, dur: 0.45, color: hex });
    }
    SW.audio.sfx('shield');
  }

  /* ============================================================
   *  초레어 3D 시네마틱 — 필살기 사용 시 정확히 5% 확률 (SW.cinematic.chance = 0.05)
   *   · 기체별 2종 × 5기 = 10종: 슬로우모션 + 3D 카메라 줌/틸트 + 초대형 3D 이펙트 + 배너
   *   · QA: SW.cinematic.forceNext() → 다음 필살기에서 강제 발동
   * ============================================================ */
  function cineStep(cin, frac, fn) { later(Math.max(0, frac) * cin.dur * 0.45, fn); }

  function rareBlast() {
    if (!G) return;
    var i, e, dmgB = G.ship.id === 'titan' ? 900 : 650;
    for (i = 0; i < G.enemies.length; i++) { e = G.enemies[i]; if (!e.dead) damageEnemy(e, 280, { ult: true, color: '#ffffff' }); }
    if (G.boss && !G.boss.dead) damageBoss(G.boss, dmgB, { ult: true });
    clearBullets(true);
    G.flash = Math.max(G.flash, 0.8); microVibe(1.68, 170, 'ult', false);
  }

  var CINE_FX = {
    /* ---- ARC-01 ---- */
    arc_orbital: function (p, cin) {
      cineStep(cin, 0.02, function () {
        fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 72, dur: 1.8, color: 0x9fe6ff });
        fx3('flash', { x: p.x, y: p.y, r: 8, dur: 0.9, color: 0xfff2c0 });
        SW.audio.sfx('explode_b');
      });
      cineStep(cin, 0.09, function () {
        fx3('beam', { x: p.x, y: p.y - 6, w: 12, len: 140, dur: 2.1, color: 0xffd166 });
        fx3('beam', { x: p.x, y: p.y - 6, w: 4.5, len: 140, dur: 1.9, color: 0xffffff });
        rareBlast();
      });
      cineStep(cin, 0.46, function () { fx3('ring', { x: p.x, y: p.y + 12, r0: 34, r1: 4, dur: 0.8, color: 0xffe08a }); rareBlast(); });
      cineStep(cin, 0.76, function () { fx3('flash', { x: p.x, y: p.y + 20, r: 12, dur: 0.8, color: 0xffffff }); });
    },
    arc_twinlance: function (p, cin) {
      var ph = SW.view.playHalf;
      cineStep(cin, 0.02, function () {
        fx3('bolt', { x1: -ph - 4, y1: 56, x2: p.x, y2: p.y, w: 2.4, dur: 1.6, color: 0xffd166 });
        fx3('bolt', { x1: ph + 4, y1: 56, x2: p.x, y2: p.y, w: 2.4, dur: 1.6, color: 0xffd166 });
        fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 50, dur: 1.2, color: 0xffe08a });
        fx3('flash', { x: p.x, y: p.y, r: 6, dur: 0.8, color: 0xfff2c0 });
        rareBlast();
      });
      cineStep(cin, 0.36, function () {
        fx3('beam', { x: p.x, y: p.y, w: 6, len: 130, dur: 1.4, color: 0xffd166 });
        fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 44, dur: 0.9, color: 0xffffff });
        rareBlast();
      });
      cineStep(cin, 0.72, function () { fx3('flash', { x: p.x, y: p.y + 16, r: 9, dur: 0.6, color: 0x9fe6ff }); });
    },
    /* ---- AEGIS-02 ---- */
    aegis_golddome: function (p, cin) {
      cineStep(cin, 0.02, function () {
        fx3('ring', { x: p.x, y: p.y, r0: 4, r1: 60, dur: 1.6, color: 0xffd166 });
        fx3('dome', { x: p.x, y: p.y, r: 9, dur: 2.2, color: 0xffd166, follow: true });
        fx3('flash', { x: p.x, y: p.y, r: 6, dur: 0.7, color: 0xfff2c0 });
      });
      cineStep(cin, 0.13, function () { fx3('dome', { x: p.x, y: p.y, r: 15, dur: 2.0, color: 0xffe08a, follow: true }); fx3('ring', { x: p.x, y: p.y, r0: 6, r1: 46, dur: 1.1, color: 0xffe08a }); });
      cineStep(cin, 0.25, function () {
        fx3('dome', { x: p.x, y: p.y, r: 22, dur: 1.8, color: 0xfff2c0, follow: true });
        G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 42, t: 0, dur: 0.9, dmg: 120, color: '#ffd166', hit: {}, bossHit: false, ult: true });
        rareBlast();
      });
      cineStep(cin, 0.6, function () { rareBlast(); });
    },
    aegis_reflect: function (p, cin) {
      cineStep(cin, 0.02, function () {
        fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 70, dur: 1.5, color: 0xffe08a });
        fx3('dome', { x: p.x, y: p.y, r: 7.5, dur: 1.8, color: 0x7fe0ff, follow: true });
        fx3('flash', { x: p.x, y: p.y, r: 5, dur: 0.7, color: 0xffffff });
      });
      for (var k = 0; k < 6; k++) {
        (function (kk) {
          cineStep(cin, 0.1 + kk * 0.06, function () {
            var a = kk * Math.PI / 3;
            fx3('bolt', { x1: p.x, y1: p.y, x2: p.x + Math.cos(a) * 62, y2: p.y + Math.sin(a) * 62, w: 1.6, dur: 1.0, color: 0xffe08a });
            fx3('flash', { x: p.x + Math.cos(a) * 30, y: p.y + Math.sin(a) * 30, r: 4, dur: 0.6, color: 0xffd166 });
          });
        })(k);
      }
      cineStep(cin, 0.42, function () { rareBlast(); });
    },
    /* ---- STORM-03 ---- */
    storm_vortex: function (p, cin) {
      var ph = SW.view.playHalf, i;
      cineStep(cin, 0.02, function () { fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 34, dur: 1.2, color: 0x8ff0ff }); fx3('flash', { x: p.x, y: p.y, r: 6, dur: 0.7, color: 0xc8fbff }); });
      for (i = 0; i < 8; i++) {
        (function (ii) {
          cineStep(cin, 0.06 + ii * 0.075, function () {
            var a = ii * Math.PI / 4 + G.time;
            var cx = p.x + Math.cos(a) * 7, cy = p.y + 2 + ii * 3;
            fx3('ring', { x: cx, y: cy, r0: 3, r1: 38 - ii * 2.5, dur: 0.7, color: 0x8ff0ff });
            var tx = SW.rand(-ph * 0.8, ph * 0.8), ty = SW.rand(0, 34);
            fx3('bolt', { x1: SW.rand(-ph, ph), y1: 62, x2: tx, y2: ty, w: 1.5, dur: 0.5, color: ii % 2 ? 0x8ff0ff : 0xc8fbff });
            fx3('flash', { x: tx, y: ty, r: 3.2, dur: 0.45, color: 0x8ff0ff });
            explodeFx(tx, ty, 1.6, ['#8ff0ff', '#ffffff', '#5fc8ff']);
          });
        })(i);
      }
      cineStep(cin, 0.34, function () { rareBlast(); });
      cineStep(cin, 0.66, function () { rareBlast(); });
    },
    storm_judgement: function (p, cin) {
      var ph = SW.view.playHalf, i;
      cineStep(cin, 0.02, function () { fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 64, dur: 1.2, color: 0xc8fbff }); rareBlast(); });
      for (i = 0; i < 12; i++) {
        (function (ii) {
          cineStep(cin, 0.05 + ii * 0.055, function () {
            var tx = SW.rand(-ph * 0.9, ph * 0.9), ty = SW.rand(-24, 36);
            fx3('bolt', { x1: tx + SW.rand(-4, 4), y1: 64, x2: tx, y2: ty, w: 1.2, dur: 0.45, color: ii % 2 ? 0x8ff0ff : 0xffffff });
            fx3('flash', { x: tx, y: ty, r: 3.4, dur: 0.4, color: 0x8ff0ff });
            explodeFx(tx, ty, 1.7, ['#8ff0ff', '#ffffff']);
            areaDamage(tx, ty, 6.5, 80, { ult: true });
          });
        })(i);
      }
    },
    /* ---- VIBRA-04 ---- */
    vibra_shadow5: function (p, cin) {
      cineStep(cin, 0.02, function () {
        fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 42, dur: 1.2, color: 0xb06bff });
        fx3('flash', { x: p.x, y: p.y, r: 5, dur: 0.7, color: 0x39f3c8 });
      });
      for (var k = -2; k <= 2; k++) {
        (function (kk) {
          cineStep(cin, 0.07 + Math.abs(kk) * 0.04, function () {
            var cx = p.x + kk * 5.5;
            fx3('flash', { x: cx, y: p.y - 2, r: 3.2, dur: 1.8, color: 0xb06bff });
            fx3('bolt', { x1: cx, y1: p.y + 1, x2: p.x + kk * 7, y2: 58, w: 1.0, dur: 1.3, color: 0xb06bff });
            fx3('ring', { x: cx, y: p.y, r0: 1.5, r1: 12, dur: 0.5, color: 0x39f3c8 });
          });
        })(k);
      }
      cineStep(cin, 0.36, function () { rareBlast(); });
      cineStep(cin, 0.62, function () { rareBlast(); });
    },
    vibra_dimension: function (p, cin) {
      cineStep(cin, 0.02, function () {
        fx3('ring', { x: p.x, y: p.y, r0: 3, r1: 78, dur: 1.4, color: 0x39f3c8 });
        fx3('dome', { x: p.x, y: p.y, r: 6, dur: 2.0, color: 0xb06bff, follow: true });
        fx3('flash', { x: p.x, y: p.y, r: 7, dur: 0.8, color: 0xffffff });
      });
      cineStep(cin, 0.2, function () { fx3('ring', { x: p.x, y: p.y, r0: 4, r1: 90, dur: 1.2, color: 0xb06bff }); rareBlast(); });
      cineStep(cin, 0.46, function () { fx3('ring', { x: p.x, y: p.y, r0: 60, r1: 6, dur: 0.8, color: 0x39f3c8 }); rareBlast(); });
      cineStep(cin, 0.72, function () { fx3('flash', { x: p.x, y: p.y, r: 10, dur: 0.7, color: 0x39f3c8 }); });
    },
    /* ---- TITAN-05 ---- */
    titan_orbital: function (p, cin) {
      var ph = SW.view.playHalf;
      cineStep(cin, 0.02, function () { fx3('ring', { x: p.x, y: p.y, r0: 4, r1: 34, dur: 0.8, color: 0xffb347 }); fx3('flash', { x: p.x, y: p.y, r: 6, dur: 0.7, color: 0xffd27a }); });
      for (var i = 0; i < 6; i++) {
        (function (ii) {
          cineStep(cin, 0.06 + ii * 0.13, function () {
            var bx = SW.rand(-ph * 0.8, ph * 0.8), by = SW.rand(-18, 30);
            fx3('beam', { x: bx, y: -62, w: 5, len: 124, dur: 0.55, color: 0xffb347 });
            fx3('ring', { x: bx, y: by, r0: 3, r1: 26, dur: 0.6, color: 0xffd166 });
            fx3('flash', { x: bx, y: by, r: 6, dur: 0.5, color: 0xffffff });
            explodeFx(bx, by, 2.2, ['#ffd27a', '#ff7a45', '#ffffff']);
            SW.audio.sfx('explode_b');
            areaDamage(bx, by, 9, 130, { ult: true });
          });
        })(i);
      }
      cineStep(cin, 0.55, function () { rareBlast(); });
    },
    titan_quad: function (p, cin) {
      for (var i = 0; i < 4; i++) {
        (function (ii) {
          cineStep(cin, 0.06 + ii * 0.19, function () {
            fx3('ring', { x: p.x, y: p.y, r0: 4, r1: 78, dur: 0.9, color: 0xffb347 });
            fx3('flash', { x: p.x, y: p.y, r: 5, dur: 0.5, color: 0xffd27a });
            areaDamage(p.x, p.y, 60, 120, { ult: true });
            clearBullets(false);
            SW.audio.sfx('explode_b');
          });
        })(i);
      }
      cineStep(cin, 0.45, function () { rareBlast(); });
    }
  };

  function triggerCinematic() {
    if (!G || !G.active || !SW.cinematic) return false;
    var cin = SW.cinematic.roll(G.ship.id);
    if (!cin) return false;
    var p = G.player;
    G.cine = { t: cin.dur, dur: cin.dur, id: cin.id, ship: G.ship.id, name: cin.name };
    G.slowT = Math.max(G.slowT, 2.4);
    G.flash = Math.max(G.flash, 0.85); microVibe(2.04, 220, 'cinematic');
    SW.audio.sfx('cinematic');
    if (SW.hooks.onCinematic) { try { SW.hooks.onCinematic(cin, G.ship); } catch (e0) { } }
    if (SW.g3 && SW.g3.startCineCam) { try { SW.g3.startCineCam(cin.dur, cin.cam || 1); } catch (e1) { } }
    /* 2D 폴백에서도 보이는 대형 충격파 링 (피해 0 — 시각 전용) */
    G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 52, t: 0, dur: 1.1, dmg: 0, color: '#ffe08a', hit: {}, bossHit: true });
    var fn = CINE_FX[cin.id];
    if (fn) { try { fn(p, cin); } catch (e2) { } }
    return true;
  }
  game.triggerCinematic = triggerCinematic;

  /* 전술 빔(스펙) 피해 틱 — 빔 수명은 updateFx 가 진행한다 */
  function updateSpecials(dt) {
    var i, bm;
    for (i = 0; i < G.beams.length; i++) {
      bm = G.beams[i];
      if (bm.k === 'pbeam' && bm.owner === 'spec') {
        bm.x = G.player.x; bm.y = G.player.y;
        bm.tick -= dt;
        if (bm.tick <= 0 && G.player.alive) { bm.tick = bm.tickEvery || 0.07; beamColumn(bm.x, bm.halfW || 2.8, bm.dmg || 20); }
      }
    }
  }

  function updateUlt(dt) {
    var p = G.player;
    if (!p.ultOn) return;
    p.ultT -= dt;
    var id = G.ship.id;
    if (id === 'arc') {
      var beam = null;
      for (var i = 0; i < G.beams.length; i++) if (G.beams[i].k === 'pbeam' && G.beams[i].owner === 'ult') { beam = G.beams[i]; break; }
      if (beam) {
        beam.y = p.y; beam.tick -= dt;
        if (beam.sweep) {
          /* 초대형 궤도 레이저가 화면 전체 높이로 좌우 스윕 */
          beam.sweepT += dt;
          beam.x = Math.sin(beam.sweepT * TAU * (beam.sweepHz || 0.55) + Math.PI) * (beam.sweepAmp || 20);
          if (beam.sweepT >= G.ultSweepT) {
            G.ultSweepT = beam.sweepT + 0.3;
            fx3('beam', { x: beam.x, y: -50, w: 3.2, len: 100, dur: 0.34, color: 0xffc24a });
            fx3('ring', { x: beam.x, y: p.y + 22, r0: 2, r1: 16, dur: 0.4, color: 0xffe08a });
            fx3('flash', { x: beam.x, y: p.y + 28, r: 4, dur: 0.28, color: 0xfff2c0 });
          }
        }
        if (beam.tick <= 0) { beam.tick = beam.tickEvery || 0.06; beamColumn(beam.x, beam.halfW || 3.5, beam.dmg || 26, !!beam.full); }
      }
    } else if (id === 'aegis') {
      /* 전화면 플라즈마 폭격 — 0.22초 간격 9연타 */
      if (G.ultBomb > 0) {
        G.ultBombT -= dt;
        if (G.ultBombT <= 0) { G.ultBombT = 0.22; G.ultBomb--; plasmaBomb(); }
      }
    } else if (id === 'storm') {
      p.ultTick -= dt;
      if (p.ultTick <= 0) { p.ultTick = 0.125; stormStrike(); }
    } else if (id === 'vibra') {
      G.ultShockT -= dt;
      if (G.ultShockT <= 0) { G.ultShockT = 0.42; G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 21, t: 0, dur: 0.5, dmg: 16, color: '#39f3c8', hit: {}, bossHit: false }); }
      p.ultSlashT -= dt;
      if (p.ultSlashT <= 0) { p.ultSlashT = 0.12; afterimageSlash(); }
    } else if (id === 'titan') {
      if (G.ultWave < 3) {
        G.ultWaveT -= dt;
        if (G.ultWaveT <= 0) {
          G.ultWave++; G.ultWaveT = 0.78;
          G.flash = Math.max(G.flash, 0.65); microVibe(1.2, 130, 'ult', false);
          G.shocks.push({ x: p.x, y: p.y, r: 0, maxR: 78, t: 0, dur: 0.9, dmg: 140, color: '#ffb347', hit: {}, bossHit: false, ult: true });
          fx3('ring', { x: p.x, y: p.y, r0: 4, r1: 78, dur: 0.9, color: 0xffb347 });
          fx3('flash', { x: p.x, y: p.y, r: 5, dur: 0.35, color: 0xffd27a });
          gravityPull(p);
          clearBullets(false);
          SW.audio.sfx('explode_b');
        }
      }
    }
    if (p.ultT <= 0) { p.ultOn = false; }
  }

  /* 적/보스/빈 지점 중 목표 한 곳을 고른다 */
  function pickTargetPoint() {
    var p = G.player, tgt = null, i;
    var alive = [];
    for (i = 0; i < G.enemies.length; i++) if (!G.enemies[i].dead) alive.push(G.enemies[i]);
    if (alive.length) {
      tgt = alive[SW.randInt(0, alive.length - 1)];
      return { x: tgt.x + SW.rand(-1.2, 1.2), y: tgt.y + SW.rand(-1.2, 1.2) };
    }
    if (G.boss && !G.boss.dead) {
      return { x: G.boss.x + SW.rand(-G.boss.rx * 0.8, G.boss.rx * 0.8), y: G.boss.y + SW.rand(-G.boss.ry * 0.6, G.boss.ry * 0.6) };
    }
    var ph = SW.view.playHalf;
    return { x: SW.rand(-ph * 0.8, ph * 0.8), y: SW.rand(-8, 34) };
  }

  /* AEGIS 궁극 — 전화면 플라즈마 폭격 1발 */
  function plasmaBomb() {
    var t = pickTargetPoint();
    G.shocks.push({ x: t.x, y: t.y, r: 0, maxR: 10, t: 0, dur: 0.45, dmg: 60, color: '#7fe0ff', hit: {}, bossHit: false, ult: true });
    G.shocks.push({ x: t.x, y: t.y, r: 0, maxR: 24, t: 0, dur: 0.7, dmg: 0, color: '#bfefff', hit: {}, bossHit: true });
    fx3('flash', { x: t.x, y: t.y, r: 6.0, dur: 0.34, color: 0x7fe0ff });
    fx3('ring', { x: t.x, y: t.y, r0: 2, r1: 16, dur: 0.5, color: 0xbfefff });
    fx3('beam', { x: t.x, y: t.y - 28, w: 2.6, len: 56, dur: 0.3, color: 0x9fe6ff });
    explodeFx(t.x, t.y, 2.3, ['#7fe0ff', '#ffffff', '#bfefff']);
    SW.audio.sfx('explode_s');
  }

  /* VIBRA 궁극 — 분신 연쇄 참격 1회 */
  function afterimageSlash() {
    var p = G.player, t = pickTargetPoint();
    G.chains.push({ pts: [[p.x, p.y], [(p.x + t.x) / 2 + SW.rand(-4, 4), (p.y + t.y) / 2 + SW.rand(-4, 4)], [t.x, t.y]], life: 0.16, max: 0.16, color: '#b06bff', w: 1.5 });
    G.parts.push({ kind: 'flare', x: t.x, y: t.y, vx: 0, vy: 0, life: 0.18, max: 0.18, size: 1.6, color: '#39f3c8' });
    fx3('bolt', { x1: p.x, y1: p.y, x2: t.x, y2: t.y, w: 0.7, dur: 0.16, color: 0xb06bff });
    fx3('flash', { x: t.x, y: t.y, r: 2.6, dur: 0.2, color: 0x39f3c8 });
    areaDamage(t.x, t.y, 4.2, 34, { ult: true });
  }

  /* TITAN 궁극 — 중력파: 적을 충격 중심으로 끌어당긴다 */
  function gravityPull(p) {
    var i, e, cx = p.x, cy = p.y + 20;
    for (i = 0; i < G.enemies.length; i++) {
      e = G.enemies[i]; if (e.dead) continue;
      e.x += SW.clamp((cx - e.x) * 0.16, -8, 8);
      e.y += SW.clamp((cy - e.y) * 0.10, -5, 5);
    }
  }

  function beamColumn(x, halfW, dmg, full) {
    var i, e, p = G.player;
    for (i = 0; i < G.enemies.length; i++) {
      e = G.enemies[i]; if (e.dead) continue;
      if (Math.abs(e.x - x) < halfW + e.r && (full || e.y > p.y - 2)) damageEnemy(e, dmg, { color: '#ffe08a' });
    }
    var b = G.boss;
    if (b && !b.dead && Math.abs(b.x - x) < halfW + b.rx && (full || b.y > p.y - 2)) damageBoss(b, dmg, { ult: false, color: '#ffe08a' });
    for (i = G.ebullets.length - 1; i >= 0; i--) {
      var eb = G.ebullets[i];
      if (Math.abs(eb.x - x) < halfW + eb.r && (full || eb.y > p.y - 2)) { sparkAt(eb.x, eb.y, '#ffe08a'); G.ebullets.splice(i, 1); }
    }
  }

  function stormStrike() {
    var tgt = null, i;
    var alive = 0;
    for (i = 0; i < G.enemies.length; i++) if (!G.enemies[i].dead) alive++;
    if (alive > 0) {
      var k = SW.randInt(0, alive - 1);
      for (i = 0; i < G.enemies.length; i++) { if (G.enemies[i].dead) continue; if (k-- === 0) { tgt = G.enemies[i]; break; } }
    }
    var tx, ty;
    if (tgt) { tx = tgt.x; ty = tgt.y; }
    else if (G.boss && !G.boss.dead) { tx = G.boss.x + SW.rand(-G.boss.rx * 0.75, G.boss.rx * 0.75); ty = G.boss.y + SW.rand(-G.boss.ry * 0.6, G.boss.ry * 0.6); }
    else { tx = SW.rand(-SW.view.playHalf * 0.7, SW.view.playHalf * 0.7); ty = SW.rand(0, 34); }
    var pts = [[tx + SW.rand(-6, 6), 58]];
    for (i = 1; i <= 6; i++) { var f = i / 6; pts.push([tx + (i === 6 ? 0 : SW.rand(-3.2, 3.2)), 58 + (ty - 58) * f]); }
    pts.push([tx, ty]);
    G.chains.push({ pts: pts, life: 0.26, max: 0.26, color: '#8ff0ff', w: 1.7 });
    explodeFx(tx, ty, 2.2, ['#8ff0ff', '#ffffff', '#5fc8ff']);
    fx3('flash', { x: tx, y: ty, r: 2.4, dur: 0.3, color: 0x8ff0ff });
    fx3('bolt', { x1: tx + SW.rand(-5, 5), y1: 58, x2: tx, y2: ty, w: 1.0, dur: 0.26, color: 0x8ff0ff });
    fx3('ring', { x: tx, y: ty, r0: 1.5, r1: 8, dur: 0.32, color: 0xc8fbff });
    areaDamage(tx, ty, 5.0, 44, { ult: true });
    /* 연쇄 낙뢰 — 주변 적 2기에게 번개가 튑진다 */
    chainFromPoint(tx, ty, { id: -900 - G.nextId++, x: tx, y: ty }, 2, 22, '#8ff0ff');
    G.flash = Math.max(G.flash, 0.25);
  }

  function areaDamage(x, y, radius, dmg, opt) {
    var i, r2 = radius * radius;
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i]; if (e.dead) continue;
      var rr = radius + e.r;
      if (SW.dist2(x, y, e.x, e.y) <= rr * rr) damageEnemy(e, dmg, opt || {});
    }
    var b = G.boss;
    if (b && !b.dead) {
      var dx = Math.max(0, Math.abs(x - b.x) - b.rx), dy = Math.max(0, Math.abs(y - b.y) - b.ry);
      if (dx * dx + dy * dy <= radius * radius) damageBoss(b, dmg, opt || {});
    }
  }

  /* ============================================================
   *  윙맨 서포트 (편대 소환)
   * ============================================================ */
  function updateWings(dt) {
    var p = G.player, i;
    if (p.wingT <= 0) { if (G.wings.length) G.wings.length = 0; return; }
    p.wingT -= dt;
    if (p.wingT <= 0) { p.wingT = 0; G.wings.length = 0; floater(p.x, p.y + 5, 'WING SUPPORT END', '#7dff8a', 2.6); return; }
    if (!G.wings.length) {
      for (i = 0; i < 2; i++) G.wings.push({ x: p.x + (i ? 4.6 : -4.6), y: p.y - 0.6, bank: 0, px: p.x + (i ? 4.6 : -4.6), fireT: 0.25 + i * 0.12 });
    }
    var PH = SW.view.playHalf;
    for (i = 0; i < G.wings.length; i++) {
      var w = G.wings[i], side = (i % 2) ? 1 : -1;
      var tx = SW.clamp(p.x + side * 4.6, -PH + 1, PH - 1);
      var ty = p.y - 0.8 + Math.sin(G.time * 3 + i) * 0.5;
      w.x += (tx - w.x) * Math.min(1, dt * 9);
      w.y += (ty - w.y) * Math.min(1, dt * 9);
      w.bank = SW.lerp(w.bank, SW.clamp((w.x - w.px) / Math.max(dt, 0.001) / 72, -0.5, 0.5), Math.min(1, dt * 10));
      w.px = w.x;
      w.fireT -= dt;
      if (w.fireT <= 0 && G.mode !== 'clear' && G.mode !== 'dead') {
        w.fireT = 0.27;
        pb(w.x, w.y + 1.6, 0, 84, 5.5, 0.5, 'bolt', G.ship.glow);
        SW.audio.sfx('shot_aux');
      }
    }
  }

  /* ============================================================
   *  지원 드론 편대 (지원 필살기) — 4기 드론이 주변을 선회하며 편대 사격
   * ============================================================ */
  function updateDrones(dt) {
    var p = G.player, i;
    if (p.droneT <= 0) { if (G.drones.length) G.drones.length = 0; return; }
    p.droneT -= dt;
    if (p.droneT <= 0) { p.droneT = 0; G.drones.length = 0; floater(p.x, p.y + 5, 'SUPPORT END', '#7fe9ff', 2.6); return; }
    var id = G.ship.id, cfg = SUP_CFG[id] || SUP_CFG.arc;
    var n = p.droneN || cfg.n;
    while (G.drones.length < n) {
      var idx = G.drones.length, o0 = DRONE_OFFS[idx % 4];
      G.drones.push({ x: p.x + o0[0], y: p.y + o0[1], bank: 0, px: p.x, fireT: 0.18 + idx * 0.07, color: cfg.color, idx: idx });
    }
    if (G.drones.length > n) G.drones.length = n;
    var PH = SW.view.playHalf;
    for (i = 0; i < G.drones.length; i++) {
      var d = G.drones[i], o = DRONE_OFFS[i % 4];
      var tx = SW.clamp(p.x + o[0] + Math.sin(G.time * 2.1 + i * 1.9) * 0.5, -PH + 1.0, PH - 1.0);
      var ty = p.y + o[1] + Math.cos(G.time * 2.7 + i * 1.4) * 0.4;
      d.x += (tx - d.x) * Math.min(1, dt * 10);
      d.y += (ty - d.y) * Math.min(1, dt * 10);
      d.bank = SW.lerp(d.bank, SW.clamp((d.x - d.px) / Math.max(dt, 0.001) / 72, -0.5, 0.5), Math.min(1, dt * 10));
      d.px = d.x;
      d.fireT -= dt;
      if (d.fireT <= 0 && G.mode !== 'clear' && G.mode !== 'dead' && p.alive) {
        d.fireT = cfg.every * (0.92 + (i % 3) * 0.08);
        var extra = null;
        if (cfg.chain) extra = { chain: cfg.chain, chainDmg: cfg.chainDmg };
        else if (cfg.splash) extra = { splash: cfg.splash, splashRatio: 0.5 };
        pb(d.x, d.y + 1.5, 0, cfg.speed, cfg.dmg, cfg.r, cfg.kind, cfg.color, extra);
        SW.audio.sfx('shot_aux');
      }
    }
  }

  /* ============================================================
   *  적 편대 소환
   * ============================================================ */
  function addEnemy(key, x, y, mv, extra) {
    var def = SW.ENEMIES[key]; if (!def) return null;
    var st = G.stage;
    var hpMul = st.hpMul != null ? st.hpMul : (1 + G.stageIdx * 0.06) * (SW.DIFF_SCALE || 1);
    var rMul = st.rateMul != null ? st.rateMul : 1;
    var e = {
      id: G.nextId++, key: key, def: def, x: x, y: y, x0: x, px: x, r: def.r,
      hp: def.hp * hpMul, maxHp: def.hp * hpMul,
      t: 0, fireT: def.fire ? def.fire.every * SW.rand(0.7, 1.3) * rMul + 0.5 : 99,
      mv: mv, spin: SW.rand(0, 6), hitT: 0, dead: false
    };
    if (extra) for (var k in extra) e[k] = extra[k];
    G.enemies.push(e);
    if (SW.g3 && SW.g3.mode === '3d') SW.g3.addEnemy(e);
    return e;
  }

  function spawnFormation(ev) {
    var def = SW.ENEMIES[ev.e]; if (!def) return;
    var o = ev.o || {}, n = ev.n, k = ev.k, i;
    var PH = SW.view.playHalf;
    var mv = (G.stage && G.stage.mvMul) || 1;        /* v0.6.0 — 적 이동 속도 배율(1.00 → 1.44) */
    var spd = (def.speed || 14) * mv;
    var self;
    switch (k) {
      case 'v': {
        var mid = (n - 1) / 2;
        for (i = 0; i < n; i++) {
          addEnemy(ev.e, (i - mid) * 2.6, 56 + Math.abs(i - mid) * 2.0, { k: 'down', vy: -spd, amp: 1.6, freq: 2.4, ph: i * 0.6 });
        }
        break;
      }
      case 'line': {
        for (i = 0; i < n; i++) {
          var x = n === 1 ? 0 : (-1 + 2 * i / (n - 1)) * (PH - 3.2);
          addEnemy(ev.e, x, 56, { k: 'down', vy: -spd });
        }
        break;
      }
      case 'stream': {
        var gap = o.gap || 0.3;
        for (i = 0; i < n; i++) {
          later(gap * i, function () {
            addEnemy(ev.e, SW.rand(-PH * 0.82, PH * 0.82), 57, { k: 'down', vy: -spd, amp: 1.4, freq: 3, ph: Math.random() * 6 });
          });
        }
        break;
      }
      case 'sine': {
        var dl = o.delay || 0.25;
        for (i = 0; i < n; i++) {
          later(dl * i, function () {
            var amp = SW.rand(3.5, Math.min(7, PH * 0.4));
            var x0 = SW.rand(-(PH - amp - 2), (PH - amp - 2));
            addEnemy(ev.e, x0, 58, { k: 'sine', vy: -spd, amp: amp, freq: SW.rand(1.9, 2.6), ph: SW.rand(0, 6) });
          });
        }
        break;
      }
      case 'side': {
        for (i = 0; i < n; i++) {
          (function (ii) {
            later(ii * 0.26, function () {
              var side = (ii % 2) ? 1 : -1;
              addEnemy(ev.e, side * (PH + 4), 46 - (ii % 3) * 6, { k: 'cross', vx: -side * (12 + (ii % 3) * 1.5) * mv, vy: -spd * 0.35, amp: 2.4, freq: 2.6, ph: ii * 1.1 });
            });
          })(i);
        }
        break;
      }
      case 'hover': {
        var ty = o.y || 30;
        for (i = 0; i < n; i++) {
          var tx = n === 1 ? SW.rand(-PH * 0.4, PH * 0.4) : (-1 + 2 * i / (n - 1)) * (PH - 5);
          addEnemy(ev.e, tx, 57 + i * 2, { k: 'hover', tx: tx, ty: ty + (i % 2) * 3, vy: -18, dir: (i % 2) ? 1 : -1, hs: 2.4 * mv, hold: o.hold || 8, phase: 'in' });
        }
        break;
      }
      case 'dive': {
        var dgap = o.gap || 0.22;
        for (i = 0; i < n; i++) {
          (function (ii) {
            later(dgap * ii, function () {
              var sx = SW.rand(-PH * 0.7, PH * 0.7), sy = 57;
              var tx2 = SW.clamp(G.player.x + SW.rand(-4, 4), -PH + 2, PH - 2), ty2 = Math.max(G.player.y, -30);
              var dx = tx2 - sx, dy = ty2 - sy, L = Math.sqrt(dx * dx + dy * dy) || 1;
              var v = (def.speed || 15) * 1.75 * mv;
              addEnemy(ev.e, sx, sy, { k: 'dive', vx: dx / L * v, vy: dy / L * v });
            });
          })(i);
        }
        break;
      }
    }
  }

  /* ============================================================
   *  적 갱신 · 사격
   * ============================================================ */
  function updateEnemies(dt) {
    var i, e;
    for (i = 0; i < G.enemies.length; i++) {
      e = G.enemies[i]; if (e.dead) continue;
      e.t += dt; if (e.hitT > 0) e.hitT -= dt;
      var m = e.mv, d = e.def;
      switch (m.k) {
        case 'down':
          e.y += m.vy * dt;
          if (m.amp) e.x = e.x0 + Math.sin(m.ph + e.t * m.freq) * m.amp;
          break;
        case 'sine':
          e.y += m.vy * dt;
          e.x = e.x0 + Math.sin(m.ph + e.t * m.freq) * m.amp;
          break;
        case 'cross':
          e.x += m.vx * dt;
          e.y += (m.vy + Math.sin(m.ph + e.t * m.freq) * m.amp) * dt;
          break;
        case 'dive':
          e.x += m.vx * dt; e.y += m.vy * dt;
          break;
        case 'hover':
          if (m.phase === 'in') {
            e.y += m.vy * dt;
            if (e.y <= m.ty) { m.phase = 'hold'; m.holdT = m.hold; }
          } else if (m.phase === 'hold') {
            m.holdT -= dt;
            e.x += m.dir * m.hs * dt;
            var lim = SW.view.playHalf - 3.2;
            if (e.x < -lim) { e.x = -lim; m.dir = 1; }
            if (e.x > lim) { e.x = lim; m.dir = -1; }
            e.y = m.ty + Math.sin(e.t * 1.7) * 0.7;
            if (m.holdT <= 0) { m.k = 'down'; m.vy = -13; m.amp = 0; e.x0 = e.x; }
          }
          break;
      }
      /* 사격 (EMP 봉쇄 중에는 사격하지 않는다) */
      if (d.fire && G.empT <= 0 && G.mode !== 'clear' && G.mode !== 'dead' && G.player.alive) {
        if (e.y < 48 && e.y > -36 && Math.abs(e.x) < SW.view.halfW + 2) {
          e.fireT -= dt;
          if (e.fireT <= 0) { e.fireT = d.fire.every * SW.rand(0.85, 1.2) * (G.stage.rateMul || 1); enemyFire(e); }
        }
      }
      /* 화면 밖 제거 */
      if (e.y < -60 || Math.abs(e.x) > SW.view.halfW + 14 || (e.y > 66 && e.t > 2.5)) e.dead = true;
    }
  }

  function enemyFire(e) {
    var f = e.def.fire, x = e.x, y = e.y - e.def.r * 0.7;
    var aim = Math.atan2(G.player.y - y, G.player.x - x);
    /* 스테이지별 난이도 계수: 탄속·피해 완만한 증가 */
    var sMul = (G.stage && G.stage.spdMul) || 1;
    var dMul = (G.stage && G.stage.dmgMul) || 1;
    var dmg = Math.max(1, Math.round(f.dmg * dMul));
    var spd = f.speed * sMul;
    var ff = { n: f.n, arc: f.arc, speed: spd, dmg: dmg, r: f.r, color: f.color, shape: f.shape };
    switch (f.k) {
      case 'fwd': eb(x, y, -Math.PI / 2, spd, dmg, f.r, f.color, f.shape || 'orb'); break;
      case 'aim': eb(x, y, aim, spd, dmg, f.r, f.color, f.shape || 'orb'); break;
      case 'fan': fanFire(x, y, aim, ff); SW.audio.sfx('shot_aux'); break;
      case 'ring': ringFire(x, y, ff, e.spin); e.spin += 0.35; SW.audio.sfx('shot_aux'); break;
      case 'spiral':
        e.spin += f.spin;
        for (var a = 0; a < (f.arms || 1); a++) eb(x, y, e.spin + a * TAU / (f.arms || 1), spd, dmg, f.r, f.color, 'orb');
        break;
      case 'orb':
        for (var i = 0; i < f.n; i++) {
          var oa = aim + (i - (f.n - 1) / 2) * 0.4;
          eb(x + (i - (f.n - 1) / 2) * 1.6, y, oa, spd, dmg, f.r, f.color, 'orbH', { homing: f.homing || 0.7, life: 8 });
        }
        break;
    }
  }

  function eb(x, y, ang, speed, dmg, r, color, kind, extra) {
    if (G.ebullets.length > 560) return null;
    var b = { x: x, y: y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg: dmg, r: r, color: color, kind: kind || 'orb', life: 12, t: 0 };
    if (extra) for (var k in extra) b[k] = extra[k];
    G.ebullets.push(b);
    return b;
  }
  function fanFire(x, y, aim, f) {
    var n = f.n, arc = f.arc * DEG;
    for (var i = 0; i < n; i++) {
      var a = aim - arc / 2 + (n === 1 ? 0 : arc * i / (n - 1));
      eb(x, y, a, f.speed, f.dmg, f.r, f.color, f.shape || 'orb');
    }
  }
  function ringFire(x, y, f, off) {
    var n = f.n;
    for (var i = 0; i < n; i++) eb(x, y, off + i * TAU / n, f.speed, f.dmg, f.r, f.color, f.shape || 'orb');
  }

  /* ============================================================
   *  보스
   * ============================================================ */
  function spawnBoss() {
    var bd = G.stage.boss;
    var b = {
      stageIdx: G.stageIdx, def: bd, name: bd.name, x: 0, y: 70, tx: 0, ty: 50 - SW.view.topU - bd.ry - 2.0, rx: bd.rx, ry: bd.ry, r: bd.r,
      hp: bd.hp, maxHp: bd.hp, t: 0, state: 'enter', stateT: 0, idleT: 0.8,
      atkIdx: 0, atk: null, atkT: 0, aT: 0, spin: 0, hitT: 0, dead: false, gone: false, enraged: false, phase: 0,
      beam: null, dieT: 0
    };
    G.boss = b; G.mode = 'boss'; G.modeT = 0;
    if (SW.g3 && SW.g3.mode === '3d') SW.g3.addBoss(b);
    SW.audio.sfx('boss_in'); camPunch(0.5, 0.3);
    if (SW.haptic) SW.haptic.event('bossIn', 0);            /* HEROES 보스 등장 vibrate(4) 계열 */
    if (SW.hooks.onBossStart) SW.hooks.onBossStart(bd);
  }

  function removeBeam(bm) {
    var i = G.beams.indexOf(bm);
    if (i >= 0) G.beams.splice(i, 1);
  }

  function updateBoss(b, dt) {
    b.t += dt; if (b.hitT > 0) b.hitT -= dt;
    if (b.dead) {
      b.dieT += dt;
      b.y -= dt * 1.2;
      if (b.dieT > 2.4) b.gone = true;
      return;
    }
    if (b.state === 'enter') {
      b.stateT += dt;
      var k = SW.clamp(b.stateT / 1.9, 0, 1);
      b.y = 70 - (70 - b.ty) * SW.easeOut(k);
      b.x = 0;
      if (k >= 1) { b.state = 'idle'; b.idleT = 0.7; b.stateT = 0; }
      return;
    }
    var ph = SW.view.playHalf;
    var rangeX = Math.max(3, Math.min(ph - b.rx * 0.72 - 2.4, b.rx + 2));
    /* [v0.8.0] 보스 기체별 3D 비행 모션 — 모델 아키타입(def.motion)과 조화 */
    var mot = (b.def && b.def.motion) || 'weave';
    if (mot === 'figure8') {
      b.x = Math.sin(b.t * 0.62) * rangeX; b.y = b.ty + Math.sin(b.t * 1.24) * 2.4;
    } else if (mot === 'strafe') {
      b.x = Math.sin(b.t * 0.78) * rangeX; b.y = b.ty + Math.sin(b.t * 1.6) * 1.0;
    } else if (mot === 'lunge') {
      b.x = Math.sin(b.t * 0.5) * rangeX * 0.72;
      b.y = b.ty + Math.sin(b.t * 0.85) * 1.6 - Math.pow(Math.max(0, Math.sin(b.t * 0.42)), 6) * 5.0;
    } else if (mot === 'hover') {
      b.x = Math.sin(b.t * 0.34) * rangeX * 0.55; b.y = b.ty + Math.sin(b.t * 1.15) * 2.4;
    } else if (mot === 'orbit') {
      b.x = Math.cos(b.t * 0.42) * rangeX; b.y = b.ty + Math.sin(b.t * 0.84) * 1.8;
    } else { /* weave */
      b.x = Math.sin(b.t * 0.55) * rangeX; b.y = b.ty + Math.sin(b.t * 0.8) * 1.5;
    }

    if (b.state === 'idle') {
      b.idleT -= dt;
      if (b.idleT <= 0) {
        var list = b.phase === 0 ? b.def.attacks : b.def.attacks2;
        b.atk = list[b.atkIdx % list.length];
        b.atkT = 0; b.aT = 0; b.spin = SW.rand(0, TAU);
        b.state = 'attack';
        if (b.atk.k === 'beam') {
          b.beam = { k: 'bbeam', x: b.x, y: b.y - b.ry * 0.5, ang: Math.PI / 2, phase: 'tele', t: 0, tele: b.atk.tele, fire: b.atk.fire, w: b.atk.w, color: '#ff8a6a', len: 170, dmgT: 0 };
          G.beams.push(b.beam);
          SW.audio.sfx('ult_ready');
        }
      }
      return;
    }
    if (b.state === 'attack' && b.atk) {
      /* EMP 봉쇄: 공격 진행 정지 + 진행 중 빔 취소 */
      if (G.empT > 0) { if (b.beam) { removeBeam(b.beam); b.beam = null; } return; }
      var a = b.atk;
      b.atkT += dt; b.aT -= dt;
      var mul = b.enraged ? 0.86 : 1;
      var by = b.y - b.ry * 0.55;
      /* 빔 */
      if (b.beam) {
        var bm = b.beam;
        bm.x = b.x; bm.y = b.y - b.ry * 0.4;
        bm.t += dt;
        if (bm.t < bm.tele) { bm.phase = 'tele'; bm.ang = Math.PI / 2 + (a.a0 > a.a1 ? 0 : 0) + a.a0 * DEG; }
        else {
          bm.phase = 'fire';
          var fk = SW.clamp((bm.t - bm.tele) / bm.fire, 0, 1);
          bm.ang = Math.PI / 2 + (a.a0 + (a.a1 - a.a0) * fk) * DEG;
          bm.dmgT -= dt;
          if (bm.dmgT <= 0) {
            if (beamHitsPlayer(bm, a.w)) { hitPlayer(a.dmg); bm.dmgT = 0.35; }
            else bm.dmgT = 0.05;
          }
        }
      }
      switch (a.k) {
        case 'fan':
          if (b.aT <= 0) { b.aT = a.interval * mul; var aim = Math.atan2(G.player.y - by, G.player.x - b.x); fanFire(b.x, by, aim, a); SW.audio.sfx('shot_aux'); }
          break;
        case 'ring':
          if (b.aT <= 0) { b.aT = a.interval * mul; ringFire(b.x, by, a, b.spin); b.spin += a.rot * DEG; SW.audio.sfx('shot_aux'); }
          break;
        case 'spiral':
          if (b.aT <= 0) { b.aT = a.interval * mul; b.spin += a.spin * a.interval; for (var arm = 0; arm < a.arms; arm++) eb(b.x, by, b.spin + arm * TAU / a.arms, a.speed, a.dmg, a.r, a.color, 'orb'); }
          break;
        case 'aimRapid':
          if (b.aT <= 0) { b.aT = a.interval * mul; var aim2 = Math.atan2(G.player.y - by, G.player.x - b.x); fanFire(b.x, by, aim2, a); }
          break;
        case 'wall':
          if (b.aT <= 0) {
            b.aT = a.interval * mul;
            var gapX = SW.rand(-ph + 5, ph - 5);
            for (var wx = -ph + 1.5; wx <= ph - 1.5; wx += 2.7) {
              if (Math.abs(wx - gapX) < a.gap) continue;
              eb(wx, 54, -Math.PI / 2, a.speed, a.dmg, a.r, a.color, 'orb');
            }
            SW.audio.sfx('shot_aux');
          }
          break;
        case 'orbs':
          if (b.aT <= 0) {
            b.aT = a.interval;
            var baseA = Math.atan2(G.player.y - b.y, G.player.x - b.x);
            for (var oi = 0; oi < a.n; oi++) {
              var oa = baseA + (oi - (a.n - 1) / 2) * 0.5;
              eb(b.x + (oi - (a.n - 1) / 2) * 2.2, by, oa, a.speed, a.dmg, a.r, a.color, 'orbH', { homing: a.homing, life: 8 });
            }
          }
          break;
        case 'twin': /* [v0.8.0] 트윈 터렛 — 좌우 포탑에서 플레이어를 향해 두 줄기 동시 사격 */
          if (b.aT <= 0) {
            b.aT = a.interval * mul;
            var aimT = Math.atan2(G.player.y - by, G.player.x - b.x);
            var tff = { n: a.n, arc: a.spread, speed: a.speed, dmg: a.dmg, r: a.r, color: a.color };
            fanFire(b.x - (a.offset || 5), by, aimT, tff);
            fanFire(b.x + (a.offset || 5), by, aimT, tff);
            SW.audio.sfx('shot_aux');
          }
          break;
        case 'missiles': /* [v0.8.0] 미사일 포드 — 좌우 포드에서 곡사로 발사되는 유도 미사일 */
          if (b.aT <= 0) {
            b.aT = a.interval * mul;
            var baseM = Math.atan2(G.player.y - b.y, G.player.x - b.x);
            var offM = a.offset || 7;
            for (var mi = 0; mi < a.n; mi++) {
              var sd = (mi % 2) ? 1 : -1;
              eb(b.x + sd * offM, by, baseM + sd * 0.62, a.speed, a.dmg, a.r, a.color, 'orbH', { homing: a.homing, life: 8 });
            }
            SW.audio.sfx('missile');
          }
          break;
        case 'summon':
          if (b.aT <= 0) {
            b.aT = 999;
            var edef = SW.ENEMIES[a.e] || { speed: 14 };
            for (var si = 0; si < a.n; si++) {
              var sx = -ph * 0.75 + (ph * 1.5) * (a.n === 1 ? 0.5 : si / (a.n - 1));
              addEnemy(a.e, sx, 54 + si * 3, { k: 'down', vy: -(edef.speed || 14), amp: 2.2, freq: 2.6, ph: si });
            }
            floater(b.x, b.y - b.ry - 5, 'SUMMON', '#c07bff', 3.0);
          }
          break;
        case 'beam': break;
      }
      if (b.atkT >= a.dur) {
        if (b.beam) { removeBeam(b.beam); b.beam = null; }
        b.state = 'idle'; b.idleT = a.cd || 0.7;
        var arr = b.phase === 0 ? b.def.attacks : b.def.attacks2;
        b.atkIdx = (b.atkIdx + 1) % arr.length;
      }
    }
  }

  function beamHitsPlayer(bm, w) {
    var p = G.player;
    var dx = p.x - bm.x, dy = p.y - bm.y;
    var dirx = Math.cos(bm.ang), diry = -Math.sin(bm.ang);
    var proj = dx * dirx + dy * diry;
    if (proj < 0 || proj > (bm.len || 170)) return false;
    var perp = Math.abs(dx * diry - dy * dirx);
    return perp < w * 0.5 + 1.3;
  }

  function damageBoss(b, dmg, opt) {
    if (!b || b.dead) return;
    opt = opt || {};
    if (G.ship.id === 'titan') dmg *= opt.ult ? 1.8 : 1.35;
    b.hp -= dmg; b.hitT = 0.08; G.hits++;
    addUlt(Math.min(0.6, dmg * 0.012));
    if (b.hp <= 0) { b.hp = 0; killBoss(b); return; }
    if (SW.haptic) SW.haptic.event(dmg >= 28 ? 'crit' : 'heavy');   /* 보스 타격 — HEROES 강공격·크리티컬 계열(스로틀) */
    if (b.phase === 0 && b.hp <= b.maxHp * 0.5) {
      b.phase = 1; b.enraged = true; b.atkIdx = 0; b.state = 'idle'; b.idleT = 1.0;
      if (b.beam) { removeBeam(b.beam); b.beam = null; }
      G.flash = Math.max(G.flash, 0.75); G.shake = Math.max(G.shake, 2.0);
      hitstop(0.09); camPunch(0.95, 0.24);
      SW.audio.sfx('phase');
      if (SW.haptic) SW.haptic.event('clear', 0);           /* HEROES 페이즈 전환 vibrate(5) 계열 */
      clearBullets(true);
      floater(b.x, b.y - b.ry - 5, 'PHASE 2 — ENRAGED', '#ff5c7a', 4.2);
      fx3('ring', { x: b.x, y: b.y, r0: 2, r1: Math.max(b.rx, b.ry) * 2.1, dur: 0.85, color: 0xff5c7a });
      fx3('flash', { x: b.x, y: b.y, r: Math.max(b.rx, b.ry) * 0.9, dur: 0.45, color: 0xffffff });
      if (SW.hooks.onBossPhase) SW.hooks.onBossPhase(b);
    }
  }

  function killBoss(b) {
    b.dead = true; b.dieT = 0;
    if (b.beam) { removeBeam(b.beam); b.beam = null; }
    G.mode = 'clear'; G.modeT = 0;
    clearBullets(true);
    G.score += b.def.score;
    addUlt(10);
    SW.audio.sfx('explode_boss');
    if (SW.haptic) SW.haptic.event('clear', 0);             /* HEROES 보스 처치 vibrate(5) 계열 */
    G.shake = 4; G.flash = 0.9;
    hitstop(0.09); camPunch(1.0, 0.3);
    /* [v0.8.0] 보스 모델별 격파 3D 이펙트 — 기체 발광색(glow)으로 대형 충격파 링 + 섬광 */
    var fxCol = hexOf((b.def && b.def.glow) || '#ffd166');
    fx3('ring', { x: b.x, y: b.y, r0: 2, r1: Math.max(b.rx, b.ry) * 2.6, dur: 1.05, color: fxCol });
    fx3('flash', { x: b.x, y: b.y, r: Math.max(b.rx, b.ry) * 1.05, dur: 0.55, color: 0xffffff });
    for (var di = 0; di < 16; di++) {
      (function (ii) {
        later(0.05 + ii * 0.09, function () {
          var bx = b.x + SW.rand(-b.rx, b.rx), by2 = b.y + SW.rand(-b.ry, b.ry);
          explodeFx(bx, by2, SW.rand(1.6, 3.6), ['#ffd27a', '#ff7a45', '#ffffff']);
          if (ii % 4 === 0) fx3('ring', { x: bx, y: by2, r0: 0.8, r1: 5 + ii * 0.45, dur: 0.55, color: fxCol });
          if (ii % 3 === 0) SW.audio.sfx('explode_b');
          G.shake = Math.max(G.shake, 1.6);
        });
      })(di);
    }
    /* 남은 잡몹 정리 */
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (!e.dead) { e.dead = true; G.score += Math.round(e.def.score * 0.5); explodeFx(e.x, e.y, 1.4, [e.def.glow, e.def.color]); }
    }
  }

  /* ============================================================
   *  플레이어 탄환 갱신 · 명중
   * ============================================================ */
  function updatePBullets(dt) {
    var i, j, e;
    for (i = G.pbullets.length - 1; i >= 0; i--) {
      var b = G.pbullets[i];
      if (b.homing) {
        var tx = null, ty = null;
        var tgt = nearestEnemy(b.x, b.y, 34);
        if (tgt) { tx = tgt.x; ty = tgt.y; }
        else if (G.boss && !G.boss.dead) { tx = G.boss.x; ty = G.boss.y; }
        if (tx != null) {
          var cur = Math.atan2(b.vy, b.vx), want = Math.atan2(ty - b.y, tx - b.x);
          var diff = want - cur; while (diff > Math.PI) diff -= TAU; while (diff < -Math.PI) diff += TAU;
          var mx = (b.homing || 4) * dt;
          cur += SW.clamp(diff, -mx, mx);
          var sp = b.speed || Math.sqrt(b.vx * b.vx + b.vy * b.vy);
          b.vx = Math.cos(cur) * sp; b.vy = Math.sin(cur) * sp;
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.kind === 'missile' || b.kind === 'rocket') {
        b.trailT = (b.trailT || 0) - dt;
        if (b.trailT <= 0 && G.parts.length < (SW.particleCap || 500)) {
          b.trailT = 0.035;
          G.parts.push({ kind: 'trail', x: b.x - b.vx * 0.01, y: b.y - b.vy * 0.01, vx: 0, vy: -4, life: 0.3, max: 0.3, size: b.r * (b.kind === 'rocket' ? 1.15 : 0.8), color: b.kind === 'rocket' ? '#ff8a3c' : '#ffd166' });
        }
      }
      var dead = (b.life <= 0 || b.y > 60 || b.y < -58 || Math.abs(b.x) > SW.view.halfW + 6);
      if (!dead) {
        for (j = 0; j < G.enemies.length; j++) {
          e = G.enemies[j]; if (e.dead) continue;
          var rr = b.r + e.r;
          if (SW.dist2(b.x, b.y, e.x, e.y) <= rr * rr) {
            onHitEnemy(b, e);
            if (b.pierce > 0) b.pierce--; else dead = true;
            break;
          }
        }
      }
      if (!dead && G.boss && !G.boss.dead) {
        var bo = G.boss;
        if (Math.abs(b.x - bo.x) < bo.rx + b.r && Math.abs(b.y - bo.y) < bo.ry + b.r) {
          damageBoss(bo, b.dmg, { kind: b.kind, color: b.color });
          hitSpark(b.x, b.y, b.color);
          SW.audio.sfx('hit');
          if (b.chain > 0) chainFromPoint(b.x, b.y, bo, b.chain, b.chainDmg, b.color);
          if (b.pierce > 0) b.pierce--; else dead = true;
        }
      }
      if (dead) { G.pbullets.splice(i, 1); }
    }
  }

  function onHitEnemy(b, e) {
    damageEnemy(e, b.dmg, { kind: b.kind, color: b.color });
    if (b.splash > 0) {
      for (var i = 0; i < G.enemies.length; i++) {
        var o = G.enemies[i]; if (o.dead || o === e) continue;
        if (SW.dist2(e.x, e.y, o.x, o.y) < b.splash * b.splash) damageEnemy(o, b.dmg * b.splashRatio, { kind: b.kind, color: b.color, silent: true });
      }
      G.parts.push({ kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, life: 0.22, max: 0.22, size: 0.6, grow: b.splash, color: b.color });
    }
    if (b.chain > 0) chainFromPoint(b.x, b.y, e, b.chain, b.chainDmg, b.color);
  }

  function chainFromPoint(x, y, from, n, dmg, color) {
    var hit = {}; hit[from.id] = 1;
    var px = from.x, py = from.y;
    for (var step = 0; step < n; step++) {
      var best = null, bd = 15 * 15;
      for (var i = 0; i < G.enemies.length; i++) {
        var o = G.enemies[i]; if (o.dead || hit[o.id]) continue;
        var d = SW.dist2(px, py, o.x, o.y);
        if (d < bd) { bd = d; best = o; }
      }
      if (!best) break;
      hit[best.id] = 1;
      G.chains.push({ pts: [[px, py], [(px + best.x) / 2 + SW.rand(-1, 1), (py + best.y) / 2 + SW.rand(-1, 1)], [best.x, best.y]], life: 0.18, max: 0.18, color: color || '#8ff0ff', w: 1.0 });
      damageEnemy(best, dmg, { silent: true, color: color });
      px = best.x; py = best.y;
    }
  }

  function chainBolt(x, y, tx, ty, dmg, color) {
    G.chains.push({ pts: [[x, y], [(x + tx) / 2 + SW.rand(-3, 3), (y + ty) / 2 + SW.rand(-3, 3)], [tx, ty]], life: 0.24, max: 0.24, color: color || '#8ff0ff', w: 1.4 });
  }

  function damageEnemy(e, dmg, opt) {
    if (e.dead) return;
    opt = opt || {};
    if (e.def.armor && opt.kind === 'shell') dmg *= 1.6;
    if (opt.ult && G.ship.id === 'titan') dmg *= 1.6;
    e.hp -= dmg; e.hitT = 0.08;
    if (!opt.silent) hitSpark(e.x, e.y, opt.color || '#ffe6a0');
    if (!opt.silent && !opt.ult && SW.haptic) {
      /* HEROES 타격 햅틱 계열 ×0.60(스로틀): 격파 [8,6,7] · 강타 [14,8,14] · 일반 명중 [5] */
      if (e.hp <= 0) SW.haptic.event('combo');
      else if (dmg >= 28) SW.haptic.event('heavy');
      else SW.haptic.event('hit');
    }
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    var sc = Math.round(e.def.score * (1 + G.stageIdx * 0.06));
    G.score += sc; G.kills++;
    addUlt(e.def.score >= 500 ? 9 : 5);
    explodeFx(e.x, e.y, e.def.r * 0.75 + 1.2, [e.def.glow, e.def.color, '#ffd27a']);
    SW.audio.sfx(e.def.r > 3 ? 'explode_b' : 'explode_s');
    /* [v0.7.0 Phase 2] 중형 이상 격파 — 히트스톱 + 카메라 펀치 + 강타 SFX */
    if (e.def.r >= 1.9 || (e.def.score || 0) >= 300) {
      hitstop(0.03 + Math.min(0.03, e.def.r * 0.005));
      camPunch(Math.min(0.7, 0.22 + e.def.r * 0.06), 0.15);
      SW.audio.sfx('hit_heavy');
    }
    if (!(G.calmT > 0)) G.shake = Math.min(2.6, G.shake + (e.def.r > 3 ? 0.7 : 0.15));
    if (Math.random() < (e.def.drop || 0) * ((G.stage && G.stage.dropMul) || 1)) spawnItem(e.x, e.y, pickItemKind());
    floater(e.x, e.y + 1.5, '+' + sc, '#ffe9a8', 2.5);
  }

  /* ============================================================
   *  적 탄환 갱신 · 플레이어 피격
   * ============================================================ */
  function updateEBullets(dt) {
    var p = G.player, sf = G.slowT > 0 ? 0.32 : 1;
    var aegisShield = (G.ship.id === 'aegis' && p.shield > 0);
    for (var i = G.ebullets.length - 1; i >= 0; i--) {
      var b = G.ebullets[i];
      b.t += dt;
      if (b.homing) {
        var cur = Math.atan2(b.vy, b.vx), want = Math.atan2(p.y - b.y, p.x - b.x);
        var diff = want - cur; while (diff > Math.PI) diff -= TAU; while (diff < -Math.PI) diff += TAU;
        var mx = b.homing * dt * sf;
        cur += SW.clamp(diff, -mx, mx);
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        b.vx = Math.cos(cur) * sp; b.vy = Math.sin(cur) * sp;
      }
      b.x += b.vx * dt * sf; b.y += b.vy * dt * sf; b.life -= dt;
      var out = (b.life <= 0 || b.y < -58 || b.y > 64 || Math.abs(b.x) > SW.view.halfW + 8);
      if (out) { G.ebullets.splice(i, 1); continue; }
      if (G.mode === 'clear' || !p.alive || G.over) continue;
      var rr = b.r + p.r;
      if (SW.dist2(b.x, b.y, p.x, p.y) <= rr * rr) {
        if (p.inv > 0 && !aegisShield) { continue; }
        sparkAt(b.x, b.y, b.color);
        G.ebullets.splice(i, 1);
        hitPlayer(b.dmg);
        continue;
      }
      if (aegisShield && SW.dist2(b.x, b.y, p.x, p.y) <= 6.05 * 6.05) {
        sparkAt(b.x, b.y, '#7fe0ff');
        G.ebullets.splice(i, 1);
        continue;
      }
      /* 가드 돔(이지스 돔·페이즈 클로크): 반경 8 내 적탄 지속 소거 */
      if (p.guardT > 0 && SW.dist2(b.x, b.y, p.x, p.y) <= 8.0 * 8.0) {
        sparkAt(b.x, b.y, '#9feaff');
        G.ebullets.splice(i, 1);
      }
    }
  }

  function hitPlayer(dmg) {
    var p = G.player;
    if (G.god || p.inv > 0 || p.guardT > 0 || G.over || !p.alive) return;
    if (p.shield > 0) {
      p.shield--; p.inv = 1.0;
      SW.audio.sfx('shield_break');
      explodeFx(p.x, p.y, 1.0, ['#7fe0ff', '#ffffff']);
      clearBulletsRadius(p.x, p.y, 10);
      floater(p.x, p.y + 5, 'SHIELD BREAK', '#5fd8ff', 3.0);
      G.shake = Math.max(G.shake, 1.2);
      hitstop(0.03);
      if (SW.haptic) SW.haptic.event('heavy');
      return;
    }
    if (G.ship.id === 'titan') dmg *= 0.85;
    if (p.fortT > 0) dmg *= 0.35;
    /* [v0.8.0] 단발 피해 상한 — 함체의 28% (최소 1). 고스테이지 빔·직격이라도 원샷·2발 격추는 없다 */
    var dmgCap = Math.max(1, Math.round(p.maxHp * (SW.DMG_CAP_PCT || 0.28)));
    if (dmg > dmgCap) dmg = dmgCap;
    dmg = Math.max(1, Math.round(dmg));
    p.hp -= dmg; p.inv = 1.5; G.dmgTaken += dmg;
    G.shake = Math.min(4, G.shake + 1.3); G.flash = Math.max(G.flash, 0.3);
    hitstop(0.045); camPunch(0.6, 0.2);
    SW.audio.sfx('damage');
    if (SW.haptic) SW.haptic.event('damage');            /* HEROES 피격 vibrate(1,60) 계열 */
    explodeFx(p.x, p.y, 0.9, ['#ff5c7a', '#ffb14a']);
    if (p.hp <= 0) { p.hp = 0; playerDie(); }
  }

  function playerDie() {
    var p = G.player;
    p.alive = false;
    G.mode = 'dead'; G.modeT = 0; G.over = true;
    G.shake = 3.5; G.flash = 0.8;
    SW.audio.sfx('explode_b');
    explodeFx(p.x, p.y, 3.0, ['#ffd27a', '#ff7a45', '#ffffff', '#7fe9ff']);
    for (var i = 0; i < 5; i++) {
      (function (ii) { later(0.12 + ii * 0.14, function () { explodeFx(p.x + SW.rand(-3, 3), p.y + SW.rand(-3, 3), SW.rand(1.4, 2.6), ['#ffd27a', '#ff7a45', '#ffffff']); SW.audio.sfx('explode_s'); }); })(i);
    }
  }

  function sparkAt(x, y, color) {
    if (G.parts.length > ((SW.particleCap || 500) + 20)) return;
    G.parts.push({ kind: 'flare', x: x, y: y, vx: 0, vy: 0, life: 0.16, max: 0.16, size: 0.7, color: color || '#ffe6a0' });
  }
  function hitSpark(x, y, color) {
    if (G.parts.length > ((SW.particleCap || 500) + 20)) return;
    G.parts.push({ kind: 'flare', x: x, y: y, vx: 0, vy: 0, life: 0.14, max: 0.14, size: 0.6, color: color || '#ffe6a0' });
    for (var i = 0; i < 2; i++) {
      var a = SW.rand(0, TAU), sp = SW.rand(6, 16);
      G.parts.push({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.16, max: 0.16, size: 0.6, color: color || '#ffe6a0' });
    }
  }

  function explodeFx(x, y, size, colors) {
    colors = colors || ['#ffd27a', '#ff7a45', '#ffffff'];
    if (G.parts.length > ((SW.particleCap || 500) + 140)) return;
    G.parts.push({ kind: 'flare', x: x, y: y, vx: 0, vy: 0, life: 0.3, max: 0.3, size: size * 2.4, color: colors[0] });
    G.parts.push({ kind: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.4, max: 0.4, size: size * 0.55, grow: size * 2.2, color: colors[1] || colors[0] });
    var n = Math.min(26, 8 + size * 5);
    for (var i = 0; i < n; i++) {
      var a = SW.rand(0, TAU), sp = SW.rand(4, 14 + size * 6);
      G.parts.push({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: SW.rand(0.22, 0.55), max: 0.55, size: SW.rand(0.45, 1.05), color: colors[i % colors.length] });
    }
    if (size >= 1.5) {
      for (var s = 0; s < 2 + size; s++) {
        G.parts.push({ kind: 'smoke', x: x + SW.rand(-1, 1) * size, y: y + SW.rand(-1, 1) * size, vx: SW.rand(-3, 3), vy: SW.rand(-2, 4), life: SW.rand(0.45, 1.0), max: 1.0, size: SW.rand(1.0, 1.8) * size * 0.7 + 0.8, color: '#4c4c5a' });
      }
    }
  }

  function clearBullets(withFx) {
    var i;
    if (withFx) {
      for (i = 0; i < G.ebullets.length && i < 150; i++) sparkAt(G.ebullets[i].x, G.ebullets[i].y, G.ebullets[i].color);
    }
    G.ebullets.length = 0;
  }
  function clearBulletsRadius(x, y, rad) {
    var r2 = rad * rad;
    for (var i = G.ebullets.length - 1; i >= 0; i--) {
      var b = G.ebullets[i];
      if (SW.dist2(b.x, b.y, x, y) <= r2) { sparkAt(b.x, b.y, b.color); G.ebullets.splice(i, 1); }
    }
  }

  /* ============================================================
   *  충격파(쇼크웨이브)
   * ============================================================ */
  function updateShocks(dt) {
    var i, j;
    for (i = G.shocks.length - 1; i >= 0; i--) {
      var w = G.shocks[i];
      w.t += dt;
      if (w.t < 0) continue;
      var k = SW.clamp(w.t / w.dur, 0, 1);
      w.r = w.maxR * SW.easeOut(k);
      /* 적 피해(1회) — dmg 0(EMP 등)은 피해 없음 */
      if (w.dmg > 0) {
        for (j = 0; j < G.enemies.length; j++) {
          var e = G.enemies[j]; if (e.dead || w.hit[e.id]) continue;
          if (SW.dist2(w.x, w.y, e.x, e.y) <= (w.r + e.r) * (w.r + e.r)) { w.hit[e.id] = 1; damageEnemy(e, w.dmg, { ult: !!w.ult, silent: false }); }
        }
        var b = G.boss;
        if (b && !b.dead && !w.bossHit) {
          var dx = Math.max(0, Math.abs(b.x - w.x) - b.rx), dy = Math.max(0, Math.abs(b.y - w.y) - b.ry);
          if (dx * dx + dy * dy <= w.r * w.r) { w.bossHit = true; damageBoss(b, w.dmg, { ult: !!w.ult }); }
        }
      }
      /* 적탄 소거 */
      for (j = G.ebullets.length - 1; j >= 0; j--) {
        var eb2 = G.ebullets[j];
        if (SW.dist2(w.x, w.y, eb2.x, eb2.y) <= w.r * w.r) { sparkAt(eb2.x, eb2.y, eb2.color); G.ebullets.splice(j, 1); }
      }
      if (w.t >= w.dur) G.shocks.splice(i, 1);
    }
  }

  /* ============================================================
   *  아이템
   * ============================================================ */
  function pickItemKind() {
    var p = G.player;
    var ws = { W: 24, M: 16, S: 11, G: 9, U: 16, H: 22 };
    if (p.weapon >= 5) ws.W = 7;
    if (p.missiles >= 3) ws.M = 8;
    if (p.hp >= p.maxHp * 0.85) ws.H = 8;
    if (p.wingT > 10) ws.G = 4;
    var total = 0, k;
    for (k in ws) total += ws[k];
    var r = Math.random() * total;
    for (k in ws) { r -= ws[k]; if (r <= 0) return k; }
    return 'W';
  }

  function spawnItem(x, y, kind) {
    G.items.push({ x: SW.clamp(x, -SW.view.playHalf + 2, SW.view.playHalf - 2), y: y, kind: kind, vx: SW.rand(-2, 2), vy: 3, t: 0, life: 13, r: 1.6 });
  }

  function updateItems(dt) {
    var p = G.player;
    for (var i = G.items.length - 1; i >= 0; i--) {
      var it = G.items[i];
      it.t += dt;
      var d2 = SW.dist2(it.x, it.y, p.x, p.y);
      if (p.alive && d2 < 16 * 16) {
        var d = Math.sqrt(d2) || 1;
        var pull = 26 + (16 - Math.min(16, d)) * 3.2;
        it.x += (p.x - it.x) / d * pull * dt;
        it.y += (p.y - it.y) / d * pull * dt;
      } else {
        it.y -= 9 * dt; it.x += it.vx * dt; it.vx *= 0.985; it.vy = 0;
      }
      if (p.alive && d2 < 2.9 * 2.9) { collectItem(it); G.items.splice(i, 1); continue; }
      if (it.y < -56 || it.t > it.life) G.items.splice(i, 1);
    }
  }

  function collectItem(it) {
    var p = G.player, k = it.kind;
    SW.audio.sfx('pickup');
    if (k === 'W') {
      if (p.weapon < 5) { p.weapon++; SW.audio.sfx('weapon'); floater(p.x, p.y + 5.5, 'WEAPON Lv.' + p.weapon, '#ffc24a', 3.3); }
      else { G.score += 1500; floater(p.x, p.y + 5.5, '+1500', '#ffc24a', 3.0); }
    } else if (k === 'M') {
      if (p.missiles < 3) { p.missiles++; SW.audio.sfx('weapon'); floater(p.x, p.y + 5.5, 'SUB WEAPON ×' + p.missiles, '#ff8a3c', 3.3); }
      else { G.score += 1000; floater(p.x, p.y + 5.5, '+1000', '#ff8a3c', 3.0); }
    } else if (k === 'S') {
      if (p.shield < p.maxShield) { p.shield++; SW.audio.sfx('shield'); floater(p.x, p.y + 5.5, 'SHIELD +' + p.shield, '#5fd8ff', 3.3); }
      else { G.score += 800; floater(p.x, p.y + 5.5, '+800', '#5fd8ff', 3.0); }
    } else if (k === 'G') {
      p.wingT = Math.min(60, p.wingT + 28);
      floater(p.x, p.y + 5.5, 'WING SUPPORT', '#7dff8a', 3.3);
    } else if (k === 'U') {
      addUlt(40); floater(p.x, p.y + 5.5, 'ULT +40', '#c07bff', 3.3);
    } else if (k === 'H') {
      var heal = Math.min(18, p.maxHp - p.hp);
      if (heal > 0) { p.hp += heal; floater(p.x, p.y + 5.5, 'HULL +' + Math.round(heal), '#ff5c7a', 3.3); }
      else { G.score += 800; floater(p.x, p.y + 5.5, '+800', '#ff5c7a', 3.0); }
    }
  }

  /* ============================================================
   *  이펙트 갱신 (파티클·체인·플로터·빔 정리)
   * ============================================================ */
  function floater(x, y, text, color, size) {
    if (G.floaters.length > 24) G.floaters.shift();
    G.floaters.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 3, t: 0, max: 1.0 });
  }

  function updateFx(dt) {
    var i;
    for (i = G.parts.length - 1; i >= 0; i--) {
      var q = G.parts[i];
      q.life -= dt;
      if (q.life <= 0) { G.parts.splice(i, 1); continue; }
      if (q.kind === 'smoke') { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= (1 - dt * 1.5); q.vy = q.vy * (1 - dt * 1.5) + 2.2 * dt; }
      else if (q.kind === 'spark' || q.kind === 'trail') { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= (1 - dt * 2.0); q.vy *= (1 - dt * 2.0); }
    }
    for (i = G.chains.length - 1; i >= 0; i--) { G.chains[i].life -= dt; if (G.chains[i].life <= 0) G.chains.splice(i, 1); }
    for (i = G.floaters.length - 1; i >= 0; i--) { G.floaters[i].t += dt; if (G.floaters[i].t >= G.floaters[i].max) G.floaters.splice(i, 1); }
    for (i = G.beams.length - 1; i >= 0; i--) {
      var bm = G.beams[i];
      if (bm.k === 'pbeam') { bm.t += dt; if (bm.t >= bm.dur) G.beams.splice(i, 1); }
    }
  }

  /* ============================================================
   *  스테이지 클리어 · 게임 오버
   * ============================================================ */
  function finishStage() {
    if (!G.active) return;
    G.active = false;
    G.timers.length = 0;
    var p = G.player;
    var hpRatio = p.hp / p.maxHp;
    var rank = hpRatio >= 0.9 ? 'S' : hpRatio >= 0.6 ? 'A' : hpRatio >= 0.3 ? 'B' : 'C';
    var bonus = G.stage.clearBonus + Math.round(p.hp * 40);
    G.score += bonus;
    SW.audio.sfx('stage_clear');
    if (SW.hooks.onStageClear) SW.hooks.onStageClear({
      ship: G.ship.id, shipCode: G.ship.code, stageIdx: G.stageIdx, score: G.score,
      kills: G.kills, time: G.time, rank: rank, clearBonus: bonus, hp: p.hp, maxHp: p.maxHp, dmgTaken: G.dmgTaken
    });
  }

  function finishGameOver() {
    if (G._overSent) return;
    G._overSent = true;
    G.active = false;
    G.timers.length = 0;
    SW.audio.sfx('gameover');
    if (SW.hooks.onGameOver) SW.hooks.onGameOver({
      ship: G.ship.id, shipCode: G.ship.code, stageIdx: G.stageIdx, score: G.score, kills: G.kills, time: G.time
    });
  }

  /* ============================================================
   *  디버그 · QA 훅
   * ============================================================ */
  SW.debug = {
    state: function () {
      if (!G) return null;
      var p = G.player;
      return {
        mode: G.mode, active: G.active, paused: G.paused, over: G.over, time: +G.time.toFixed(2), stageTime: +G.stageTime.toFixed(2),
        ship: G.shipId, stageIdx: G.stageIdx, score: G.score, kills: G.kills,
        hp: p.hp, maxHp: p.maxHp, inv: +p.inv.toFixed(2), weapon: p.weapon, missiles: p.missiles, shield: p.shield,
        wingT: +p.wingT.toFixed(1), droneT: +p.droneT.toFixed(2), droneN: p.droneN || 0, drones: G.drones.length,
        ult: +p.ult.toFixed(1), ultOn: p.ultOn, ultT: +p.ultT.toFixed(2), ultBomb: G.ultBomb || 0, ultWave: G.ultWave || 0,
        shake: +G.shake.toFixed(3), calmT: +G.calmT.toFixed(2),
        tremor: G.tremor ? { t: +G.tremor.t.toFixed(3), dur: G.tremor.dur, amp: G.tremor.amp, kind: G.tremor.kind } : null,
        hitstopT: +(G.hitstopT || 0).toFixed(3), hitstopN: G.hitstopN || 0, hitstopLast: G.hitstopLast || 0,
        sp1: +p.sp1.toFixed(2), sp2: +p.sp2.toFixed(2), sp1Max: p.sp1Max, sp2Max: p.sp2Max,
        boostT: +p.boostT.toFixed(2), guardT: +p.guardT.toFixed(2), fortT: +p.fortT.toFixed(2), empT: +G.empT.toFixed(2),
        boostSpd: +(p.boostSpd || 1), boostRate: +(p.boostRate || 1), specCast: { tac: G.specCast.tac, sup: G.specCast.sup, ult: G.specCast.ult },
        cine: G.cine ? { id: G.cine.id, t: +G.cine.t.toFixed(2), dur: G.cine.dur, name: G.cine.name } : null,
        beams: G.beams.length, chains: G.chains.length, shocks: G.shocks.length,
        px: +p.x.toFixed(2), py: +p.y.toFixed(2), bank: +p.bank.toFixed(2),
        enemies: G.enemies.length, ebullets: G.ebullets.length, pbullets: G.pbullets.length, items: G.items.length, parts: G.parts.length,
        boss: G.boss ? { name: G.boss.name, kind: G.boss.def ? G.boss.def.kind : '', model: G.boss.def ? (G.boss.def.model || '') : '', motion: G.boss.def ? (G.boss.def.motion || '') : '', hp: Math.round(G.boss.hp), maxHp: G.boss.maxHp, state: G.boss.state, phase: G.boss.phase, dead: G.boss.dead, x: +G.boss.x.toFixed(1), y: +G.boss.y.toFixed(1) } : null,
        waveIdx: G.waveIdx, waves: G.waves.length, slowT: +G.slowT.toFixed(2), god: G.god,
        stage: { no: G.stage.no, band: G.stage.bandId, bandName: G.stage.bandName, hpMul: G.stage.hpMul, spdMul: G.stage.spdMul, rateMul: G.stage.rateMul,
                 dmgMul: G.stage.dmgMul, mvMul: G.stage.mvMul, dropMul: G.stage.dropMul, length: G.stage.length, waveCount: G.stage.waveCount,
                 enemyTotal: G.stage.enemyTotal, clearBonus: G.stage.clearBonus, bossKind: G.stage.boss.kind, milestone: !!G.stage.milestone }
      };
    },
    fireSpecial: function (slot) { return game.trySpecial(slot); },
    resetSpecials: function () { if (G) { G.player.sp1 = 0; G.player.sp2 = 0; } },
    vibration: function () { return { log: SW.haptic ? SW.haptic.log.slice() : [], tremor: G && G.tremor ? { t: +G.tremor.t.toFixed(3), dur: G.tremor.dur, amp: G.tremor.amp, kind: G.tremor.kind } : null, shake: G ? +G.shake.toFixed(3) : null }; },
    clearVibeLog: function () { if (SW.haptic) SW.haptic.reset(); },
    grantUlt: function () { if (G) G.player.ult = 100; },
    setUlt: function (n) { if (G) G.player.ult = SW.clamp(+n || 0, 0, 100); },
    setHp: function (n) { if (G) G.player.hp = SW.clamp(+n || 0, 1, G.player.maxHp); },
    setWeapon: function (n) { if (G) G.player.weapon = SW.clamp(n | 0, 1, 5); },
    setMissiles: function (n) { if (G) G.player.missiles = SW.clamp(n | 0, 0, 3); },
    giveShield: function (n) { if (G) G.player.shield = SW.clamp(n == null ? 1 : n, 0, 3); },
    giveWings: function () { if (G) { G.player.wingT = 40; } },
    giveItem: function (kind) { if (G) spawnItem(G.player.x, G.player.y + 4, kind || 'W'); },
    clearItems: function () { if (G) G.items.length = 0; },
    god: function (on) { if (G) G.god = !!on; },
    timeScale: function (k) { if (G) G.timeScale = Math.max(0.1, +k || 1); },
    setPlayer: function (x, y) { if (G) { G.player.x = x; G.player.y = y; } },
    skipToBoss: function () { if (G && G.mode === 'waves') { G.stageTime = G.stage.length; G.waveIdx = G.waves.length; } },
    damageBoss: function (n) { if (G && G.boss) damageBoss(G.boss, n == null ? 999999 : n, {}); },
    killEnemies: function () { if (G) for (var i = 0; i < G.enemies.length; i++) if (!G.enemies[i].dead) killEnemy(G.enemies[i]); },
    hurt: function (n) { if (G) { G.player.inv = 0; hitPlayer(n || 10); } },
    clearBullets: function () { if (G) clearBullets(false); },
    spawn: function (key, x, y) { if (G) return addEnemy(key, x == null ? 0 : x, y == null ? 30 : y, { k: 'hover', tx: x || 0, ty: y == null ? 30 : y, vy: -18, dir: 1, hs: 2, hold: 20, phase: 'in' }); },
    items: function () { return G ? G.items.map(function (i) { return { kind: i.kind, x: +i.x.toFixed(1), y: +i.y.toFixed(1) }; }) : []; },
    playerScreen: function () { if (!G) return null; var s = SW.toScreen(G.player.x, G.player.y); return { x: s.x, y: s.y }; },
    bossScreen: function () { if (!G || !G.boss) return null; var s = SW.toScreen(G.boss.x, G.boss.y); return { x: s.x, y: s.y }; }
  };
})();
