/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — PHASE 5. AI 경쟁 차량
   ──────────────────────────────────────────────────────────────────────────
   · 레이싱 라인(트랙 코너 곡률 기반 오프셋) 추종
   · 코너 한계속도 프로파일(vmax) 기반 속도 제어·전방 제동
   · 추월 판단(전방 차량 감지 → 여유 있는 쪽으로 라인 이동)
   · 충돌 회피(옆차 접근 시 회피 조향) · 방어 주행(뒤차 근접 시 라인 유지)
   · 난이도 3단: easy 0.80 / medium 0.90 / hard 0.98 (한계속도·스로틀 반응·실수 보정)
   · 트랙 이탈 방지: 목표 오프셋을 도로 안쪽으로 클램프, 스턱 시 리셋 콜백
   ══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) { root.JGRAI = factory(); })(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  var DIFFICULTY = {
    easy:   { skill: 0.80, brakeSkill: 0.82, look: 0.85, aggr: 0.35, label: '쉬움' },
    medium: { skill: 0.90, brakeSkill: 0.90, look: 1.0,  aggr: 0.6,  label: '보통' },
    hard:   { skill: 0.985, brakeSkill: 0.98, look: 1.1, aggr: 0.85, label: '어려움' }
  };

  function Driver(vehicle, track, opts) {
    opts = opts || {};
    this.v = vehicle;
    this.track = track;                 /* JGRTracks.build() 결과 */
    this.diff = DIFFICULTY[opts.difficulty || 'medium'];
    this.skill = (opts.skill || 1) * this.diff.skill;
    this.rubber = opts.rubberBand != null ? opts.rubberBand : 1;   /* 1 = 없음 */
    this.laneBias = opts.laneBias || ((Math.random() - 0.5) * 1.6);
    this.overtakeSide = 0; this.overtakeTimer = 0;
    this.stuckTimer = 0;
    this.resetToTrack = opts.resetToTrack || null;
    this.reverseTimer = 0;
  }

  Driver.prototype.update = function (dt, allVehicles, raceTime) {
    var v = this.v, tr = this.track, N = tr.count, ds = tr.ds, S = tr.samples, R = tr.racing;
    var idx = v.trackIdx >= 0 ? v.trackIdx : 0;
    var spd = Math.max(0, v.vx);
    var halfW = tr.def.halfW;

    /* ── 목표 속도: 현재~전방 구간의 최소 한계속도 ── */
    var lookDist = clamp(spd * 0.75 + 7, 8, 70) * this.diff.look;
    var lookIdx = (idx + Math.round(lookDist / ds)) % N;
    var targetV = R.vmax[idx];
    for (var k = 1; k <= 3; k++) {
      var ii = (idx + Math.round(lookDist * k / 3 / ds)) % N;
      if (R.vmax[ii] < targetV) targetV = R.vmax[ii];
    }
    var skill = this.skill * this.rubber;
    /* 차량 그립/다운포스에 따른 보정: 고성능 차일수록 한계속도 조금 더 */
    targetV = Math.min(targetV * skill, 95);

    /* ── 전방 차량 감지 → 추월/회피 ── */
    var avoid = 0, yieldSide = 0, aheadBlock = 0;
    if (allVehicles && allVehicles.length > 1) {
      for (var j = 0; j < allVehicles.length; j++) {
        var o = allVehicles[j]; if (o === v) continue;
        /* 상대의 진행도 차이(트랙 방향 거리) */
        var dsS = o.s - v.s;
        if (dsS > tr.length / 2) dsS -= tr.length; else if (dsS < -tr.length / 2) dsS += tr.length;
        if (dsS > 1.5 && dsS < 26) {
          /* 앞차: 차로 차이 */
          var dd = o.d - v.d;
          if (Math.abs(dd) < 3.0) {
            aheadBlock = Math.max(aheadBlock, 1 - dsS / 26);
            /* 여유 공간 많은 쪽으로 */
            if (this.overtakeTimer <= 0) {
              var roomL = halfW - 1.2 - (o.d + 2.6), roomR = (o.d - 2.6) - (-halfW + 1.2);
              this.overtakeSide = roomL > roomR ? 1 : -1;
              this.overtakeTimer = 1.2;
            }
            avoid = this.overtakeSide * 2.9 * (1 - dsS / 26) * (0.45 + 0.55 * this.diff.aggr);
          }
        } else if (dsS <= 1.5 && dsS > -8) {
          /* 옆/뒤 근접: 충돌 회피 + 방어(뒤차가 가까우면 라인 유지) */
          var dd2 = o.d - v.d;
          if (Math.abs(dd2) < 2.4) {
            yieldSide = dd2 >= 0 ? -1 : 1;
            avoid += yieldSide * 1.4 * (0.5 + 0.5 * this.diff.aggr);
          }
        }
      }
    }
    if (this.overtakeTimer > 0) this.overtakeTimer -= dt;
    if (aheadBlock > 0.35 && v.vx < targetV + 6) targetV *= (1 - 0.08 * aheadBlock);
    /* 출발 직후 1.5초는 추월 회피를 완화(그리드에서의 접촉 방지) */
    var startRamp = clamp((raceTime - 1.0) / 1.5, 0.15, 1);
    avoid *= startRamp;

    /* ── 목표 지점: 레이싱 라인 + 추월 오프셋 ── */
    /* 저속(출발·코너 탈출)에서는 먼 라인 대신 가까운 라인을 따라가 횡이동을 줄인다 */
    var lineIdx = spd < 16 ? (idx + Math.round(Math.max(5, spd * 0.45) / ds)) % N : lookIdx;
    var lineOff = R.line[lineIdx] * 0.92 + this.laneBias * 0.35 + avoid;
    lineOff = clamp(lineOff, -(halfW - 1.35), halfW - 1.35);
    var sT = S[lookIdx];
    var tx = sT.x + sT.nx * lineOff, tz = sT.z + sT.nz * lineOff;

    /* ── 조향: 목표 지점 방향 + 요레이트 댐핑 ── */
    var desiredYaw = Math.atan2(tx - v.x, tz - v.z);
    var yawErr = wrap(desiredYaw - v.yaw);
    var steer = clamp(yawErr * 2.3 - v.omega * 0.32, -1, 1);
    /* 저속(정지 직후)에서는 조향 포화 방지 */
    if (spd < 2) steer *= 0.5;

    /* ── 스로틀/브레이크 ── */
    var err = targetV - v.vx;
    var throttle = 0, brake = 0;
    if (err > 0) throttle = clamp(err / 3.5, 0, 1);
    else brake = clamp(-err / 4.5, 0, 1) * this.diff.brakeSkill;
    if (v.vx > targetV + 9) brake = 1;
    /* 코너 중 과속이면 브레이크 우선 */
    if (brake > 0.05) throttle *= 0.15;

    /* ── 스턱 복구: 거의 멈춰 있으면 후진/리셋 ── */
    if (raceTime > 0 && spd < 0.8 && throttle > 0.2) this.stuckTimer += dt; else this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
    if (this.stuckTimer > 2.2) {
      this.stuckTimer = 0;
      if (this.resetToTrack) this.resetToTrack(v);
    }

    v.setInput({ throttle: throttle, brake: brake, steer: steer, handbrake: 0 });
  };

  return { Driver: Driver, DIFFICULTY: DIFFICULTY };
});
