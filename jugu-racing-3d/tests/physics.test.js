/* JuGu Racing 3D — PHASE 2 물리엔진 단위 테스트 (Node, 의존성 0)
   + 2026-12-31 그립·ESC/TCS·속도감응 조향 회귀 테스트(28~36)
   실행: node jugu-racing-3d/tests/physics.test.js
   검증: 가속·변속·제동·코너링·드리프트·충돌·벽 반사·노면 마찰·공기저항·서스펜션·고정 타임스텝 */
'use strict';
var path = require('path');
var P = require(path.join(__dirname, '..', 'js', 'physics.js'));
var DT = P.FIXED_DT;

var results = [];
function check(name, cond, detail) {
  results.push({ name: name, ok: !!cond, detail: detail });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  — ' + detail : ''));
}
function rnd(v, d) { return Math.round(v * Math.pow(10, d || 2)) / Math.pow(10, d || 2); }

/* 원형/근직선 테스트 트랙 (물리 충돌 데이터와 동일한 스플라인 샘플 형식) */
function makeTrack(opt) {
  var R = opt.R, N = opt.N || 720, len = 2 * Math.PI * R;
  var samples = [];
  for (var i = 0; i < N; i++) {
    var a = i / N * Math.PI * 2;
    var x = Math.sin(a) * R, z = Math.cos(a) * R;
    /* 진행 방향(반시계: a 증가) */
    var tx = Math.cos(a), tz = -Math.sin(a);
    /* n = (tz, -tx) : 진행방향 기준 +X 로컬(좌측) = 안쪽 */
    var nx = tz, nz = -tx;
    samples.push({
      x: x, z: z, tx: tx, tz: tz, nx: nx, nz: nz,
      s: len * i / N, halfW: opt.halfW || 8, shoulder: opt.shoulder || 1.5,
      mu: opt.mu || 1.0, muSh: opt.muSh || 0.45, curb: false, slope: 0
    });
  }
  return { samples: samples, length: len, closed: true, name: opt.name || 'test' };
}

var SPORTS = {
  id: 'test-sports', mass: 1250, cgFront: 1.25, cgRear: 1.25, width: 1.86, cgHeight: 0.42,
  trackWidth: 1.6, wheelRadius: 0.34, driveType: 'RWD', gears: [3.2, 2.1, 1.5, 1.15, 0.92, 0.78],
  reverseRatio: 3.1, finalDrive: 3.6, torqueCurve: [[1000, 260], [3000, 420], [5000, 450], [6500, 390], [7600, 310]],
  idleRpm: 900, redlineRpm: 7600, shiftUpRpm: 6800, shiftDownRpm: 2100, shiftTime: 0.22,
  maxBrakeForce: 15000, brakeBias: 0.62, handbrakeForce: 11000, cd: 0.32, area: 2.1, cla: 0.6,
  tire: { B: 10.5, C: 1.48, grip: 1.05 }, steeringMax: 0.55, steerRate: 3.0, steerSpeedFactor: 0.55,
  drivetrainEff: 0.9, rollingResistance: 0.014, seed: 1
};
function spec(over) {
  var s = JSON.parse(JSON.stringify(SPORTS));
  if (over) for (var k in over) {
    if (typeof over[k] === 'object' && over[k] && !Array.isArray(over[k])) s[k] = Object.assign({}, s[k], over[k]);
    else s[k] = over[k];
  }
  return s;
}
function run(v, secs, input) {
  var steps = Math.round(secs / DT);
  for (var i = 0; i < steps; i++) { if (input) v.setInput(input); v.step(DT); }
}
function placeOnTrack(v, track, sMeters) {
  var S = track.samples, N = S.length;
  var i = Math.floor((sMeters / track.length) * N) % N;
  var p = S[i];
  var yaw = Math.atan2(p.tx, p.tz);
  v.reset(p.x, p.z, yaw);
  v.trackIdx = i; v.s = p.s; v.d = 0;
}

