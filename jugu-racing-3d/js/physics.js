/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — PHASE 2. 자동차 물리엔진 (독립 모듈, 의존성 0)
   ──────────────────────────────────────────────────────────────────────────
   · 고정 시간 간격(fixed dt = 1/120 s) accumulator 와 렌더 프레임 분리
   · 12가지 물리 모델을 실제 계산식으로 구현
       1 엔진 토크 곡선·RPM            7 언더스티어/오버스티어(마찰원·하중이동)
       2 기어비(6단+R)·자동/수동 변속    8 드리프트·슬립각·핸드브레이크
       3 질량·관성 모멘트(Izz)          9 서스펜션 피치·롤·범프(스프링-댐퍼)
       4 구동방식(FWD/RWD/AWD)·제동    10 차량-차량/차량-벽 충돌·감속
       5 Pacejka 간략 타이어·마찰원    11 노면 마찰계수(아스팔트/젖음/자갈/연석/오프로드)
       6 횡방향 코너링 힘              12 공기저항(Cd·A·v²)·다운포스
   · 좌표계: 월드 XZ 평면(y 위), yaw=0 → 전방 +Z, rotation.y=yaw.
       전방 e_f=(sinψ,cosψ), 좌측(+X 로컬) e_l=(cosψ,-sinψ)
   · 노면 충돌 데이터(트랙 스플라인 샘플)는 시각 모델과 완전히 분리 — 이 모듈은
     track.samples/길이/폭/마찰계수만 소비한다.
   · 브라우저: window.JGRPhysics / Node: module.exports
   ══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JGRPhysics = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var FIXED_DT = 1 / 120;          /* 고정 물리 스텝 */
  var MAX_SUBSTEPS = 40;           /* 프레임당 최대 스텝(저fps에서도 실시간 유지, 스파이럴 방지 상한) */
  var RHO = 1.225;                 /* 공기 밀도 kg/m³ */
  var G = 9.81;
  /* ── 그립·보조 튜닝 상수 (2026-12-31: "너무 잘 미끄러진다" 피드백 반영) ── */
  var GRIP_LAT_K = 1.10;           /* 횡 타이어 그립 전역 상향(아스팔트 스포츠카 1.1~1.25 g) */
  var TIRE_STIFF_K = 1.22;         /* Pacejka 강성 B 상향 → 피크 슬립각 축소(민감·안정된 코너링) */
  var HB_REAR_GRIP = 0.60;         /* 핸드브레이크 시 후륜 그립 감소폭(드리프트 강도) */
  var DRIFT_HOLD_T = 1.25;         /* 핸드브레이크 후 드리프트 유지(ESC/TCS 해제 유예) 시간 s */

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sgn(v) { return v < 0 ? -1 : (v > 0 ? 1 : 0); }
  function wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  /* ── 1. 엔진 토크 곡선 ─────────────────────────────────────────────── */
  function torqueAt(spec, rpm) {
    var c = spec.torqueCurve;
    if (!c || !c.length) return 0;
    if (rpm <= c[0][0]) return c[0][1];
    for (var i = 1; i < c.length; i++) {
      if (rpm <= c[i][0]) {
        var t = (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0] || 1);
        return lerp(c[i - 1][1], c[i][1], t);
      }
    }
    /* 레드라인 초과: 마지막 토크에서 급감 */
    var last = c[c.length - 1];
    return Math.max(0, last[1] * (1 - (rpm - last[0]) / 600));
  }

  /* ── 5. Pacejka 간략 매직 포뮬러 (횡력) ──────────────────────────────── */
  /* Fy = -D·sin(C·atan(B·α)),  D = μ·Fz (피크)  — α: 슬립각(rad) */
  function pacejka(alpha, B, C, peak) {
    return -peak * Math.sin(C * Math.atan(B * alpha));
  }

  /* ── 트랙 스플라인 샘플 질의 (시각 모델과 분리된 충돌 데이터) ─────────── */
  /* samples[i] = { x, z, tx, tz, nx, nz, s, halfW, shoulder, mu, muSh, curb }
     n = (tz, -tx) : 진행방향 기준 좌측(+X 로컬) 단위 법선
     반환: { i, s, d, halfW, shoulder, mu, muSh, onCurb } */
  function sampleTrack(track, x, z, hint) {
    var S = track.samples, N = S.length;
    var best = -1, bestD = 1e30;
    var i, j, dx, dz, d2;
    if (hint != null && hint >= 0) {
      for (j = -18; j <= 18; j++) {
        i = ((hint + j) % N + N) % N;
        dx = x - S[i].x; dz = z - S[i].z; d2 = dx * dx + dz * dz;
        if (d2 < bestD) { bestD = d2; best = i; }
      }
      /* 힌트가 빗나갔으면 전역 재검색 */
      if (bestD > 60 * 60) { best = -1; bestD = 1e30; }
    }
    if (best < 0) {
      /* 4개 간격 코스 탐색 후 국소 정밀 탐색 */
      var step = Math.max(1, Math.floor(N / 64));
      for (i = 0; i < N; i += step) {
        dx = x - S[i].x; dz = z - S[i].z; d2 = dx * dx + dz * dz;
        if (d2 < bestD) { bestD = d2; best = i; }
      }
      var c0 = best;
      for (j = -step; j <= step; j++) {
        i = ((c0 + j) % N + N) % N;
        dx = x - S[i].x; dz = z - S[i].z; d2 = dx * dx + dz * dz;
        if (d2 < bestD) { bestD = d2; best = i; }
      }
    }
    var p = S[best];
    dx = x - p.x; dz = z - p.z;
    var along = dx * p.tx + dz * p.tz;         /* 접선 투영 */
    var d = dx * p.nx + dz * p.nz;              /* 법선 오프셋(+ = 좌측) */
    /* 세그먼트 투영 보정(샘플 간 거리 내) */
    var s = p.s + along;
    if (s < 0) s += track.length; else if (s >= track.length) s -= track.length;
    /* 인접 샘플과 반폭/마찰 보간 */
    var p2 = along >= 0 ? S[(best + 1) % N] : S[(best - 1 + N) % N];
    var segLen = Math.max(0.01, Math.abs((p2.s - p.s + track.length) % track.length));
    var t = clamp(Math.abs(along) / segLen, 0, 1);
    var halfW = lerp(p.halfW, p2.halfW, t);
    var shoulder = lerp(p.shoulder, p2.shoulder, t);
    var mu = lerp(p.mu, p2.mu, t);
    var muSh = lerp(p.muSh, p2.muSh, t);
    return { i: best, s: s, d: d, halfW: halfW, shoulder: shoulder, mu: mu, muSh: muSh };
  }

  /* ══════════════════════════════════════════════════════════════════════
     Vehicle — 차량 1대
     ══════════════════════════════════════════════════════════════════════ */
  function Vehicle(spec, track) {
    this.spec = spec;
    this.track = track || null;
    this.mass = spec.mass;
    this.a = spec.cgFront;                    /* 무게중심 → 앞축 거리 */
    this.b = spec.cgRear;                     /* 무게중심 → 뒷축 거리 */
    this.L = this.a + this.b;                 /* 축거 */
    this.width = spec.width;
    this.h = spec.cgHeight;
    this.Izz = spec.inertia || (spec.mass * (this.L * this.L + this.width * this.width) / 12) * 1.15;
    this.trackWidth = spec.trackWidth || this.width * 0.86;
    this.wheelR = spec.wheelRadius;

    /* 상태 */
    this.x = 0; this.z = 0; this.yaw = 0;
    this.vx = 0; this.vy = 0; this.omega = 0;  /* 로컬 전방/측방 속도, 요레이트 */
    this.steer = 0;                            /* 실제 조향각(rad) */
    this.rpm = spec.idleRpm;
    this.gear = 1;                             /* 1..N, -1 = R */
    this.shiftTimer = 0;
    this.shiftLock = 0;
    this.throttle = 0; this.brake = 0; this.handbrake = 0; this.steerInput = 0;
    this.shiftRequest = 0;
    this.prevAx = 0; this.prevAy = 0;

    /* 서스펜션(스프링-댐퍼 2차계) */
    this.sus = {
      pitch: 0, pitchV: 0, roll: 0, rollV: 0, heave: 0, heaveV: 0,
      wheel: [0, 0, 0, 0]      /* FL FR RL RR 압축량(m, 음수=수축) */
    };
    this.bumpPhase = (spec.seed || 0) * 1.7;

    /* 타이어/노면 상태(외부 표시·이펙트용) */
    this.slipF = 0; this.slipR = 0; this.slipAngle = 0;
    this.wheelSpin = 0; this.skid = 0;          /* 0..1 스키드 강도 */
    this.surfaceMu = 1; this.onRoad = true; this.offRoad = false; this.onCurb = false;
    this.s = 0; this.d = 0; this.trackIdx = -1;
    this.wallHit = 0; this.carHit = 0;
    this.distance = 0;
    this.wheelAngle = 0;                        /* 휠 회전각(시각용) */
    this.reverseTimer = 0;
    this.revUsed = false;
    this.revArm = true;
    this.downforce = 0;
    this.normalLoad = 0;
    this.latGripG = 0;
    this.tcsCut = 0;
    this.driftLatch = 0; this.escTorque = 0; this.escActive = false; this.escCut = 0;
    this.frozen = false;
    this.airborne = false;
    this.lastWallNormal = { x: 0, z: 0 };
    /* 플레이어 전용 옵트인 완화(기본은 AI·단위테스트와 동일한 1.0 / false) */
    this.playerGripK = 1.0;        /* >1 이면 횡 그립 배율(GRIP_LAT_K × 이 값) */
    this.playerWallEase = false;   /* true 이면 벽 충돌 반발·스크레이프 감속 약 25% 완화 */
    this.reset(0, 0, 0);
  }

  Vehicle.prototype.reset = function (x, z, yaw, s) {
    this.x = x; this.z = z; this.yaw = yaw || 0;
    this.vx = 0; this.vy = 0; this.omega = 0;
    this.steer = 0; this.steerInput = 0;
    this.gear = 1; this.shiftTimer = 0; this.shiftLock = 0; this.rpm = this.spec.idleRpm;
    this.throttle = 0; this.brake = 0; this.handbrake = 0; this.shiftRequest = 0;
    this.prevAx = 0; this.prevAy = 0;
    this.sus.pitch = 0; this.sus.pitchV = 0; this.sus.roll = 0; this.sus.rollV = 0;
    this.sus.heave = 0; this.sus.heaveV = 0; this.sus.wheel = [0, 0, 0, 0];
    this.slipF = 0; this.slipR = 0; this.slipAngle = 0; this.skid = 0; this.wheelSpin = 0;
    this.distance = 0; this.wallHit = 0; this.carHit = 0; this.reverseTimer = 0;
    this.tcsCut = 0; this.driftLatch = 0; this.escTorque = 0; this.escActive = false; this.escCut = 0;
    this.revUsed = false; this.revArm = true; this.downforce = 0; this.normalLoad = 0;
    this.s = s || 0; this.d = 0; this.trackIdx = -1;
    if (this.track) {
      var q = sampleTrack(this.track, x, z, -1);
      this.trackIdx = q.i; this.s = q.s; this.d = q.d;
    }
  };

  Vehicle.prototype.setInput = function (inp) {
    inp = inp || {};
    this.steerInput = clamp(inp.steer || 0, -1, 1);
    this.throttle = clamp(inp.throttle || 0, 0, 1);
    this.brake = clamp(inp.brake || 0, 0, 1);
    this.handbrake = clamp(inp.handbrake || 0, 0, 1);
    if (inp.shiftUp) this.shiftRequest = 1;
    if (inp.shiftDown) this.shiftRequest = -1;
  };

  Vehicle.prototype.requestShift = function (dir) { this.shiftRequest = dir > 0 ? 1 : -1; };

  Object.defineProperty(Vehicle.prototype, 'speed', {
    get: function () { return Math.sqrt(this.vx * this.vx + this.vy * this.vy); }
  });
  Object.defineProperty(Vehicle.prototype, 'forwardSpeed', { get: function () { return this.vx; } });
  Object.defineProperty(Vehicle.prototype, 'speedKmh', { get: function () { return this.speed * 3.6; } });
  Object.defineProperty(Vehicle.prototype, 'gearCount', { get: function () { return this.spec.gears.length; } });

  /* 기어비: gear -1 = 후진 */
  Vehicle.prototype.gearRatio = function (g) {
    if (g < 0) return -this.spec.reverseRatio;
    return this.spec.gears[clamp(g - 1, 0, this.spec.gears.length - 1)];
  };

  /* 변속 — 자동/수동 */
  Vehicle.prototype.updateGearbox = function (dt) {
    var sp = this.spec;
    if (this.shiftLock > 0) this.shiftLock -= dt;
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    var auto = sp.autoTransmission !== false;
    var maxG = sp.gears.length;
    /* 판단 기준 RPM: 클러치가 붙은 상태의 바퀴 환산 RPM(스무딩 지연에 영향받지 않음) */
    var wheelRpmNow = Math.abs(this.vx) / (2 * Math.PI * this.wheelR) * 60;
    var rpmRef = Math.max(sp.idleRpm, wheelRpmNow * Math.abs(this.gearRatio(this.gear)) * sp.finalDrive);
    if (this.gear === 1 && this.vx >= -0.5 && this.vx < 4) {
      rpmRef = Math.max(rpmRef, sp.idleRpm + this.throttle * (Math.min(sp.redlineRpm * 0.72, 3800) - sp.idleRpm));
    }

    if (this.shiftRequest !== 0 && this.shiftTimer <= 0.05 && this.shiftLock <= 0) {
      var dir = this.shiftRequest;
      if (dir > 0) {
        if (this.gear < maxG) { this.gear += 1; this.shiftTimer = sp.shiftTime || 0.22; this.shiftLock = (sp.shiftTime || 0.22) + 0.35; }
        else if (this.gear < 0) { this.gear = 1; this.shiftTimer = sp.shiftTime || 0.22; this.shiftLock = (sp.shiftTime || 0.22) + 0.35; }
      } else {
        if (this.gear > 1) { this.gear -= 1; this.shiftTimer = sp.shiftTime || 0.22; this.shiftLock = (sp.shiftTime || 0.22) + 0.35; }
        else if (this.gear === 1 && this.vx < 1.5) { this.gear = -1; this.shiftTimer = sp.shiftTime || 0.22; this.shiftLock = (sp.shiftTime || 0.22) + 0.35; }
      }
      this.shiftRequest = 0;
    }

    if (auto) {
      /* 후진(R) 로직:
         · 전진 중 정지 상태에서 브레이크 유지(0.3s) → R 진입
         · R에서 실제로 후진(revUsed)했거나 브레이크를 뗐다가 다시 밟으면, 정지+브레이크 → 1단 복귀
         · 1단 복귀 직후에는 브레이크를 뗘야 다음 R 진입 가능(왕복 채터링 방지) */
      if (this.brake < 0.3) this.revArm = true;
      if (this.gear > 0) {
        this.revUsed = false;
        if (this.revArm && this.brake > 0.45 && this.throttle < 0.05 && this.vx < 0.45 && this.vx > -0.3) {
          this.reverseTimer += dt;
          if (this.reverseTimer > 0.30 && this.shiftTimer <= 0) {
            this.gear = -1; this.shiftTimer = sp.shiftTime || 0.22; this.shiftLock = 0.5;
            this.reverseTimer = 0; this.revUsed = false;
          }
        } else this.reverseTimer = 0;
      } else {
        if (this.vx < -0.8) this.revUsed = true;
        if (this.revArm && this.revUsed && this.brake > 0.45 && this.throttle < 0.05 && this.vx > -0.45 && this.shiftTimer <= 0) {
          this.gear = 1; this.shiftTimer = sp.shiftTime || 0.22; this.shiftLock = 0.5; this.revArm = false; this.revUsed = false; this.reverseTimer = 0;
        }
      }
      if (this.gear > 0 && this.shiftTimer <= 0 && this.shiftLock <= 0) {
        var upAt = sp.shiftUpRpm || (sp.redlineRpm * 0.9);
        var thrShift = upAt * (0.70 + 0.17 * this.throttle);   /* 스로틀에 따른 변속 시점(전개 0.87·전부하) */
        if (rpmRef > Math.min(sp.redlineRpm, thrShift) && this.gear < maxG) {
          this.gear += 1; this.shiftTimer = sp.shiftTime || 0.22; this.shiftLock = (sp.shiftTime || 0.22) + 0.3;
        } else if (rpmRef < (sp.shiftDownRpm || sp.idleRpm + 1100) && this.gear > 1) {
          this.gear -= 1; this.shiftTimer = (sp.shiftTime || 0.22) * 0.6; this.shiftLock = (sp.shiftTime || 0.22) * 0.6 + 0.3;
        }
      }
    }
  };

  /* 고정 스텝 1회 */
  Vehicle.prototype.step = function (dt) {
    var sp = this.spec;
    dt = dt || FIXED_DT;

    /* ── 0. 노면 질의 (트랙 스플라인 = 충돌 데이터) ──────────────────── */
    var mu = 1.0, onRoad = true, onCurb = false, offRoad = false;
    if (this.track) {
      var q = sampleTrack(this.track, this.x, this.z, this.trackIdx);
      this.trackIdx = q.i; this.s = q.s; this.d = q.d;
      if (Math.abs(q.d) <= q.halfW) {
        mu = q.mu; onRoad = true; onCurb = q.curb && Math.abs(q.d) > q.halfW * 0.94;
      } else if (Math.abs(q.d) <= q.halfW + q.shoulder) {
        mu = q.muSh; onRoad = false; offRoad = true;
      } else {
        mu = q.muSh * 0.92; onRoad = false; offRoad = true;
      }
      /* 벽 충돌(가드레일/건물벽): 도로+숄더 경계 — 모든 트랙에 경계 벽 존재 */
      var wallDist = q.halfW + q.shoulder;
      var carHalfW = this.width * 0.5;
      if (Math.abs(q.d) > wallDist - carHalfW) {
        this.handleWallCollision(q, wallDist - carHalfW, dt);
      }
    }
    this.surfaceMu = mu; this.onRoad = onRoad; this.offRoad = offRoad; this.onCurb = onCurb;

    /* ── 1~2. 변속·RPM·토크 ──────────────────────────────────────────── */
    if (!this.frozen) this.updateGearbox(dt);
    var gr = this.gearRatio(this.gear);
    var wheelRpm = Math.abs(this.vx) / (2 * Math.PI * this.wheelR) * 60;
    var rpmFromWheel = wheelRpm * Math.abs(gr) * sp.finalDrive;
    var rpmTarget = Math.max(sp.idleRpm, rpmFromWheel);
    if (this.gear === 1 && this.vx >= -0.5 && this.vx < 4) {
      /* 발진: 클러치 미끄러짐 — 스로틀에 따라 RPM 상승 */
      rpmTarget = Math.max(rpmTarget, sp.idleRpm + this.throttle * (Math.min(sp.redlineRpm * 0.72, 3800) - sp.idleRpm));
    }
    if (this.gear < 0) rpmTarget = Math.min(sp.redlineRpm, Math.max(sp.idleRpm, rpmFromWheel));
    if (this.shiftTimer > 0) {
      /* 변속 중 클러치 분리 → 프리 레브 */
      rpmTarget = sp.idleRpm + this.throttle * (sp.redlineRpm * 0.55 - sp.idleRpm);
      this.rpm += (rpmTarget - this.rpm) * Math.min(1, dt * 9);
    } else {
      this.rpm += (rpmTarget - this.rpm) * Math.min(1, dt * 16);
    }
    this.rpm = clamp(this.rpm, sp.idleRpm * 0.9, sp.redlineRpm + 150);

    var torque = torqueAt(sp, this.rpm) * this.throttle;
    if (this.rpm > sp.redlineRpm) torque *= Math.max(0, 1 - (this.rpm - sp.redlineRpm) / 250); /* 레브 리미터 */
    var shiftCut = this.shiftTimer > 0 ? 0.0 : 1.0;
    torque *= shiftCut;
    /* 엔진 브레이크(스로틀 0) */
    var engBrake = (1 - this.throttle) * (this.rpm / sp.redlineRpm) * (sp.engineBrake || 28);

    /* 구동력 [N] (구동 바퀴 기준) */
    var drivetrainEff = sp.drivetrainEff || 0.9;
    var Fdrive = (torque * gr * sp.finalDrive * drivetrainEff) / this.wheelR;   /* gr<0: 후진 → 음수 */
    if (this.gear < 0) Fdrive = -(torque * Math.abs(gr) * sp.finalDrive * drivetrainEff) / this.wheelR;
    /* 주행 보조 권한: 핸드브레이크/드리프트 중에는 ESC·TCS를 풀어 드리프트를 허용한다.
       핸드브레이크를 놓아도 DRIFT_HOLD_T 동안 유예 → 스로틀로 드리프트 유지 가능 */
    var hb = this.handbrake;
    if (hb > 0.25) this.driftLatch = DRIFT_HOLD_T;
    else if (this.driftLatch > 0) this.driftLatch = Math.max(0, this.driftLatch - dt);
    var driftHold = clamp(this.driftLatch / DRIFT_HOLD_T, 0, 1);
    var tcs = sp.tcs || 0;
    var tcsAuth = tcs * (1 - clamp(hb * 2.0, 0, 1)) * (1 - 0.9 * driftHold);
    /* 트랙션 컨트롤(기본 ON): 휠스핀이 발생하면 다음 스텝에서 구동력을 부드럽게 줄인다 */
    if (tcsAuth > 0.01) {
      if (this.tcsCut > 0) Fdrive *= (1 - this.tcsCut * tcsAuth);
    }
    /* ESC 선행 구동력 컷(오버스티어 감지 시 엔진 토크 저감 — 전 스텝에서 계산된 escCut) */
    if (this.escCut > 0.01) Fdrive *= (1 - 0.85 * this.escCut);
    /* 엔진 브레이크: 진행 반대 */
    if (Math.abs(this.vx) > 0.2) Fdrive -= sgn(this.vx) * engBrake * Math.abs(gr) * sp.finalDrive / this.wheelR;

    /* 기어별 최고속 제한(자동 변속기가 더 못 올릴 때) — 레드라인 컷으로 처리됨 */

    /* ── 3·12. 하중(정적 + 하중이동 + 다운포스) ──────────────────────── */
    var v2 = this.vx * this.vx;
    var downforce = 0.5 * RHO * (sp.cla || 0) * v2;       /* Cl·A·v² */
    var W = this.mass * G;
    var axEst = this.prevAx;
    var transfer = this.mass * axEst * this.h / this.L;    /* 가속 시 뒤로, 제동 시 앞으로 */
    var Fzf = Math.max(200, W * this.b / this.L - transfer + downforce * 0.45);
    var Fzr = Math.max(200, W * this.a / this.L + transfer + downforce * 0.55);
    this.downforce = downforce;
    this.normalLoad = Fzf + Fzr;

    /* ── 4. 제동력 배분 ──────────────────────────────────────────────── */
    var brakeTotal = this.brake * (sp.maxBrakeForce || this.mass * 12);
    var bias = sp.brakeBias || 0.62;
    var Fbf = brakeTotal * bias;
    var Fbr = brakeTotal * (1 - bias);

    /* 구동 방식별 배분 */
    var dt_ = sp.driveType || 'RWD';
    var Fdf = 0, Fdr = 0;
    if (dt_ === 'FWD') { Fdf = Fdrive * 0.95; Fdr = Fdrive * 0.05; }
    else if (dt_ === 'AWD') { var aw = sp.awdSplit || 0.42; Fdf = Fdrive * aw; Fdr = Fdrive * (1 - aw); }
    else { Fdf = 0; Fdr = Fdrive; }

    /* 핸드브레이크: 뒷바퀴 잠금(강한 제동 + 슬라이드 그립) */
    Fbr += hb * (sp.handbrakeForce || this.mass * 9);
    /* 핸드브레이크 순간엔 큰 그립 감소, 놓은 뒤 driftHold 유예 동안도 후륜 그립을 낮춰 파워 슬라이드 유지 */
    var rearGripMul = (1 - HB_REAR_GRIP * hb) * (1 - 0.34 * driftHold);

    /* ── 5·6·7. 슬립각·횡력 (Pacejka) ────────────────────────────────── */
    var spd = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    var vxSafe = Math.max(Math.abs(this.vx), 1.6) * (this.vx < 0 ? -1 : 1);
    var alphaF = Math.atan2(this.vy + this.a * this.omega, vxSafe) - this.steer * sgn(this.vx === 0 ? 1 : this.vx);
    if (this.gear < 0) alphaF = Math.atan2(this.vy + this.a * this.omega, vxSafe) - this.steer;
    var alphaR = Math.atan2(this.vy - this.b * this.omega, vxSafe);
    alphaF = clamp(alphaF, -1.45, 1.45);
    alphaR = clamp(alphaR, -1.45, 1.45);
    this.slipF = alphaF; this.slipR = alphaR;
    this.slipAngle = spd > 2 ? Math.atan2(Math.abs(this.vy), Math.max(0.5, Math.abs(this.vx))) : 0;

    var tire = sp.tire || {};
    var gripK = Number(this.playerGripK); if (!(gripK > 0) || !isFinite(gripK)) this.playerGripK = gripK = 1.0;
    var B = (tire.B || 10.5) * TIRE_STIFF_K, C = tire.C || 1.48, grip = (tire.grip || 1.0) * GRIP_LAT_K * gripK;
    var muF = mu * grip * (sp.muF || 1.0);
    var muR = mu * grip * (sp.muR || 1.0) * rearGripMul;
    var peakF = muF * Fzf, peakR = muR * Fzr;
    this.latGripG = (peakF + peakR) / (this.mass * G);   /* 타이어가 낼 수 있는 최대 횡가속(g) */
    var Fyf0 = pacejka(alphaF, B, C, peakF);
    var Fyr0 = pacejka(alphaR, B * (tire.rearB || 1.0), C, peakR);

    /* 롤저항 + 구름저항 */
    var Froll = (sp.rollingResistance || 0.014) * W * sgn(this.vx);
    if (Math.abs(this.vx) < 0.15 && this.throttle < 0.02) Froll = 0;

    /* 종방향 요구(구동 + 제동 + 구름) → 마찰원으로 타이어 한계에 클램프 */
    var moving = Math.abs(this.vx) > 0.1 ? 1 : 0;
    var FxfReq = Fdf - Fbf * sgn(this.vx || 1) * moving - Froll * 0.5;
    var FxrReq = Fdr - Fbr * sgn(this.vx || 1) * moving - Froll * 0.5;
    /* 제동 시 정지 직전: 제동력이 속도를 넘으면 0으로 (발산 방지) */
    var maxFxf = peakF * 0.98, maxFxr = peakR * 0.98;

    /* FWD/RWD/AWD 구동 시 타이어 한계 초과분(휠스핀) */
    var spinF = Math.max(0, Math.abs(FxfReq) - maxFxf);
    var spinR = Math.max(0, Math.abs(FxrReq) - maxFxr);
    this.wheelSpin = clamp((spinF + spinR) / (W * 0.35), 0, 1);
    if (tcsAuth > 0.05) {
      if (this.wheelSpin > 0.24) this.tcsCut = Math.min(1, this.tcsCut + dt * 6);
      else this.tcsCut = Math.max(0, this.tcsCut - dt * 5);
    } else this.tcsCut = Math.max(0, this.tcsCut - dt * 6);
    var Fxf = clamp(FxfReq, -maxFxf, maxFxf);
    var Fxr = clamp(FxrReq, -maxFxr, maxFxr);

    /* 마찰원: 횡력은 (μFz)² - Fx² 안에서만 */
    var availF = Math.sqrt(Math.max(0, peakF * peakF - Fxf * Fxf));
    var availR = Math.sqrt(Math.max(0, peakR * peakR - Fxr * Fxr));
    var Fyf = Math.abs(Fyf0) > availF ? sgn(Fyf0) * availF : Fyf0;
    var Fyr = Math.abs(Fyr0) > availR ? sgn(Fyr0) * availR : Fyr0;

    /* 저속 구간(정지 직전)에서는 횡력을 부드럽게 감쇠 */
    var lowFade = clamp(spd / 1.2, 0, 1);
    Fyf *= lowFade; Fyr *= lowFade;

    /* ── 12. 공기저항 (Cd·A·v²) ──────────────────────────────────────── */
    var dragCoeff = 0.5 * RHO * (sp.cd || 0.32) * (sp.area || 2.1);
    var FdragX = -dragCoeff * this.vx * Math.abs(this.vx);
    var FdragY = -dragCoeff * 1.6 * this.vy * Math.abs(this.vy);

    /* 노면 구배(오르막 저항): 트랙 샘플 경사각(있다면) */
    var gradeF = 0;
    if (this.track && this.track.samples[this.trackIdx] && this.track.samples[this.trackIdx].slope) {
      gradeF = -W * Math.sin(this.track.samples[this.trackIdx].slope);
    }

    /* ── 13. ESC(자세 제어) — 요레이트·차체 슬립각을 목표 상태로 되돌리는 요 모멘트 ──
       드라이버가 원하는 요레이트(자전거 모델, 타이어 한계로 클램프)와 실제 요레이트/슬립각의
       오차에 비례한 보정 모멘트를 생성한다(개별 브레이크 차동 ≈ 요 모멘트). 기본 ON.
       핸드브레이크·드리프트 유지 구간에서는 해제되어 드리프트가 자연스럽게 터진다. */
    var escSpec = sp.esc == null ? 1.0 : sp.esc;
    var escAuth = escSpec * (1 - clamp(hb * 1.6, 0, 1)) * (1 - driftHold);
    var mEsc = 0, escAct = 0, escMax = 0;
    var vxAbs = Math.abs(this.vx);
    this.escActive = false;
    if (escAuth > 0.02 && vxAbs > 3.5) {
      var kinOmega = this.vx * Math.tan(this.steer) / (this.L + 0.0014 * this.vx * this.vx);
      var limOmega = mu * G * 0.94 / Math.max(4, vxAbs);
      var omegaRef = clamp(kinOmega, -limOmega, limOmega);
      var vSafe = Math.max(1.5, vxAbs);
      var beta = Math.atan2(this.vy, vSafe);
      var betaRef = -Math.atan2(this.b * omegaRef, vSafe);
      var eYaw = this.omega - omegaRef; if (Math.abs(eYaw) < 0.035) eYaw = 0;
      var eBeta = beta - betaRef; if (Math.abs(eBeta) < 0.018) eBeta = 0;
      escMax = 0.85 * mu * this.mass * G * (this.trackWidth * 0.5);
      /* 비선형 게인 스케줄: 슬립 오차가 커질수록 강하게 개입(상시 미세 개입은 억제) */
      var gBeta = 30 * (1 + 1.5 * clamp((Math.abs(eBeta) - 0.05) / 0.15, 0, 1));
      var rawEsc = -(this.Izz * 9.0 * eYaw) + (this.Izz * gBeta * eBeta);
      /* 오버스티어 제어(-)는 강하게, 언더스티어 보조(+)는 약하게 */
      mEsc = clamp(rawEsc, -escMax, escMax * 0.30) * escAuth;
      escAct = Math.abs(mEsc) / (escMax || 1);
      this.escActive = Math.abs(mEsc) > escMax * 0.05;
      this.escCut = escAuth * clamp((Math.abs(eBeta) - 0.05) / 0.12, 0, 1);
    } else this.escCut = 0;
    this.escTorque = mEsc;

    /* 합력(로컬) — ESC 작동 시 미세 제동 저항(개별 브레이크 소모) */
    var escDrag = escAct > 0.02 ? sgn(this.vx) * escAct * this.mass * G * 0.12 * clamp(vxAbs / 10, 0, 1) : 0;
    var Fx = Fxf + Fxr + FdragX + FdragY * 0 + gradeF - escDrag;
    var Fy = Fyf + Fyr + FdragY;

    /* ── 9. 서스펜션 피치·롤·범프 (스프링-댐퍼) ──────────────────────── */
    var ax = Fx / this.mass;                     /* 종가속(로컬) */
    var ay = (Fyf + Fyr) / this.mass;            /* 횡가속(로컬) */
    this.prevAx = ax * 0.85 + this.prevAx * 0.15;
    this.prevAy = ay;

    /* 목표 자세: 가속 → nose up(pitch+), 제동 → nose down(pitch-); 횡가속 +X → +X쪽 들림(roll+) */
    var wn = 9.0, zeta = 0.62;                   /* 고유진동수 rad/s, 감쇠비 */
    var targetPitch = clamp(ax * 0.012, -0.07, 0.06);
    var targetRoll = clamp(ay * 0.013, -0.09, 0.09);
    /* 범프: 노면 거칠기(오프로드/연석)에 따른 상하 여기 */
    var rough = (offRoad ? 0.05 : 0) + (onCurb ? 0.05 : 0) + (sp.roadRough || 0.004);
    this.bumpPhase += dt * (6 + spd * 0.35);
    var bumpTarget = (Math.sin(this.bumpPhase) + Math.sin(this.bumpPhase * 2.3 + 1.1) * 0.5) * rough * clamp(spd / 8, 0, 1);
    var kP = wn * wn, cP = 2 * zeta * wn;
    this.sus.pitchV += (kP * (targetPitch - this.sus.pitch) - cP * this.sus.pitchV) * dt;
    this.sus.pitch += this.sus.pitchV * dt;
    this.sus.rollV += (kP * (targetRoll - this.sus.roll) - cP * this.sus.rollV) * dt;
    this.sus.roll += this.sus.rollV * dt;
    this.sus.heaveV += (kP * (bumpTarget - this.sus.heave) - cP * this.sus.heaveV) * dt;
    this.sus.heave += this.sus.heaveV * dt;
    /* 휠별 압축량: FL +1, FR -1 … 로컬 +X가 좌측(FL) */
    var halfT = this.trackWidth * 0.5;
    var pAx = this.sus.pitch * this.a, pBx = -this.sus.pitch * this.b;
    var rAx = this.sus.roll * halfT;
    this.sus.wheel[0] = this.sus.heave + pAx + rAx;      /* FL */
    this.sus.wheel[1] = this.sus.heave + pAx - rAx;      /* FR */
    this.sus.wheel[2] = this.sus.heave + pBx + rAx;      /* RL */
    this.sus.wheel[3] = this.sus.heave + pBx - rAx;      /* RR */

    /* ── 3·6·7. 병진·회전 운동방정식 ─────────────────────────────────── */
    var vxNew = this.vx + (ax + this.omega * this.vy) * dt;
    var vyNew = this.vy + (ay - this.omega * this.vx) * dt;
    var torqueY = this.a * Fyf - this.b * Fyr + mEsc;   /* 전륜 횡력 → +X 방향 요 + ESC 보정 */
    /* 요 감쇠(타이어 정렬 토크 근사) */
    torqueY -= this.omega * (sp.yawDamping || 520);
    var omegaNew = this.omega + (torqueY / this.Izz) * dt;

    /* 정지 마찰: 거의 멈췄고 입력 없으면 0으로 */
    if (Math.abs(vxNew) < 0.25 && this.throttle < 0.02 && Math.abs(vyNew) < 0.3) {
      if (this.brake > 0.05 || this.handbrake > 0.05 || Math.abs(this.vx) < 0.1) {
        var damp = clamp(1 - dt * 14, 0, 1);
        vxNew *= damp; vyNew *= damp; omegaNew *= damp;
        if (Math.abs(vxNew) < 0.06) vxNew = 0;
        if (Math.abs(vyNew) < 0.06) vyNew = 0;
        if (Math.abs(omegaNew) < 0.02) omegaNew = 0;
      }
    }
    /* 제동으로 속도 부호가 뒤집히는(정지 직전 떨림) 경우 0으로 고정 */
    if (this.throttle < 0.05 && this.vx !== 0 && vxNew * this.vx < 0) vxNew = 0;
    /* 후진 중 브레이크: vx가 0을 넘어서 전진하지 않게 */
    if (this.gear < 0 && vxNew > 0.05 && this.brake > 0.1) vxNew = 0;
    if (this.gear > 0 && vxNew < -3 && this.throttle < 0.05) vxNew = 0;

    this.vx = vxNew; this.vy = vyNew; this.omega = omegaNew;

    /* ── 4. 조향각(속도 감응 + 조향 속도 제한) ───────────────────────── */
    /* 고속일수록 최대 조향각을 비선형으로 크게 줄이고(휙 돌아감 방지), 조향 속도도 완만하게 */
    var steerMax = sp.steeringMax || 0.55;
    var speedFactor = sp.steerSpeedFactor == null ? 0.55 : sp.steerSpeedFactor;
    var atten = 1 / (1 + (speedFactor / 0.55) * 1.15 * Math.pow(Math.abs(spd) / 26, 1.75));
    var maxDelta = steerMax * atten;
    var targetDelta = this.steerInput * maxDelta;
    var rate = (sp.steerRate || 3.0) * (0.32 + 0.68 / (1 + Math.pow(spd / 28, 2)));
    var diff = targetDelta - this.steer;
    var maxStep = rate * dt * (Math.abs(targetDelta) < Math.abs(this.steer) ? 1.9 : 1.0);
    this.steer += clamp(diff, -maxStep, maxStep);
    this.steer = clamp(this.steer, -steerMax, steerMax);

    /* ── 위치·자세 적분 ──────────────────────────────────────────────── */
    var pxOld = this.x, pzOld = this.z, yawOld = this.yaw;
    var sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    var vxw = this.vx * sy + this.vy * cy;
    var vzw = this.vx * cy - this.vy * sy;
    this.x += vxw * dt;
    this.z += vzw * dt;
    this.yaw = wrapAngle(this.yaw + this.omega * dt);
    if (this.frozen) {
      /* 출발 카운트다운 등: 제자리 고정(엔진 회전·서스펜션 자세는 유지) */
      this.x = pxOld; this.z = pzOld; this.yaw = yawOld;
      this.vx = 0; this.vy = 0; this.omega = 0;
    }
    this.distance += Math.abs(this.vx) * dt;
    this.wheelAngle += (this.vx / this.wheelR) * dt;
    this.airborne = this.sus.heave < -0.12 && Math.abs(this.sus.heaveV) > 0.6;

    /* 스키드 강도(시각·사운드) */
    var slide = Math.max(Math.abs(alphaF), Math.abs(alphaR));
    this.skid = clamp((slide - 0.16) * 3.0, 0, 1) * clamp(spd / 6, 0, 1) + this.handbrake * clamp(spd / 10, 0, 1) * 0.5;
    this.skid = clamp(this.skid, 0, 1);
    if (this.wallHit > 0) this.wallHit -= dt;
    if (this.carHit > 0) this.carHit -= dt;
  };

  /* ── 10. 벽(가드레일) 충돌: 경계 밖으로 나가면 위치 보정 + 법선 반사 + 요 임펄스 ── */
  Vehicle.prototype.handleWallCollision = function (q, limit, dt) {
    var p = this.track.samples[q.i];
    var d = q.d;
    var side = d >= 0 ? 1 : -1;
    var pen = Math.abs(d) - limit;
    if (pen <= 0) return;
    /* 벽 바깥쪽 법선(월드): side * n */
    var nx = p.nx * side, nz = p.nz * side;
    /* 위치 밀어내기(경계 안으로) */
    this.x -= nx * pen;
    this.z -= nz * pen;
    /* 월드 속도 → 로컬 변환용 */
    var sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    var vxw = this.vx * sy + this.vy * cy;
    var vzw = this.vx * cy - this.vy * sy;
    var vn = vxw * nx + vzw * nz;               /* 벽 밖으로 나가는 속도 성분(+) */
    if (vn > 0) {
      var ease = this.playerWallEase === true;  /* 플레이어 전용: 덜 튕기고 덜 감속(opt-in) */
      var e = ease ? 0.18 : 0.25;               /* 반발 계수 */
      var impact = vn;
      var J = this.mass * (1 + e) * vn;         /* 수직 임펄스 크기 */
      vxw -= (1 + e) * vn * nx;
      vzw -= (1 + e) * vn * nz;
      /* 접선(스크레이프) 감속 */
      var vnAfter = vxw * nx + vzw * nz;
      var txv = vxw - vnAfter * nx, tzv = vzw - vnAfter * nz;
      var scrapeLoss = 0.08 + Math.min(0.30, impact * 0.02);
      if (ease) scrapeLoss *= 0.75;
      var scrape = clamp(1 - scrapeLoss, 0.60, 1);
      vxw = vnAfter * nx + txv * scrape; vzw = vnAfter * nz + tzv * scrape;
      /* 바깥 끝(앞 or 뒤)에 걸리는 임펄스 → 요 토크 τy = rz·Fx - rx·Fz */
      var efx = Math.sin(this.yaw), efz = Math.cos(this.yaw);
      var proj = efx * nx + efz * nz;
      var dFront = d + this.a * proj, dRear = d - this.b * proj;
      var lever = Math.abs(dFront) >= Math.abs(dRear) ? this.a : -this.b;
      var rx = efx * lever, rz = efz * lever;
      var Fx = -J * nx, Fz = -J * nz;
      var dOmega = (rz * Fx - rx * Fz) / this.Izz * (ease ? 0.48 : 0.6);
      this.omega = clamp(this.omega + dOmega, -4, 4);
      this.vx = vxw * sy + vzw * cy;
      this.vy = vxw * cy - vzw * sy;
      if (impact > 0.6) this.wallHit = 0.35;
      this.lastWallNormal.x = nx; this.lastWallNormal.z = nz;
    }
    /* 경계에 정착한 뒤 진행도 갱신 */
    var q2 = sampleTrack(this.track, this.x, this.z, this.trackIdx);
    this.d = q2.d; this.s = q2.s;
  };

  /* ── 10. 차량-차량 충돌 (2원 충돌체 근사 + 운동량 교환) ─────────────── */
  function collideVehicles(A, B) {
    var rA = Math.max(0.75, A.width * 0.42), rB = Math.max(0.75, B.width * 0.42);
    var offA = A.L * 0.27, offB = B.L * 0.27;
    var hit = false, bestPen = 0, bestNx = 0, bestNz = 0, bestCx = 0, bestCz = 0;
    for (var ia = -1; ia <= 1; ia += 2) {
      for (var ib = -1; ib <= 1; ib += 2) {
        var ax = A.x + Math.sin(A.yaw) * offA * ia, az = A.z + Math.cos(A.yaw) * offA * ia;
        var bx = B.x + Math.sin(B.yaw) * offB * ib, bz = B.z + Math.cos(B.yaw) * offB * ib;
        var dx = bx - ax, dz = bz - az;
        var dist = Math.sqrt(dx * dx + dz * dz) || 1e-4;
        var pen = rA + rB - dist;
        if (pen > 0 && pen > bestPen) {
          bestPen = pen; bestNx = dx / dist; bestNz = dz / dist;
          bestCx = ax + bestNx * (rA - pen * 0.5); bestCz = az + bestNz * (rA - pen * 0.5);
          hit = true;
        }
      }
    }
    if (!hit) return 0;
    /* 위치 분리 (질량 반비례) */
    var mA = A.mass, mB = B.mass, invA = 1 / mA, invB = 1 / mB, invSum = invA + invB;
    var sep = bestPen * 0.85;
    A.x -= bestNx * sep * (invA / invSum); A.z -= bestNz * sep * (invA / invSum);
    B.x += bestNx * sep * (invB / invSum); B.z += bestNz * sep * (invB / invSum);

    /* 접촉점 속도(선속도 + 회전) */
    function ptVel(v, px, pz) {
      var rx = px - v.x, rz = pz - v.z;
      /* yaw 회전: v_rot = omega × r (y축) → (omega*rz, -omega*rx) */
      return { x: v.vx * Math.sin(v.yaw) + v.vy * Math.cos(v.yaw) + v.omega * rz,
               z: v.vx * Math.cos(v.yaw) - v.vy * Math.sin(v.yaw) - v.omega * rx };
    }
    var vA = ptVel(A, bestCx, bestCz), vB = ptVel(B, bestCx, bestCz);
    var rvx = vB.x - vA.x, rvz = vB.z - vA.z;
    var vn = rvx * bestNx + rvz * bestNz;
    if (vn < 0) {
      var e = 0.25;
      /* 회전 관성 포함 유효질량: 1/mA + 1/mB + (rA×n)²/IA + (rB×n)²/IB */
      var rAx = bestCx - A.x, rAz = bestCz - A.z, rBx = bestCx - B.x, rBz = bestCz - B.z;
      var crossA = rAx * bestNz - rAz * bestNx;   /* r × n (y성분) */
      var crossB = rBx * bestNz - rBz * bestNx;
      var denom = invSum + crossA * crossA / A.Izz + crossB * crossB / B.Izz;
      var j = -(1 + e) * vn / denom;
      var jx = j * bestNx, jz = j * bestNz;
      /* A에는 -j, B에는 +j (운동량 보존) — 로컬 속도로 변환해 적용 */
      var syA = Math.sin(A.yaw), cyA = Math.cos(A.yaw);
      A.vx += (-jx * syA - jz * cyA) * invA;
      A.vy += (-jx * cyA + jz * syA) * invA;
      var torqueA = rAz * (-jx) - rAx * (-jz);
      A.omega += torqueA / A.Izz * 0.45;
      var syB = Math.sin(B.yaw), cyB = Math.cos(B.yaw);
      B.vx += (jx * syB + jz * cyB) * invB;
      B.vy += (jx * cyB - jz * syB) * invB;
      var torqueB = rBz * jx - rBx * jz;
      B.omega += torqueB / B.Izz * 0.45;
      A.omega = clamp(A.omega, -4, 4); B.omega = clamp(B.omega, -4, 4);
      var strength = Math.abs(vn);
      if (strength > 0.5) { A.carHit = 0.35; B.carHit = 0.35; }
      return strength;
    }
    return 0.3;
  }

  /* ══════════════════════════════════════════════════════════════════════
     World — 고정 스텝 accumulator + 충돌 관리
     ══════════════════════════════════════════════════════════════════════ */
  function World(track) {
    this.track = track || null;
    this.vehicles = [];
    this.acc = 0;
    this.fixedDt = FIXED_DT;
    this.steps = 0;
    this.frameCount = 0;
    this.alpha = 0;
    this.time = 0;
    this.maxSteps = MAX_SUBSTEPS;
    this.collisions = 0;
    this.lastCollisionStrength = 0;
  }
  World.prototype.add = function (v) { this.vehicles.push(v); return v; };
  World.prototype.clear = function () { this.vehicles.length = 0; this.acc = 0; this.time = 0; this.steps = 0; };
  World.prototype.remove = function (v) {
    var i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1);
  };
  /* 프레임 dt(가변) → 고정 스텝 n회 + 보간 알파. 반환: 수행한 스텝 수 */
  World.prototype.update = function (frameDt) {
    if (!(frameDt > 0)) frameDt = 0;
    if (frameDt > 0.25) frameDt = 0.25;          /* 탭 전환 등 큰 공백 제한 */
    this.acc += frameDt;
    var n = 0;
    while (this.acc >= this.fixedDt && n < this.maxSteps) {
      this.stepFixed(this.fixedDt);
      this.acc -= this.fixedDt;
      n++;
    }
    if (n >= this.maxSteps) this.acc = 0;         /* 따라잡지 못하면 버림(스파이럴 방지) */
    this.steps += n;
    this.frameCount++;
    this.alpha = this.acc / this.fixedDt;
    return n;
  };
  World.prototype.stepFixed = function (dt) {
    var V = this.vehicles, i, j;
    for (i = 0; i < V.length; i++) V[i].step(dt);
    /* 차량-차량 충돌 */
    for (i = 0; i < V.length; i++) {
      for (j = i + 1; j < V.length; j++) {
        /* 대략 거리 컷(성능) */
        var dx = V[i].x - V[j].x, dz = V[i].z - V[j].z;
        if (dx * dx + dz * dz > 49) continue;
        var st = collideVehicles(V[i], V[j]);
        if (st > 0.6) { this.collisions++; this.lastCollisionStrength = st; }
      }
    }
    this.time += dt;
  };
  /* 한 스텝 수동 실행(테스트·결정론적 시뮬레이션) */
  World.prototype.stepOnce = function () { this.stepFixed(this.fixedDt); this.steps++; this.time += this.fixedDt; };

  return {
    FIXED_DT: FIXED_DT, RHO: RHO, G: G,
    Vehicle: Vehicle, World: World,
    sampleTrack: sampleTrack, torqueAt: torqueAt, pacejka: pacejka,
    collideVehicles: collideVehicles,
    util: { clamp: clamp, lerp: lerp, wrapAngle: wrapAngle, sgn: sgn }
  };
});
