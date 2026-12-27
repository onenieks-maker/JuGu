/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — 격투게임식 측면·대각선 3D 아레나 카메라
 *  - 두 파이터(p1↔p2)를 잇는 축의 수직 측면에서 약 32° 대각선으로
 *    두 파이터의 중점(midpoint)을 바라보는 3D 격투 카메라 (철권 / 드래곤볼 / 나루토 스톰식)
 *    → 화면 왼쪽 = 나(근거리), 오른쪽 = 상대(원거리)로 나란히 서서 마주 본다.
 *  - 두 파이터 거리에 비례한 자동 줌(4.8~9.5m) + 세로 화면 FOV 확장으로 양쪽 전신 확보
 *  - 모바일 세로 화면에서는 3D 뷰 중심을 화면 상단 42~43%로 올려(setViewOffset)
 *    상단 HUD와 하단 터치 버튼 사이의 빈 공간에 두 파이터가 뜨게 한다.
 *  - 마우스 드래그 시점 회전(오비트) / 휠 줌 / 강공격 셰이크
 *  - 인트로 스윕 · 궁극기 줌인 · KO·승리 오비트 시네마틱
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const T = global.THREE;

  const SIDE_DIAG = 0.56;        // 측면 수직선에서 나(플레이어) 쪽 뒤로 32° 대각선
  const DIST_MIN = 4.8;          // 자동 줌 최소 거리 (m)
  const DIST_MAX = 9.5;          // 자동 줌 최대 거리 (m)
  const DIST_MAX_PORTRAIT = 12.4; // 세로 화면 — 양쪽이 화면에 다 들어오도록 거리 여유
  const BODY_PAD = 0.85;         // 화면 좌우 반폭에 더하는 몸통·모션·여유 (m)
  const FIT = 0.9;               // 화면 폭 대비 채움 비율
  const V_FIT = 1.55;            // 세로 최소 반높이 여유 (m)
  const LOOK_Y = 0.98;           // 바라보는 기준 높이 (허리~가슴)
  const ELEV = 0.21;             // 기본 상하 각도 (약 12° 내려다봄)
  const YAW_FOLLOW = 4.2;        // 파이터 축 추적 속도 (1/s)

  function angLerp(a, b, k) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function BattleCamera(camera) {
    this.cam = camera;
    this.cur = new T.Vector3(0, 3, -8);
    this.look = new T.Vector3(0, LOOK_Y, 0);
    this.shakeAmp = 0; this.shakePhase = 0; this.punchAmp = 0;
    this.orbitYaw = 0; this.orbitPitch = 0; this.zoom = 1;
    this.mode = 'follow';
    this.cine = null; this.cineT = 0; this.cineDur = 0; this.cineData = null;
    this.curYaw = 0; this.started = false;
    this.axisYaw = 0;
    this.followDist = 6; this.followYaw = 0; this.followLookY = LOOK_Y; this._elev = ELEV;
    this._p = new T.Vector3(); this._l = new T.Vector3();
    this._vw = 0; this._vh = 0; this._touch = null; this._aspect = 16 / 9; this._fov = 50;
  }

  BattleCamera.prototype.reset = function () {
    this.started = false; this.shakeAmp = 0; this.punchAmp = 0; this.orbitYaw = 0; this.orbitPitch = 0; this.zoom = 1;
    this.mode = 'follow'; this.cine = null;
  };
  /* [Phase 2] 설정 → 카메라 흔들림·펀치 OFF (히트스톱·피격 플래시·데미지 숫자는 유지) */
  function shakeOn() { try { return !(global.FH && FH.Motion && FH.Motion.shake === false); } catch (e) { return true; } }
  BattleCamera.prototype.shake = function (a) { if (!shakeOn()) return; this.shakeAmp = Math.max(this.shakeAmp, a); };
  /* Impact Engine 2.0 — 타격 순간 카메라 푸시 펀치(뒤로 튀었다 복귀) */
  BattleCamera.prototype.punch = function (a) { if (!shakeOn()) return; this.punchAmp = Math.max(this.punchAmp || 0, a); };
  BattleCamera.prototype.orbit = function (dx, dy) {
    this.orbitYaw = clamp(this.orbitYaw - dx * 0.0055, -0.95, 0.95);
    this.orbitPitch = clamp(this.orbitPitch + dy * 0.0035, -0.42, 0.55);
  };
  BattleCamera.prototype.zoomBy = function (d) {
    this.zoom = Math.max(0.72, Math.min(1.45, this.zoom + d * 0.0012));
  };
  BattleCamera.prototype.recenter = function () { this.orbitYaw *= 0.9; this.orbitPitch *= 0.9; };
  BattleCamera.prototype.startCine = function (type, dur, data) {
    this.mode = 'cine'; this.cine = type; this.cineT = 0; this.cineDur = dur; this.cineData = data || {};
  };
  BattleCamera.prototype.endCine = function () { if (this.mode === 'cine') { this.mode = 'follow'; this.cine = null; } };
  BattleCamera.prototype.setMode = function (m) { this.mode = m; this.cine = null; };

  /* ---------------- 뷰포트(화면 비율) 대응: FOV · 세로 화면 뷰 오프셋 ----------------
   *  - 가로 화면: 수직 FOV 50°
   *  - 세로 화면: 가로 시야가 너무 좁아지지 않게 수직 FOV 를 최대 70°까지 확장
   *  - 모바일(터치) 세로 화면: 3D 뷰 중심을 화면 상단 43% 지점으로 올려
   *    상단 HUD 와 하단 조이스틱/공격 버튼 사이의 빈 공간에 두 파이터를 띄운다. */
  BattleCamera.prototype.refreshViewport = function (force) {
    const W = Math.max(1, global.innerWidth | 0), H = Math.max(1, global.innerHeight | 0);
    const touch = !!(global.document && global.document.body && global.document.body.classList.contains('touch-on'));
    if (!force && W === this._vw && H === this._vh && touch === this._touch) return;
    this._vw = W; this._vh = H; this._touch = touch;
    const aspect = W / Math.max(1, H);
    let fov = 50;
    if (aspect < 1.15) fov = Math.min(70, 50 + (1.15 - aspect) * 29.5);
    else if (aspect > 2.0) fov = 46;
    this._aspect = aspect; this._fov = fov;
    const c = this.cam;
    c.fov = fov; c.aspect = aspect;
    let cyFrac = 0.5;
    if (aspect < 0.95) cyFrac = touch ? 0.43 : 0.44;   // 세로 화면 — 3D 중심을 위로
    else if (touch) cyFrac = 0.46;                      // 가로 터치 — 약간만 위로
    if (Math.abs(cyFrac - 0.5) < 0.002) c.clearViewOffset();
    else c.setViewOffset(W, H, 0, Math.max(-H, Math.round(H / 2 - H * cyFrac)), W, H);
    c.updateProjectionMatrix();
  };

  /* ---------------- 격투게임식 측면·대각선 팔로우 카메라 ---------------- */
  BattleCamera.prototype._followTargets = function (ctx, dt) {
    const b = ctx.battle || ctx;
    const p = b.playerActive ? b.playerActive() : null;
    const e = b.enemyActive ? b.enemyActive(b.playerSide) : null;
    const arenaR = b.arena && b.arena.def ? b.arena.def.radius : 9.5;
    const camR = b.arena && b.arena.def ? b.arena.def.camRadius : 11;
    if (!p) { this._p.set(0, 4, -8); this._l.set(0, LOOK_Y, 0); return { camR: camR, arenaR: arenaR, sep: 3 }; }

    const ex = e ? e.pos.x : p.pos.x + Math.sin(p.facing) * 3;
    const ez = e ? e.pos.z : p.pos.z + Math.cos(p.facing) * 3;
    const dx = ex - p.pos.x, dz = ez - p.pos.z;
    const sep = Math.hypot(dx, dz);
    // 나 → 상대 방향 각도 (dir = (sin, cos))
    const ay = sep > 0.08 ? Math.atan2(dx, dz) : p.facing;
    this.axisYaw = ay;

    // 카메라 방위 = 축의 수직 측면(ay − π/2) 에서 나 쪽 뒤로 32° 대각선(−SIDE_DIAG) + 사용자 오비트
    //  → 내 캐릭터가 왼쪽(근거리), 상대가 오른쪽(원거리)에서 서로 마주 보는 구도
    const baseYaw = ay - Math.PI / 2 - SIDE_DIAG + this.orbitYaw;
    this.followYaw = baseYaw;

    // 자동 줌 — 원근 보정: 대각선 카메라라서 "나"(근거리) 쪽 파이터가 (sep/2)·sin32° 만큼 카메라에 가깝다.
    //  필요한 수평 거리 = 근거리 파이터의 깊이 감소 + 화면 좌우 반폭/(tanH·FIT)
    const tanV = Math.tan((this._fov || 50) * Math.PI / 360);
    const tanH = tanV * (this._aspect || 1.6);
    const aspect = this._aspect || 1.6;
    const half = sep * 0.5;
    const nearCut = half * Math.sin(SIDE_DIAG);
    const halfLat = half * Math.cos(SIDE_DIAG) + BODY_PAD;
    const distHNeed = nearCut + halfLat / (tanH * FIT);
    const maxDist = aspect < 0.95 ? DIST_MAX_PORTRAIT : DIST_MAX;
    let dist = Math.max(distHNeed / Math.cos(ELEV), V_FIT / tanV, DIST_MIN);
    dist = Math.max(3.4, Math.min(maxDist, dist) * this.zoom);
    this.followDist = dist;

    const elev = clamp(ELEV + this.orbitPitch * 0.62, 0.05, 0.62);
    this._elev = elev;
    const jumpY = clamp(((p.y || 0) + (e ? e.y || 0 : 0)) * 0.5, 0, 2.2) * 0.5;
    const lookY = LOOK_Y + jumpY;
    this.followLookY = lookY;

    const mx = (p.pos.x + ex) * 0.5, mz = (p.pos.z + ez) * 0.5;
    const distH0 = dist * Math.cos(elev);

    // 장애물(경기장 외곽 기둥·건물·암석) 회피:
    //  카메라가 경기장 반경(camRadius) 밖으로 나가게 되면 방위를 축 주변으로 조금 돌려
    //  (+0.95rad: 상대 쪽 대각선 / −0.80rad: 내 뒤쪽) 안쪽으로 들어오게 한다.
    //  0 < ay − yaw < π 범위이므로 화면 왼쪽(나)·오른쪽(상대) 순서는 그대로 유지된다.
    let yaw = baseYaw;
    let bestR = Math.hypot(mx + Math.sin(baseYaw) * distH0, mz + Math.cos(baseYaw) * distH0);
    let bestYaw = baseYaw, found = bestR <= camR;
    if (!found) {
      for (let s = 0.1; s <= 0.951; s += 0.1) {
        const cands = s <= 0.801 ? [baseYaw + s, baseYaw - s] : [baseYaw + s];
        for (let k = 0; k < cands.length; k++) {
          const ty = cands[k];
          const r = Math.hypot(mx + Math.sin(ty) * distH0, mz + Math.cos(ty) * distH0);
          if (r <= camR) { yaw = ty; found = true; break; }
          if (r < bestR - 0.05) { bestR = r; bestYaw = ty; }
        }
        if (found) break;
      }
      if (!found) yaw = bestYaw;
    }
    this.followYaw = yaw;
    if (!this.started) this.curYaw = yaw;
    else this.curYaw = angLerp(this.curYaw, yaw, 1 - Math.exp(-YAW_FOLLOW * Math.max(0.001, dt)));

    const ox = Math.sin(this.curYaw), oz = Math.cos(this.curYaw);
    let distH = distH0;
    let rise = dist * Math.sin(elev);
    // 경기장 카메라 반경(camRadius) 클램프 — 방위축은 유지하고 거리만 줄인다
    const bd = mx * ox + mz * oz;
    const maxH = -bd + Math.sqrt(Math.max(0, bd * bd + camR * camR - (mx * mx + mz * mz)));
    if (distH > maxH) {
      const s = Math.max(0.3, maxH / Math.max(0.001, distH));
      distH *= s; rise *= s;
    }
    this._p.set(mx + ox * distH, Math.max(1.0, lookY + rise), mz + oz * distH);
    this._l.set(mx, lookY, mz);
    return { camR: camR, arenaR: arenaR, sep: sep };
  };

  BattleCamera.prototype.update = function (dt, ctx) {
    const cam = this.cam;
    this.refreshViewport(false);
    let targetPos = this._p, targetLook = this._l;
    let k = 1 - Math.exp(-7 * dt), kLook = 1 - Math.exp(-10 * dt);
    if (this.mode === 'cine' && this.cine) {
      this.cineT += dt;
      const p = this.cineT / Math.max(0.001, this.cineDur);
      if (this.cine === 'intro') {
        // 페이스오프: 측면 대각선에서 살짝 더 돌아 낮게 들어오며 팔로우 구도로 합류
        const b = ctx;
        const pl = b.playerActive ? b.playerActive() : null, en = b.enemyActive ? b.enemyActive(b.playerSide) : null;
        if (pl && en) {
          this._followTargets(b, dt);
          const fx = this._p.x, fy = this._p.y, fz = this._p.z;
          const lx = this._l.x, ly = this._l.y, lz = this._l.z;
          const e = p * p * (3 - 2 * p);
          const a = this.curYaw + (1 - e) * 1.15;
          const rad = Math.hypot(fx - lx, fz - lz);
          const d = rad * (1 + (1 - e) * 0.16);
          this._p.set(lx + Math.sin(a) * d, Math.max(0.85, ly + (fy - ly) * (0.42 + 0.58 * e)), lz + Math.cos(a) * d);
          this._l.set(lx, ly, lz);
          targetPos = this._p; targetLook = this._l;
          k = 1 - Math.exp(-8 * dt); kLook = 1 - Math.exp(-11 * dt);
        }
      } else if (this.cine === 'ultimate') {
        // 공격자 정면 줌인 → 임팩트 시 상대 쪽으로 스윙
        const att = this.cineData.attacker, tgt = this.cineData.target;
        if (att) {
          const fx = Math.sin(att.facing), fz = Math.cos(att.facing);
          const rx = Math.cos(att.facing), rz = -Math.sin(att.facing);
          if (this.cineT < this.cineDur * 0.72) {
            // 줌인
            const d = 2.9 - p * 1.15, sx = 0.9;
            this._p.set(att.pos.x + fx * d + rx * sx, 1.35 + p * 0.25 + att.y, att.pos.z + fz * d + rz * sx);
            this._l.set(att.pos.x, 1.3 + att.y, att.pos.z);
            k = 1 - Math.exp(-11 * dt);
          } else {
            const q = (this.cineT - this.cineDur * 0.72) / (this.cineDur * 0.28);
            if (tgt) {
              this._p.set(tgt.pos.x - fx * 2.4 + rx * 3.2, 2.0 + tgt.y, tgt.pos.z - fz * 2.4 + rz * 3.2);
              this._l.set(tgt.pos.x, 1.2 + tgt.y, tgt.pos.z);
            }
            k = 1 - Math.exp(-14 * dt);
          }
          targetPos = this._p; targetLook = this._l;
        }
      } else if (this.cine === 'ko') {
        const bad = this.cineData.loser;
        if (bad) {
          const a = this.cineData.startYaw + p * 1.15;
          const d = 3.6 + p * 0.6;
          this._p.set(bad.pos.x + Math.sin(a) * d, 1.25 + p * 0.45 + bad.y, bad.pos.z + Math.cos(a) * d);
          this._l.set(bad.pos.x, 0.95 + bad.y * 0.5, bad.pos.z);
          targetPos = this._p; targetLook = this._l; k = 1 - Math.exp(-9 * dt);
        }
      } else if (this.cine === 'victory') {
        const w = this.cineData.winner;
        if (w) {
          const a = this.cineData.startYaw + p * 1.4;
          const d = 3.4 - p * 0.5;
          this._p.set(w.pos.x + Math.sin(a) * d, 1.45 + p * 0.3 + w.y, w.pos.z + Math.cos(a) * d);
          this._l.set(w.pos.x, 1.25 + w.y, w.pos.z);
          targetPos = this._p; targetLook = this._l; k = 1 - Math.exp(-8 * dt);
        }
      }
      if (this.cineT >= this.cineDur) { this.mode = 'follow'; this.cine = null; }
    } else {
      this._followTargets(ctx, dt);
      targetPos = this._p; targetLook = this._l;
    }

    // 스무딩
    this.cur.lerp(targetPos, k);
    this.look.lerp(targetLook, kLook);
    // 경계 재클램프
    const camR = (ctx && ctx.arena && ctx.arena.def) ? ctx.arena.def.camRadius : 11;
    const pr = Math.hypot(this.cur.x, this.cur.z);
    if (pr > camR) { this.cur.x *= camR / pr; this.cur.z *= camR / pr; }
    if (this.cur.y < 0.55) this.cur.y = 0.55;

    // 셰이크
    cam.position.copy(this.cur);
    if (this.punchAmp > 0.0008) {
      // 시선 반대 방향으로 카메라를 순간적으로 밀었다가 지수 감쇠로 복귀
      const vx = this.cur.x - this.look.x, vy = this.cur.y - this.look.y, vz = this.cur.z - this.look.z;
      const vl = Math.hypot(vx, vy, vz) || 1;
      const pk = this.punchAmp;
      cam.position.x += (vx / vl) * pk * 0.9;
      cam.position.y += (vy / vl) * pk * 0.5;
      cam.position.z += (vz / vl) * pk * 0.9;
      this.punchAmp *= Math.exp(-9.5 * dt);
      if (this.punchAmp < 0.0008) this.punchAmp = 0;
    }
    if (this.shakeAmp > 0.0005) {
      this.shakePhase += dt * 55;
      const a = this.shakeAmp;
      cam.position.x += Math.sin(this.shakePhase * 1.3) * a * 0.42;
      cam.position.y += Math.sin(this.shakePhase * 1.9 + 1.1) * a * 0.34;
      cam.position.z += Math.cos(this.shakePhase * 1.1) * a * 0.42;
      this.shakeAmp *= Math.exp(-9 * dt);
    }
    cam.lookAt(this.look);
    if (this.shakeAmp > 0.0005) {
      cam.rotation.z += Math.sin(this.shakePhase * 1.7) * this.shakeAmp * 0.06;
    }
    this.started = true;
  };

  FH.BattleCamera = BattleCamera;
})(window);