/* ──────────────────────────────────────────────────────────────────────── */
(function testAccelerationGearbox() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
  var v = new P.Vehicle(spec(), track);
  placeOnTrack(v, track, 0);
  var t = 0, t100 = -1, maxV = 0, maxRpm = 0, maxGear = 1, shifts = 0, prevGear = 1;
  for (var i = 0; i < Math.round(45 / DT); i++) {
    v.setInput({ throttle: 1, steer: 0 });
    v.step(DT);
    t += DT;
    var kmh = v.speedKmh;
    if (t100 < 0 && kmh >= 100) t100 = t;
    if (kmh > maxV) maxV = kmh;
    if (v.rpm > maxRpm) maxRpm = v.rpm;
    if (v.gear > maxGear) maxGear = v.gear;
    if (v.gear !== prevGear) { shifts++; prevGear = v.gear; }
  }
  check('1. 가속 0→100 km/h (스포츠 RWD)', t100 > 3.0 && t100 < 7.5, 't100=' + rnd(t100) + ' s');
  check('2. 최고속도 (공기저항 Cd·A·v² 평형)', maxV > 200 && maxV < 360, 'vmax=' + rnd(maxV, 1) + ' km/h');
  check('3. 자동변속 6단 도달·변속 횟수', maxGear === 6 && shifts >= 5, 'maxGear=' + maxGear + ', shifts=' + shifts);
  check('4. RPM 레드라인 가드', maxRpm <= SPORTS.redlineRpm + 160, 'maxRpm=' + Math.round(maxRpm));
})();

(function testBraking() {
  function brakeDist(mu) {
    var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500, mu: mu });
    var v = new P.Vehicle(spec(), track);
    placeOnTrack(v, track, 0);
    /* 100 km/h 까지 가속 */
    for (var i = 0; i < Math.round(30 / DT); i++) { v.setInput({ throttle: 0.9 }); v.step(DT); if (v.speedKmh >= 100) break; }
    var d0 = v.distance, t0 = 0, stopped = false;
    for (var j = 0; j < Math.round(12 / DT); j++) {
      v.setInput({ throttle: 0, brake: 1 });
      v.step(DT); t0 += DT;
      if (v.speedKmh < 1) { stopped = true; break; }
    }
    return { dist: v.distance - d0, time: t0, stopped: stopped, vEnd: v.speedKmh };
  }
  var dry = brakeDist(1.0), wet = brakeDist(0.55);
  check('5. 100→0 km/h 제동거리(마른 아스팔트)', dry.stopped && dry.dist > 28 && dry.dist < 52, 'dist=' + rnd(dry.dist, 1) + ' m, t=' + rnd(dry.time, 2) + ' s');
  check('6. 노면 마찰계수 0.55(젖은/자갈) 제동거리 증가', wet.stopped && wet.dist > dry.dist * 1.35, 'dry=' + rnd(dry.dist, 1) + ' m vs wet=' + rnd(wet.dist, 1) + ' m (x' + rnd(wet.dist / dry.dist, 2) + ')');
})();

(function testCornering() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
  var v = new P.Vehicle(spec(), track);
  placeOnTrack(v, track, 0);
  /* 55 km/h 까지 가속 후 적당한 조향(0.35)으로 그립 코너링 */
  for (var i = 0; i < Math.round(20 / DT); i++) { v.setInput({ throttle: 0.6 }); v.step(DT); if (v.speedKmh >= 55) break; }
  var maxAy = 0, maxOmega = 0, slipMax = 0;
  for (var j = 0; j < Math.round(4 / DT); j++) {
    v.setInput({ throttle: 0.3, steer: 0.35 });
    v.step(DT);
    var ayG = Math.abs(v.vx * v.omega) / 9.81;
    if (ayG > maxAy) maxAy = ayG;
    if (Math.abs(v.omega) > maxOmega) maxOmega = Math.abs(v.omega);
    if (v.slipAngle > slipMax) slipMax = v.slipAngle;
  }
  check('7. 코너링 횡가속(그립 한계)', maxAy > 0.6 && maxAy < 1.4, 'maxAy=' + rnd(maxAy) + ' g, yawRate=' + rnd(maxOmega) + ' rad/s, latGrip=' + rnd(v.latGripG) + 'g');
  check('8. 그립 주행 슬립각 유지(<15°)', slipMax < 0.26, 'slip=' + rnd(slipMax * 57.3, 1) + '°');
  /* 풀 조향(한계 초과)에서도 타이어 한계로 횡가속이 무한정 커지지 않는다 */
  var peakG = 0;
  for (var k = 0; k < Math.round(2.0 / DT); k++) { v.setInput({ throttle: 0.5, steer: 1 }); v.step(DT); var g2 = Math.abs(v.vx * v.omega) / 9.81; if (g2 > peakG) peakG = g2; }
  check('7b. 한계 초과 조향에서도 횡가속 상한(타이어 마찰원)', peakG < 2.6, 'peak transient=' + rnd(peakG) + ' g, slip=' + rnd(v.slipAngle * 57.3, 1) + '°');
})();

(function testUndersteerOversteer() {
  function corner(drive, extra) {
    var sp = spec(Object.assign({ driveType: drive }, extra || {}));
    var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
    var v = new P.Vehicle(sp, track);
    placeOnTrack(v, track, 0);
    for (var i = 0; i < Math.round(20 / DT); i++) { v.setInput({ throttle: 0.7 }); v.step(DT); if (v.speedKmh >= 55) break; }
    var sf = 0, sr = 0, n = 0;
    for (var j = 0; j < Math.round(2.5 / DT); j++) {
      v.setInput({ throttle: 1, steer: 0.7 });
      v.step(DT);
      if (j > Math.round(0.8 / DT)) { sf += Math.abs(v.slipF); sr += Math.abs(v.slipR); n++; }
    }
    return { slipF: sf / n, slipR: sr / n, total: v.slipAngle };
  }
  var fwd = corner('FWD'), rwd = corner('RWD', { muR: 0.96 }), awd = corner('AWD');
  check('9. FWD 파워 언더스티어(앞 슬립각 ≥ 뒤)', fwd.slipF > fwd.slipR * 0.95, 'FWD slipF=' + rnd(fwd.slipF * 57.3, 1) + '°, slipR=' + rnd(fwd.slipR * 57.3, 1) + '°');
  check('10. RWD 파워 오버스티어(뒤 슬립각 > 앞, FWD보다 큰 차체 슬립)', rwd.slipR > fwd.slipR && rwd.total > awd.total * 0.9, 'RWD slipR=' + rnd(rwd.slipR * 57.3, 1) + '°, bodySlip RWD=' + rnd(rwd.total * 57.3, 1) + '° / AWD=' + rnd(awd.total * 57.3, 1) + '°');
})();

(function testDrift() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
  var v = new P.Vehicle(spec({ driveType: 'RWD' }), track);
  placeOnTrack(v, track, 0);
  for (var i = 0; i < Math.round(20 / DT); i++) { v.setInput({ throttle: 0.7 }); v.step(DT); if (v.speedKmh >= 80) break; }
  var maxSlip = 0;
  for (var j = 0; j < Math.round(1.6 / DT); j++) {
    v.setInput({ throttle: 0.8, steer: 1, handbrake: j < Math.round(0.45 / DT) ? 1 : 0 });
    v.step(DT);
    if (v.slipAngle > maxSlip) maxSlip = v.slipAngle;
  }
  check('11. 핸드브레이크 드리프트 슬립각(>15°)', maxSlip > 0.26, 'maxSlip=' + rnd(maxSlip * 57.3, 1) + '°, skid=' + rnd(v.skid));
})();

(function testWallCollision() {
  var track = makeTrack({ R: 200, N: 400, halfW: 8, shoulder: 1.5 });
  var v = new P.Vehicle(spec(), track);
  var p = track.samples[0];
  /* 경계 근처에서 벽 바깥쪽(+n 반대: n은 안쪽이므로 -n = 바깥)을 향해 45° 각도로 주행 */
  var yaw = Math.atan2(p.tx, p.tz);
  v.reset(p.x - p.nx * 7.0, p.z - p.nz * 7.0, yaw);
  v.vx = 20; v.vy = -6; /* 바깥쪽으로 측방 속도 */
  v.trackIdx = 0;
  var limit = 8 + 1.5 - v.width * 0.5;
  var maxAbsD = 0, bounced = false, minVn = 0;
  for (var i = 0; i < Math.round(1.2 / DT); i++) {
    v.setInput({ throttle: 0.3 });
    v.step(DT);
    if (Math.abs(v.d) > maxAbsD) maxAbsD = Math.abs(v.d);
    /* 벽 반사: 외향 속도가 안쪽(<0)으로 바뀌었는지 */
    var sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
    var vxw = v.vx * sy + v.vy * cy, vzw = v.vx * cy - v.vy * sy;
    var outN = -(v.d >= 0 ? 1 : -1) * (v.lastWallNormal.x * vxw + v.lastWallNormal.z * vzw) * -1;
    if (v.wallHit > 0) bounced = true;
  }
  check('12. 벽 충돌: 경계 밖 이탈 0 (|d| ≤ 한계+여유)', maxAbsD <= limit + 0.35, 'max|d|=' + rnd(maxAbsD) + ' m ≤ limit ' + rnd(limit) + ' m');
  check('13. 벽 반사 이벤트 발생·속도 감소', bounced && v.speedKmh < 72, 'bounced=' + bounced + ', v=' + rnd(v.speedKmh, 1) + ' km/h');
})();

(function testCarCollision() {
  /* 차량-차량 충돌은 트랙 없이(자유 공간) 검증 — 벽 텔레포트 간섭 배제 */
  var A = new P.Vehicle(spec({ mass: 1300 }), null);
  var B = new P.Vehicle(spec({ mass: 1100 }), null);
  A.reset(0, -20, 0); A.vx = 20; A.vy = 0;
  B.reset(0, 20, Math.PI); B.vx = 20; B.vy = 0;
  var w = new P.World(null);
  w.add(A); w.add(B);
  function worldVZ(v) { return v.vx * Math.cos(v.yaw) - v.vy * Math.sin(v.yaw); }
  var p0 = 1300 * worldVZ(A) + 1100 * worldVZ(B);
  var hit = 0, minDist = 1e9, pAfterHit = null;
  for (var i = 0; i < Math.round(2.5 / DT); i++) {
    A.setInput({ throttle: 0.3 }); B.setInput({ throttle: 0.3 });
    w.stepOnce();
    if (A.carHit > 0 || B.carHit > 0) {
      hit++;
      if (pAfterHit === null) pAfterHit = 1300 * worldVZ(A) + 1100 * worldVZ(B);
    }
    var dx = A.x - B.x, dz = A.z - B.z;
    var dd = Math.sqrt(dx * dx + dz * dz);
    if (dd < minDist) minDist = dd;
  }
  var p1 = pAfterHit !== null ? pAfterHit : 0;
  check('14. 차량-차량 정면 충돌: 충돌 감지·겹침 방지', hit > 0 && minDist > 1.4, 'hits=' + hit + ', minDist=' + rnd(minDist, 2) + ' m');
  check('15. 충돌 직후 운동량 보존(선운동량 ±8%)', Math.abs(p1 - p0) / Math.max(1, Math.abs(p0)) < 0.08, 'p0=' + rnd(p0, 0) + ', p1=' + rnd(p1, 0) + ' (Δ' + rnd(Math.abs(p1 - p0) / Math.abs(p0) * 100, 1) + '%)');
  check('16. 충돌 후 속도 감소(비탄성)', (A.speedKmh < 100 && B.speedKmh < 100) && (A.speedKmh > 1 || B.speedKmh > 1), 'A=' + rnd(A.speedKmh, 1) + ' km/h, B=' + rnd(B.speedKmh, 1) + ' km/h');
})();

(function testDragAndDownforce() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
  var v = new P.Vehicle(spec(), track);
  placeOnTrack(v, track, 0);
  v.vx = 50; v.vy = 0; v.gear = 6; v.rpm = 6000;
  /* 코스팅(스로틀 0, 브레이크 0) 1스텝: 감속도 ≈ (0.5·ρ·Cd·A·v² + 구름 + 엔진브레이크)/m */
  var v0 = v.vx;
  v.setInput({ throttle: 0, brake: 0 });
  v.step(DT);
  var decel = (v0 - v.vx) / DT;
  var dragOnly = 0.5 * 1.225 * 0.32 * 2.1 * 50 * 50;
  check('17. 공기저항 F=½ρCdAv² (50 m/s)', Math.abs(dragOnly - 1029) < 5 && decel > 0.4 && decel < 2.0, 'Fdrag=' + rnd(dragOnly, 1) + ' N, 감속도=' + rnd(decel, 2) + ' m/s²');

  /* 다운포스: 고속에서 총 수직하중이 무게보다 커지고(½ρClAv²), 횡그립도 상승 */
  var tc = makeTrack({ R: 4000, N: 800, halfW: 40 });
  var dq = new P.Vehicle(spec(), tc); placeOnTrack(dq, tc, 0);
  dq.vx = 50; dq.gear = 5; dq.rpm = 5500; dq.setInput({ throttle: 0.5 }); dq.step(DT);
  var expectDf = 0.5 * 1.225 * 0.6 * 2500;
  check('18a. 다운포스 ½ρ·Cl·A·v² (50 m/s)', Math.abs(dq.downforce - expectDf) < 1 && Math.abs(dq.normalLoad - (dq.spec.mass * 9.81 + expectDf)) < 30, 'downforce=' + rnd(dq.downforce, 1) + ' N, normalLoad=' + rnd(dq.normalLoad, 0) + ' N (W=' + rnd(dq.spec.mass * 9.81, 0) + ')');
  function latGripAt(speed) {
    var t2 = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
    var c = new P.Vehicle(spec(), t2);
    placeOnTrack(c, t2, 0);
    c.vx = speed; c.gear = 4; c.rpm = 5000;
    c.setInput({ throttle: 0.4, steer: 0.2 });
    c.step(DT);
    return c.latGripG;
  }
  var latLow = latGripAt(14), latHigh = latGripAt(50);
  check('18b. 다운포스로 고속 코너링 그립 상승', latHigh > latLow * 1.04 && latHigh < 1.35, 'low=' + rnd(latLow) + 'g, high=' + rnd(latHigh) + 'g (x' + rnd(latHigh / latLow, 3) + ')');
})();

(function testSuspension() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
  var v = new P.Vehicle(spec(), track);
  placeOnTrack(v, track, 0);
  for (var i = 0; i < Math.round(15 / DT); i++) { v.setInput({ throttle: 0.8 }); v.step(DT); if (v.speedKmh >= 90) break; }
  var pitchAccel = v.sus.pitch;
  for (var j = 0; j < Math.round(0.6 / DT); j++) { v.setInput({ throttle: 0, brake: 1 }); v.step(DT); }
  var pitchBrake = v.sus.pitch;
  for (var k = 0; k < Math.round(15 / DT); k++) { v.setInput({ throttle: 0.6 }); v.step(DT); if (v.speedKmh >= 60) break; }
  var rollMax = 0;
  for (var q = 0; q < Math.round(1.2 / DT); q++) { v.setInput({ throttle: 0.4, steer: 1 }); v.step(DT); if (Math.abs(v.sus.roll) > rollMax) rollMax = Math.abs(v.sus.roll); }
  check('19. 서스펜션 피치: 제동 시 노즈 다이브(pitch<0)', pitchBrake < -0.008 && pitchBrake < pitchAccel, '가속 pitch=' + rnd(pitchAccel, 4) + ', 제동 pitch=' + rnd(pitchBrake, 4) + ' rad');
  check('20. 서스펜션 롤: 코너링 시 차체 롤 발생', rollMax > 0.01, 'roll=' + rnd(rollMax, 4) + ' rad');
  check('21. 휠별 압축량(4륜) 산출', v.sus.wheel.length === 4 && Math.abs(v.sus.wheel[0] - v.sus.wheel[1]) > 0.001, 'wheel=' + v.sus.wheel.map(function (x) { return rnd(x, 3); }).join('/'));
})();

(function testReverseAndHandling() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
  var v = new P.Vehicle(spec(), track);
  placeOnTrack(v, track, 0);
  /* 정지 상태에서 브레이크 유지 → R */
  for (var i = 0; i < Math.round(0.8 / DT); i++) { v.setInput({ brake: 1 }); v.step(DT); }
  var gearR = v.gear;
  for (var j = 0; j < Math.round(2.5 / DT); j++) { v.setInput({ throttle: 1 }); v.step(DT); }
  check('22. 후진(R) 변속·후진 주행', gearR === -1 && v.vx < -2, 'gear=' + gearR + ', vx=' + rnd(v.vx) + ' m/s');
  /* R에서 브레이크 → 정지 후 1단 복귀 */
  for (var k = 0; k < Math.round(3.0 / DT); k++) { v.setInput({ brake: 1 }); v.step(DT); }
  check('23. R→브레이크 정지→1단 복귀', v.gear === 1 && Math.abs(v.vx) < 0.6, 'gear=' + v.gear + ', vx=' + rnd(v.vx));
})();

(function testFixedTimestep() {
  function make() {
    var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
    var v = new P.Vehicle(spec(), track);
    placeOnTrack(v, track, 0);
    var w = new P.World(track); w.add(v); return { v: v, w: w };
  }
  var a = make(), b = make();
  /* a: 가변 프레임(60fps→33fps→40fps 혼합) 2.4 s */
  var frames = [1 / 60, 1 / 60, 1 / 30, 1 / 60, 1 / 40, 1 / 20];
  var elapsed = 0, fi = 0;
  while (elapsed < 2.4 - 1e-9) {
    var dt = Math.min(frames[fi++ % frames.length], 2.4 - elapsed);
    a.v.setInput({ throttle: 0.8, steer: 0.4 });
    a.w.update(dt);
    elapsed += dt;
  }
  /* b: 동일 고정 스텝 횟수를 stepOnce 로 */
  var steps = Math.round(2.4 / DT);
  for (var i = 0; i < steps; i++) { b.v.setInput({ throttle: 0.8, steer: 0.4 }); b.w.stepOnce(); }
  check('24. 고정 타임스텝 accumulator: 프레임 dt 혼합 → 스텝 수 120/s', Math.abs(a.w.steps - steps) <= 2, 'steps=' + a.w.steps + ' vs ' + steps + ', frames=' + a.w.frameCount);
  check('25. 렌더 프레임 독립 결정론(주행 결과 근사 일치)', Math.abs(a.v.x - b.v.x) < 0.05 && Math.abs(a.v.speedKmh - b.v.speedKmh) < 0.5, 'x ' + rnd(a.v.x, 3) + ' vs ' + rnd(b.v.x, 3) + ', v ' + rnd(a.v.speedKmh, 1) + ' vs ' + rnd(b.v.speedKmh, 1));
})();

(function testEdges() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 40 });
  /* 트랙 밖(숄더) 주행 시 마찰계수 저하 — 도로 반폭 8 m 트랙 */
  var narrow = makeTrack({ R: 4000, N: 800, halfW: 8, shoulder: 2.0 });
  var v = new P.Vehicle(spec(), narrow);
  placeOnTrack(v, narrow, 0);
  var p0 = narrow.samples[0];
  v.x = p0.x - p0.nx * 9.0; v.z = p0.z - p0.nz * 9.0; v.trackIdx = 0;
  v.vx = 15; v.setInput({ throttle: 0.5 }); v.step(DT);
  check('26. 노면 질의: 도로 밖(숄더) μ=0.45 적용', v.offRoad === true && Math.abs(v.surfaceMu - 0.45) < 0.01, 'mu=' + rnd(v.surfaceMu) + ', offRoad=' + v.offRoad + ', |d|=' + rnd(Math.abs(v.d), 2));
  /* NaN 방지: 스스로 한참 난폭하게 몰아도 유한값 유지 */
  var t2 = makeTrack({ R: 120, N: 360, halfW: 6, shoulder: 1 });
  var c = new P.Vehicle(spec({ driveType: 'AWD' }), t2);
  placeOnTrack(c, t2, 0);
  var finite = true;
  for (var i = 0; i < Math.round(20 / DT); i++) {
    var tt = i * DT;
    c.setInput({ throttle: (Math.sin(tt * 3) > -0.2 ? 1 : 0), brake: (Math.sin(tt * 3) > 0.6 ? 1 : 0), steer: Math.sin(tt * 1.7), handbrake: (Math.sin(tt * 2.3) > 0.9 ? 1 : 0) });
    c.step(DT);
    if (!isFinite(c.x) || !isFinite(c.z) || !isFinite(c.vx) || !isFinite(c.omega) || !isFinite(c.rpm)) { finite = false; break; }
  }
  check('27. 난폭 입력 20초 시뮬레이션 NaN/Inf 0', finite, 'x=' + rnd(c.x) + ', z=' + rnd(c.z) + ', v=' + rnd(c.speedKmh, 1) + ' km/h, |d|=' + rnd(Math.abs(c.d), 2));
})();

/* ── 2026-12-31: 그립·ESC/TCS·속도감응 조향 튜닝 회귀 테스트 ─────────────── */
(function testEscStability() {
  /* 110 km/h 정속 후 풀 조향 + 부분 스로틀 3.2 s: ESC(기본 ON)에서 스핀아웃 없음 */
  function runCorner(over, kmh, thr, secs) {
    var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
    var v = new P.Vehicle(spec(over), track);
    placeOnTrack(v, track, 0);
    for (var i = 0; i < Math.round(20 / DT); i++) { v.setInput({ throttle: 1 }); v.step(DT); if (v.speedKmh >= kmh) break; }
    var yaw0 = v.yaw, maxSlip = 0, reversed = false, omegaMax = 0;
    for (var j = 0; j < Math.round(secs / DT); j++) {
      v.setInput({ throttle: thr, steer: 1 });
      v.step(DT);
      if (v.slipAngle > maxSlip) maxSlip = v.slipAngle;
      if (Math.abs(v.omega) > omegaMax) omegaMax = Math.abs(v.omega);
      if (v.omega < -0.05) reversed = true;           /* 회전 방향 반전 = 스핀아웃 */
    }
    return { maxSlip: maxSlip, reversed: reversed, omegaMax: omegaMax, dyaw: v.yaw - yaw0, speed: v.speedKmh, esc: v.escActive };
  }
  var on = runCorner({}, 110, 0.6, 3.2);
  var off = runCorner({ esc: 0 }, 110, 0.9, 3.2);
  check('28. 고속 코너링 ESC ON: 스핀아웃 0·최대 슬립각 < 12°', !on.reversed && on.maxSlip < 0.21 && on.speed > 75,
    'maxSlip=' + rnd(on.maxSlip * 57.3, 1) + '°, omegaMax=' + rnd(on.omegaMax) + ' rad/s, v=' + rnd(on.speed, 0) + ' km/h');
  check('29. ESC OFF 대비 ON: 슬립각·요레이트 억제', off.maxSlip > on.maxSlip * 1.5 || off.reversed,
    'ON=' + rnd(on.maxSlip * 57.3, 1) + '° / OFF=' + rnd(off.maxSlip * 57.3, 1) + '° (OFF reversed=' + off.reversed + ')');

  /* RWD 풀 스로틀 출발 코너 (80 km/h) — 예전엔 스핀아웃(88°) */
  var pw = runCorner({ driveType: 'RWD', muR: 0.96, tcs: 0.5 }, 80, 0.95, 3.0);
  check('30. RWD 풀 스로틀 코너링: 스핀아웃 0 (최대 슬립각 < 15°)', !pw.reversed && pw.maxSlip < 0.26,
    'maxSlip=' + rnd(pw.maxSlip * 57.3, 1) + '°, v=' + rnd(pw.speed, 0) + ' km/h');
})();

(function testHandbrakeDriftOnly() {
  var track = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500 });
  function maneuver(useHb) {
    var v = new P.Vehicle(spec({ driveType: 'RWD' }), track);
    placeOnTrack(v, track, 0);
    for (var i = 0; i < Math.round(20 / DT); i++) { v.setInput({ throttle: 0.8 }); v.step(DT); if (v.speedKmh >= 85) break; }
    var maxSlip = 0, hbN = Math.round(0.45 / DT);
    for (var j = 0; j < Math.round(1.6 / DT); j++) {
      v.setInput({ throttle: 0.85, steer: 1, handbrake: (useHb && j < hbN) ? 1 : 0 });
      v.step(DT);
      if (v.slipAngle > maxSlip) maxSlip = v.slipAngle;
    }
    return maxSlip;
  }
  var normal = maneuver(false), drift = maneuver(true);
  check('31. 일반 코너링(핸드브레이크 OFF) 슬립각 < 10°', normal < 0.175, 'slip=' + rnd(normal * 57.3, 1) + '°');
  check('32. 핸드브레이크 드리프트 슬립각 > 15° (일반 대비 2배+)', drift > 0.26 && drift > normal * 2,
    'handbrake=' + rnd(drift * 57.3, 1) + '° vs normal=' + rnd(normal * 57.3, 1) + '°');
})();

(function testSpeedSensitiveSteering() {
  function steerAt(kmh) {
    var track = makeTrack({ R: 6000, N: 800, halfW: 3000, shoulder: 500 });
    var v = new P.Vehicle(spec(), track);
    placeOnTrack(v, track, 0);
    v.vx = kmh / 3.6; v.vy = 0; v.gear = Math.max(1, Math.min(6, Math.round(kmh / 35) + 1)); v.rpm = 4000;
    for (var k = 0; k < Math.round(1.2 / DT); k++) { v.setInput({ throttle: 0.25, steer: 1 }); v.step(DT); }
    return v.steer;
  }
  var low = steerAt(25), high = steerAt(130);
  check('33. 속도 감응 조향: 130 km/h 최대 조향각 < 25 km/h의 45%', high < low * 0.45 && low > 0.3,
    'low=' + rnd(low * 57.3, 1) + '° / high=' + rnd(high * 57.3, 1) + '° (x' + rnd(high / low, 2) + ')');
})();

(function testTcsAndSurfaceBalance() {
  /* 저마찰(젖은/자갈 μ0.55) 풀가속 발진: TCS 가 휠스핀을 억제(tcsCut>0) */
  var wet = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500, mu: 0.55 });
  var v = new P.Vehicle(spec({ tcs: 0.6 }), wet);
  placeOnTrack(v, wet, 0);
  var maxCut = 0, cutSteps = 0, steps = Math.round(3 / DT);
  for (var i = 0; i < steps; i++) { v.setInput({ throttle: 1 }); v.step(DT); if (v.tcsCut > maxCut) maxCut = v.tcsCut; if (v.tcsCut > 0.3) cutSteps++; }
  /* 핸드브레이크 중에는 TCS 해제(드리프트 허용) */
  for (var h = 0; h < Math.round(0.6 / DT); h++) { v.setInput({ throttle: 0.5, steer: 1, handbrake: 1 }); v.step(DT); }
  var cutDuringHb = v.tcsCut;
  check('34. TCS: 저마찰 풀가속에서 구동력 컷(tcsCut) 작동 · 핸드브레이크 중 해제', maxCut > 0.5 && cutSteps > 20 && cutDuringHb < 0.05,
    'tcsCut max=' + rnd(maxCut) + ', cut steps=' + cutSteps + '/' + steps + ', handbrake cut=' + rnd(cutDuringHb));
  /* 노면별 그립 차이 유지: 아스팔트 > 젖은 > 오프로드 */
  function latG(mu) {
    var t = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500, mu: mu });
    var c = new P.Vehicle(spec(), t); placeOnTrack(c, t, 0);
    c.vx = 25; c.gear = 3; c.rpm = 4500;
    var mx = 0;
    for (var k = 0; k < Math.round(1.5 / DT); k++) { c.setInput({ throttle: 0.3, steer: 0.55 }); c.step(DT); var g = Math.abs(c.vx * c.omega) / 9.81; if (g > mx) mx = g; }
    return mx;
  }
  var gDry = latG(1.0), gWet = latG(0.86), gDirt = latG(0.68);
  check('35. 노면별 코너링 그립 차이 유지(아스팔트>젖음>오프로드)', gDry > gWet * 1.06 && gWet > gDirt * 1.12,
    'dry=' + rnd(gDry) + 'g, wet=' + rnd(gWet) + 'g, dirt=' + rnd(gDirt) + 'g');
  /* 구동방식 차이 유지: 저마찰 풀가속 시 AWD > FWD/RWD (구동력 배분) */
  function accel(drive, split) {
    var t = makeTrack({ R: 4000, N: 800, halfW: 2000, shoulder: 500, mu: 0.6 });
    var c = new P.Vehicle(spec(Object.assign({ driveType: drive, tcs: 0.5 }, split || {})), t); placeOnTrack(c, t, 0);
    for (var k = 0; k < Math.round(4 / DT); k++) { c.setInput({ throttle: 1 }); c.step(DT); }
    return c.speedKmh;
  }
  var vF = accel('FWD'), vR = accel('RWD'), vA = accel('AWD');
  check('36. 구동방식 특성 유지: 저마찰 발진 AWD > FWD·RWD', vA > vF * 1.03 && vA > vR * 1.03,
    'FWD=' + rnd(vF, 1) + ', RWD=' + rnd(vR, 1) + ', AWD=' + rnd(vA, 1) + ' km/h @4s');
})();

var fail = results.filter(function (r) { return !r.ok; });
console.log('\n=== PHYSICS TEST: ' + (results.length - fail.length) + '/' + results.length + ' PASS ===');
if (fail.length) { console.log('FAILED: ' + fail.map(function (f) { return f.name; }).join(' | ')); process.exit(1); }
