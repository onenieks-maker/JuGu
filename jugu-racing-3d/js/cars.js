/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — PHASE 3. 차량 12종 (스펙 + 절차적 PBR 3D 모델)
   ──────────────────────────────────────────────────────────────────────────
   · 차량별 성능/구동방식(FWD·RWD·AWD) 차별화 — 물리엔진(jgs physics.js) 스펙과 1:1
   · 외형: ExtrudeGeometry 실루엣(차체) + 유리 캐빈 + 루프 패널 + 스포일러
     휠은 공용 InstancedMesh(게임 런타임)로 그리기 위해 로컬 좌표/치수만 제공
   · 브레이크등(제동 시 emissive 강조)·헤드라이트(점등) 재질 반환
   · 색상 커스터마이징: bodyMat.color
   · THREE.LOD(근거리 4메시 / 원거리 단일 메시)
   ══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JGRCars = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function tc(a) { return a; }

  /* 12종 차량 정의 — torqueCurve: [[rpm, Nm]…], dims: 절차적 모델 치수(m) */
  var DEFS = [
    {
      id: 'spark-rs', name: '스파크 RS', cat: '경량 스포츠카', style: 'sport', price: 0, tier: 1,
      driveType: 'RWD', mass: 1040, cgFront: 1.18, cgRear: 1.14, width: 1.76, cgHeight: 0.40, trackWidth: 1.52,
      wheelRadius: 0.31, gears: [3.3, 2.05, 1.45, 1.08, 0.86, 0.70], reverseRatio: 3.2, finalDrive: 3.9,
      torqueCurve: tc([[1000, 130], [3000, 190], [4500, 205], [6800, 175], [7500, 140]]),
      idleRpm: 850, redlineRpm: 7500, shiftUpRpm: 7400, shiftDownRpm: 2000, shiftTime: 0.20,
      maxBrakeForce: 12500, brakeBias: 0.63, handbrakeForce: 8500, cd: 0.33, area: 1.85, cla: 0.35,
      tire: { B: 10.8, C: 1.5, grip: 1.06 }, muR: 0.99, steeringMax: 0.58, steerRate: 3.2, steerSpeedFactor: 0.52,
      drivetrainEff: 0.9, rollingResistance: 0.014, tcs: 0.45, engineBrake: 20,
      colors: ['#e53935', '#f5c518', '#1e88e5', '#ffffff', '#111827'],
      dims: { len: 3.95, wid: 1.76, hei: 1.23, belt: 0.72, hoodH: 0.66, roofStart: -0.55, roofEnd: 0.15, spoiler: 0.25, wheelR: 0.31 }
    },
    {
      id: 'coupe-gt', name: '쿠페 GT', cat: '고성능 쿠페', style: 'coupe', price: 0, tier: 1,
      driveType: 'RWD', mass: 1460, cgFront: 1.36, cgRear: 1.30, width: 1.90, cgHeight: 0.44, trackWidth: 1.62,
      wheelRadius: 0.34, gears: [3.1, 2.0, 1.45, 1.12, 0.9, 0.74], reverseRatio: 3.0, finalDrive: 3.6,
      torqueCurve: tc([[1000, 280], [2500, 440], [4800, 500], [6200, 460], [7200, 380]]),
      idleRpm: 850, redlineRpm: 7200, shiftUpRpm: 7100, shiftDownRpm: 2000, shiftTime: 0.22,
      maxBrakeForce: 16500, brakeBias: 0.62, handbrakeForce: 11000, cd: 0.32, area: 2.08, cla: 0.55,
      tire: { B: 10.3, C: 1.48, grip: 1.05 }, steeringMax: 0.55, steerRate: 3.0, steerSpeedFactor: 0.55,
      drivetrainEff: 0.9, rollingResistance: 0.014, tcs: 0.5, engineBrake: 26,
      colors: ['#c62828', '#1565c0', '#f9a825', '#212121', '#eceff1'],
      dims: { len: 4.55, wid: 1.90, hei: 1.32, belt: 0.78, hoodH: 0.70, roofStart: -0.55, roofEnd: 0.18, spoiler: 0.45, wheelR: 0.34 }
    },
    {
      id: 'vortex-v8', name: '보텍스 V8', cat: '슈퍼카', style: 'super', price: 15000, tier: 2,
      driveType: 'RWD', mass: 1540, cgFront: 1.32, cgRear: 1.38, width: 2.02, cgHeight: 0.40, trackWidth: 1.72,
      wheelRadius: 0.35, gears: [3.0, 1.95, 1.42, 1.1, 0.88, 0.70], reverseRatio: 2.9, finalDrive: 3.55,
      torqueCurve: tc([[1000, 360], [2800, 560], [4800, 640], [6600, 600], [8000, 500]]),
      idleRpm: 950, redlineRpm: 8000, shiftUpRpm: 7900, shiftDownRpm: 2200, shiftTime: 0.18,
      maxBrakeForce: 19500, brakeBias: 0.64, handbrakeForce: 12000, cd: 0.31, area: 2.0, cla: 1.1,
      tire: { B: 10.6, C: 1.5, grip: 1.1 }, steeringMax: 0.52, steerRate: 3.1, steerSpeedFactor: 0.56,
      drivetrainEff: 0.9, rollingResistance: 0.013, tcs: 0.55, engineBrake: 30,
      colors: ['#ff5722', '#ffc107', '#d50000', '#00bcd4', '#1a1a1a'],
      dims: { len: 4.60, wid: 2.02, hei: 1.16, belt: 0.68, hoodH: 0.56, roofStart: -0.50, roofEnd: 0.12, spoiler: 0.75, wheelR: 0.35 }
    },
    {
      id: 'hyper-x', name: '하이퍼 X', cat: '하이퍼카', style: 'hyper', price: 45000, tier: 3,
      driveType: 'AWD', mass: 1480, cgFront: 1.30, cgRear: 1.40, width: 2.06, cgHeight: 0.38, trackWidth: 1.76,
      wheelRadius: 0.35, gears: [3.2, 2.05, 1.48, 1.14, 0.92, 0.74], reverseRatio: 2.8, finalDrive: 3.5,
      torqueCurve: tc([[1000, 420], [3000, 700], [5000, 780], [7000, 720], [8600, 560]]),
      idleRpm: 1000, redlineRpm: 8600, shiftUpRpm: 8500, shiftDownRpm: 2400, shiftTime: 0.12,
      maxBrakeForce: 23000, brakeBias: 0.65, handbrakeForce: 13000, cd: 0.30, area: 2.05, cla: 1.6,
      tire: { B: 10.8, C: 1.5, grip: 1.14 }, awdSplit: 0.36, steeringMax: 0.52, steerRate: 3.3, steerSpeedFactor: 0.58,
      drivetrainEff: 0.9, rollingResistance: 0.013, tcs: 0.7, engineBrake: 34,
      colors: ['#7c4dff', '#00e5ff', '#ff1744', '#ffd600', '#263238'],
      dims: { len: 4.72, wid: 2.06, hei: 1.10, belt: 0.64, hoodH: 0.50, roofStart: -0.48, roofEnd: 0.10, spoiler: 0.95, wheelR: 0.35 }
    },
    {
      id: 'sedan-e', name: '세단 E', cat: '세단', style: 'sedan', price: 0, tier: 1,
      driveType: 'FWD', mass: 1520, cgFront: 1.42, cgRear: 1.38, width: 1.84, cgHeight: 0.50, trackWidth: 1.58,
      wheelRadius: 0.33, gears: [3.4, 2.1, 1.5, 1.1, 0.88, 0.72], reverseRatio: 3.2, finalDrive: 3.5,
      torqueCurve: tc([[1000, 180], [2500, 280], [4500, 300], [6000, 250], [6500, 200]]),
      idleRpm: 750, redlineRpm: 6500, shiftUpRpm: 6400, shiftDownRpm: 1800, shiftTime: 0.24,
      maxBrakeForce: 15000, brakeBias: 0.66, handbrakeForce: 9000, cd: 0.28, area: 2.2, cla: 0.25,
      tire: { B: 11, C: 1.5, grip: 1.0 }, steeringMax: 0.58, steerRate: 2.9, steerSpeedFactor: 0.5,
      drivetrainEff: 0.9, rollingResistance: 0.013, tcs: 0.7, engineBrake: 22,
      colors: ['#455a64', '#eceff1', '#0d47a1', '#4e342e', '#b0bec5'],
      dims: { len: 4.75, wid: 1.84, hei: 1.45, belt: 0.86, hoodH: 0.80, roofStart: -0.85, roofEnd: 0.25, spoiler: 0.05, wheelR: 0.33 }
    },
    {
      id: 'suv-titan', name: 'SUV 타이탄', cat: 'SUV', style: 'suv', price: 0, tier: 1,
      driveType: 'AWD', mass: 2140, cgFront: 1.48, cgRear: 1.42, width: 1.96, cgHeight: 0.62, trackWidth: 1.68,
      wheelRadius: 0.38, gears: [3.6, 2.2, 1.5, 1.1, 0.86, 0.70], reverseRatio: 3.4, finalDrive: 3.7,
      torqueCurve: tc([[1000, 280], [2200, 440], [4000, 480], [5500, 420], [6500, 340]]),
      idleRpm: 750, redlineRpm: 6500, shiftUpRpm: 6400, shiftDownRpm: 1700, shiftTime: 0.26,
      maxBrakeForce: 20000, brakeBias: 0.64, handbrakeForce: 13000, cd: 0.36, area: 2.75, cla: 0.4,
      tire: { B: 10.2, C: 1.46, grip: 1.0 }, awdSplit: 0.44, steeringMax: 0.56, steerRate: 2.6, steerSpeedFactor: 0.5,
      drivetrainEff: 0.88, rollingResistance: 0.016, tcs: 0.65, engineBrake: 28,
      colors: ['#37474f', '#bf360c', '#1b5e20', '#e0e0e0', '#212121'],
      dims: { len: 4.95, wid: 1.96, hei: 1.72, belt: 1.02, hoodH: 0.98, roofStart: -1.35, roofEnd: 0.35, spoiler: 0.1, wheelR: 0.38 }
    },
    {
      id: 'rally-gravel', name: '랠리 그레이블', cat: '랠리카', style: 'rally', price: 0, tier: 2,
      driveType: 'AWD', mass: 1280, cgFront: 1.25, cgRear: 1.30, width: 1.86, cgHeight: 0.45, trackWidth: 1.6,
      wheelRadius: 0.335, gears: [3.3, 2.1, 1.52, 1.16, 0.92, 0.76], reverseRatio: 3.2, finalDrive: 4.1,
      torqueCurve: tc([[1000, 260], [2500, 420], [4500, 470], [6000, 430], [7200, 340]]),
      idleRpm: 900, redlineRpm: 7200, shiftUpRpm: 7100, shiftDownRpm: 2100, shiftTime: 0.16,
      maxBrakeForce: 17000, brakeBias: 0.6, handbrakeForce: 14000, cd: 0.35, area: 2.0, cla: 0.7,
      tire: { B: 10.9, C: 1.5, grip: 1.08 }, awdSplit: 0.46, steeringMax: 0.56, steerRate: 3.3, steerSpeedFactor: 0.52,
      drivetrainEff: 0.88, rollingResistance: 0.016, tcs: 0.6, engineBrake: 24,
      colors: ['#039be5', '#e53935', '#fdd835', '#ffffff', '#1e3a5f'],
      dims: { len: 4.25, wid: 1.86, hei: 1.40, belt: 0.84, hoodH: 0.78, roofStart: -0.70, roofEnd: 0.20, spoiler: 0.85, wheelR: 0.335 }
    },
    {
      id: 'hatch-turbo', name: '해치 터보', cat: '핫해치', style: 'hatch', price: 0, tier: 1,
      driveType: 'FWD', mass: 1260, cgFront: 1.10, cgRear: 1.28, width: 1.80, cgHeight: 0.44, trackWidth: 1.54,
      wheelRadius: 0.32, gears: [3.3, 2.1, 1.5, 1.14, 0.9, 0.74], reverseRatio: 3.2, finalDrive: 3.7,
      torqueCurve: tc([[1000, 210], [2500, 330], [4500, 360], [5800, 320], [6800, 250]]),
      idleRpm: 850, redlineRpm: 6800, shiftUpRpm: 6700, shiftDownRpm: 1900, shiftTime: 0.2,
      maxBrakeForce: 14500, brakeBias: 0.66, handbrakeForce: 9500, cd: 0.31, area: 2.0, cla: 0.4,
      tire: { B: 10.6, C: 1.5, grip: 1.03 }, steeringMax: 0.57, steerRate: 3.1, steerSpeedFactor: 0.52,
      drivetrainEff: 0.9, rollingResistance: 0.014, tcs: 0.65, engineBrake: 22,
      colors: ['#ff6f00', '#c6ff00', '#d500f9', '#ffffff', '#37474f'],
      dims: { len: 4.10, wid: 1.80, hei: 1.44, belt: 0.84, hoodH: 0.78, roofStart: -0.95, roofEnd: 0.22, spoiler: 0.3, wheelR: 0.32 }
    },
    {
      id: 'drift-king', name: '드리프트 킹', cat: '드리프트 머신', style: 'drift', price: 18000, tier: 2,
      driveType: 'RWD', mass: 1320, cgFront: 1.28, cgRear: 1.26, width: 1.88, cgHeight: 0.42, trackWidth: 1.64,
      wheelRadius: 0.34, gears: [3.1, 2.0, 1.42, 1.08, 0.86, 0.72], reverseRatio: 3.1, finalDrive: 3.9,
      torqueCurve: tc([[1000, 300], [3000, 520], [5000, 560], [6800, 500], [7800, 400]]),
      idleRpm: 950, redlineRpm: 7800, shiftUpRpm: 7700, shiftDownRpm: 2200, shiftTime: 0.18,
      maxBrakeForce: 16000, brakeBias: 0.6, handbrakeForce: 15000, cd: 0.33, area: 1.98, cla: 0.5,
      tire: { B: 10.0, C: 1.44, grip: 1.04 }, muR: 0.94, steeringMax: 0.66, steerRate: 3.8, steerSpeedFactor: 0.5,
      drivetrainEff: 0.9, rollingResistance: 0.015, tcs: 0.1, engineBrake: 24,
      colors: ['#e91e63', '#ff9800', '#00b8d4', '#111111', '#ffea00'],
      dims: { len: 4.45, wid: 1.88, hei: 1.26, belt: 0.74, hoodH: 0.68, roofStart: -0.55, roofEnd: 0.18, spoiler: 0.9, wheelR: 0.34 }
    },
    {
      id: 'electric-z', name: '일렉트릭 Z', cat: '전기 스포츠', style: 'ev', price: 22000, tier: 2,
      driveType: 'AWD', mass: 1880, cgFront: 1.42, cgRear: 1.46, width: 1.96, cgHeight: 0.42, trackWidth: 1.66,
      wheelRadius: 0.35, gears: [2.6, 1.7, 1.25, 0.98, 0.8, 0.66], reverseRatio: 2.4, finalDrive: 4.2,
      torqueCurve: tc([[1000, 620], [3000, 620], [6000, 540], [9000, 380], [12000, 200]]),
      idleRpm: 1200, redlineRpm: 12000, shiftUpRpm: 11800, shiftDownRpm: 3000, shiftTime: 0.1,
      maxBrakeForce: 21000, brakeBias: 0.66, handbrakeForce: 12000, cd: 0.24, area: 2.05, cla: 0.6,
      tire: { B: 10.8, C: 1.5, grip: 1.1 }, awdSplit: 0.4, steeringMax: 0.55, steerRate: 3.2, steerSpeedFactor: 0.56,
      drivetrainEff: 0.94, rollingResistance: 0.012, tcs: 0.8, engineBrake: 40,
      colors: ['#00bcd4', '#3d5afe', '#ffffff', '#263238', '#76ff03'],
      dims: { len: 4.78, wid: 1.96, hei: 1.36, belt: 0.8, hoodH: 0.72, roofStart: -0.70, roofEnd: 0.2, spoiler: 0.25, wheelR: 0.35 }
    },
    {
      id: 'classic-69', name: '클래식 69', cat: '클래식 머슬', style: 'classic', price: 12000, tier: 2,
      driveType: 'RWD', mass: 1620, cgFront: 1.42, cgRear: 1.38, width: 1.94, cgHeight: 0.50, trackWidth: 1.66,
      wheelRadius: 0.35, gears: [2.9, 1.85, 1.3, 1.0, 0.82, 0.68], reverseRatio: 2.9, finalDrive: 3.7,
      torqueCurve: tc([[800, 380], [2500, 560], [4200, 610], [5500, 540], [6200, 420]]),
      idleRpm: 800, redlineRpm: 6200, shiftUpRpm: 6100, shiftDownRpm: 1700, shiftTime: 0.26,
      maxBrakeForce: 15000, brakeBias: 0.62, handbrakeForce: 10000, cd: 0.42, area: 2.15, cla: 0.2,
      tire: { B: 9.8, C: 1.44, grip: 0.98 }, muR: 0.97, steeringMax: 0.6, steerRate: 2.7, steerSpeedFactor: 0.54,
      drivetrainEff: 0.88, rollingResistance: 0.016, tcs: 0.35, engineBrake: 26,
      colors: ['#1b5e20', '#8d6e63', '#b71c1c', '#fbc02d', '#212121'],
      dims: { len: 4.90, wid: 1.94, hei: 1.32, belt: 0.80, hoodH: 0.76, roofStart: -0.65, roofEnd: 0.28, spoiler: 0.15, wheelR: 0.35 }
    },
    {
      id: 'offroad-x', name: '오프로드 X', cat: '오프로드 픽업', style: 'offroad', price: 28000, tier: 3,
      driveType: 'AWD', mass: 1980, cgFront: 1.46, cgRear: 1.44, width: 2.0, cgHeight: 0.68, trackWidth: 1.72,
      wheelRadius: 0.42, gears: [3.7, 2.25, 1.55, 1.15, 0.9, 0.74], reverseRatio: 3.5, finalDrive: 3.9,
      torqueCurve: tc([[1000, 330], [2200, 520], [4000, 560], [5500, 480], [6200, 400]]),
      idleRpm: 800, redlineRpm: 6200, shiftUpRpm: 6100, shiftDownRpm: 1700, shiftTime: 0.24,
      maxBrakeForce: 21000, brakeBias: 0.62, handbrakeForce: 15000, cd: 0.4, area: 2.9, cla: 0.45,
      tire: { B: 10.4, C: 1.48, grip: 1.06 }, awdSplit: 0.42, steeringMax: 0.58, steerRate: 2.8, steerSpeedFactor: 0.5,
      drivetrainEff: 0.88, rollingResistance: 0.018, tcs: 0.6, engineBrake: 30, offroadBonus: 0.16,
      colors: ['#ff7043', '#455a64', '#8bc34a', '#f5f5f5', '#212121'],
      dims: { len: 4.9, wid: 2.0, hei: 1.78, belt: 1.06, hoodH: 1.0, roofStart: -1.2, roofEnd: 0.32, spoiler: 0.1, wheelR: 0.42 }
    }
  ];

  /* 파워/추정 지표(표시용): 최대 토크·최대 출력 */
  DEFS.forEach(function (d) {
    var pk = 0, pkT = 0;
    d.torqueCurve.forEach(function (p) {
      var kw = p[1] * p[0] * Math.PI / 30 / 1000;
      if (kw > pk) { pk = kw; pkT = p[1]; }
    });
    d.powerKw = Math.round(pk);
    d.powerHp = Math.round(pk * 1.341);
    d.peakTorque = pkT;
  });

  function get(id) {
    for (var i = 0; i < DEFS.length; i++) if (DEFS[i].id === id) return DEFS[i];
    return DEFS[0];
  }

  /* 물리 스펙 객체(복사본) */
  function physicsSpec(def, overrides) {
    var s = JSON.parse(JSON.stringify(def));
    if (overrides) for (var k in overrides) s[k] = overrides[k];
    return s;
  }

  /* ── 절차적 3D 차량 메시 ──────────────────────────────────────────────
     반환: { group(THREE.Group), bodyMat, tailMat, headMat, dims, wheelLocal[4] }
     group 로컬: +Z 전방, +X 좌측, y=0 지면 */
  var _geoCache = {};
  function profileShape(THREE, d, key) {
    if (_geoCache[key]) return _geoCache[key];
    var L = d.len, belt = d.belt, hood = d.hoodH;
    var sh = new THREE.Shape();
    var hl = L / 2;
    sh.moveTo(-hl, 0.18);
    sh.lineTo(-hl + 0.04, belt * 0.86);
    sh.quadraticCurveTo(-hl + 0.1, belt * 1.0, -hl + 0.45, belt * 1.0);
    sh.lineTo(hl * 0.30, belt * 1.02);
    sh.quadraticCurveTo(hl * 0.62, belt * 1.0, hl - 0.55, hood);
    sh.quadraticCurveTo(hl - 0.12, hood * 0.94, hl, hood * 0.72);
    sh.lineTo(hl, 0.2);
    sh.quadraticCurveTo(hl - 0.08, 0.14, hl - 0.3, 0.14);
    sh.lineTo(-hl + 0.3, 0.14);
    sh.quadraticCurveTo(-hl + 0.05, 0.14, -hl, 0.18);
    var extrude = { depth: d.wid - 0.26, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6, steps: 1 };
    var g = new THREE.ExtrudeGeometry(sh, extrude);
    /* shape XY(side: x=길이, y=높이), extrude Z=폭 → 회전: shape x→Z, extrude z→-X */
    g.rotateY(-Math.PI / 2);
    g.translate((d.wid - 0.26) / 2, 0, 0);
    g.computeVertexNormals();
    _geoCache[key] = g;
    return g;
  }
  function cabinGeo(THREE, d, key) {
    if (_geoCache[key]) return _geoCache[key];
    var belt = d.belt * 0.99, H = d.hei;
    var rs = d.roofStart, re = d.roofEnd;
    var sh = new THREE.Shape();
    sh.moveTo(rs - 0.42, belt);
    sh.quadraticCurveTo(rs - 0.12, H * 0.98, rs + 0.05, H);
    sh.lineTo(re - 0.05, H);
    sh.quadraticCurveTo(re + 0.12, H * 0.98, re + 0.52, belt);
    sh.lineTo(rs - 0.42, belt);
    var w = d.wid * 0.82 - 0.1;
    var g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 5 });
    g.rotateY(-Math.PI / 2);
    g.translate(w / 2, 0, 0);
    g.computeVertexNormals();
    _geoCache[key] = g;
    return g;
  }
  function box(THREE, w, h, l) { return new THREE.BoxGeometry(w, h, l); }

  function buildCar(THREE, def, colorHex) {
    var d = def.dims;
    var group = new THREE.Group();
    group.name = 'car-' + def.id;
    var bodyMat = new THREE.MeshPhysicalMaterial({
      color: colorHex || def.colors[0], metalness: 0.55, roughness: 0.28,
      clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: 1.05
    });
    var glassMat = new THREE.MeshStandardMaterial({ color: 0x0a1018, metalness: 0.9, roughness: 0.08, envMapIntensity: 1.3 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.4, roughness: 0.6 });
    var tailMat = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff1b1b, emissiveIntensity: 0.65, roughness: 0.4 });
    var headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1c9, emissiveIntensity: 0.75, roughness: 0.3 });

    var keyBase = def.id + ':' + colorHex;   /* 지오메트리는 스타일 공용(캐시) */
    var body = new THREE.Mesh(profileShape(THREE, d, 'body:' + def.id), bodyMat);
    body.castShadow = true; body.receiveShadow = false;
    group.add(body);

    var cabin = new THREE.Mesh(cabinGeo(THREE, d, 'cabin:' + def.id), glassMat);
    group.add(cabin);

    /* 루프 패널 + 스포일러 + 스커트(다크) — 하나의 그룹으로 */
    var extras = new THREE.Group();
    var roofLen = Math.max(0.5, d.roofEnd - d.roofStart) + 0.05;
    var roof = new THREE.Mesh(box(THREE, d.wid * 0.78, 0.045, roofLen), bodyMat);
    roof.position.set(0, d.hei + 0.005, (d.roofStart + d.roofEnd) / 2);
    extras.add(roof);
    if (d.spoiler > 0.12) {
      var sw = d.wid * 0.86, spY = d.belt + 0.10 + d.spoiler * 0.18;
      var wing = new THREE.Mesh(box(THREE, sw, 0.045, 0.24), darkMat);
      wing.position.set(0, spY, -d.len / 2 + 0.02);
      extras.add(wing);
      var post1 = new THREE.Mesh(box(THREE, 0.05, d.spoiler * 0.2, 0.08), darkMat);
      post1.position.set(sw * 0.32, spY - d.spoiler * 0.1, -d.len / 2 + 0.04); extras.add(post1);
      var post2 = post1.clone(); post2.position.x = -sw * 0.32; extras.add(post2);
    }
    /* 사이드 스커트 + 프론트 스플리터 */
    var splitter = new THREE.Mesh(box(THREE, d.wid * 0.92, 0.05, 0.16), darkMat);
    splitter.position.set(0, 0.16, d.len / 2 - 0.02); extras.add(splitter);
    extras.children.forEach(function (m) { m.castShadow = true; });
    group.add(extras);

    /* 브레이크등 / 헤드라이트 (단일 메시 2개) */
    var tail = new THREE.Mesh(box(THREE, d.wid * 0.8, 0.085, 0.06), tailMat);
    tail.position.set(0, d.belt * 0.80, -d.len / 2 - 0.035);
    group.add(tail);
    var head = new THREE.Mesh(box(THREE, d.wid * 0.74, 0.075, 0.06), headMat);
    head.position.set(0, d.hoodH * 0.80, d.len / 2 + 0.005);
    group.add(head);

    var tb = def.trackWidth || d.wid * 0.86;
    var wb = def.cgFront + def.cgRear;
    var frontZ = def.cgFront, rearZ = -def.cgRear;
    var wr = d.wheelR || def.wheelRadius;
    var wx = d.wid / 2 - 0.085;
    var wheelLocal = [
      { x: wx, y: wr, z: frontZ, steer: true, front: true },
      { x: -wx, y: wr, z: frontZ, steer: true, front: true },
      { x: wx, y: wr, z: rearZ, steer: false, front: false },
      { x: -wx, y: wr, z: rearZ, steer: false, front: false }
    ];

    /* 원거리 LOD: 단일 박스 메시 */
    var farMat = new THREE.MeshStandardMaterial({ color: colorHex || def.colors[0], metalness: 0.4, roughness: 0.5 });
    var far = new THREE.Mesh(box(THREE, d.wid, d.hei * 0.82, d.len), farMat);
    far.position.y = d.hei * 0.45;
    var lod = new THREE.LOD();
    lod.addLevel(group, 0);
    lod.addLevel(far, 85);

    return {
      lod: lod, group: group, bodyMat: bodyMat, farMat: farMat, glassMat: glassMat,
      tailMat: tailMat, headMat: headMat, dims: d, wheelLocal: wheelLocal,
      wheelRadius: wr, wheelBase: wb
    };
  }

  /* LOD 자원 해제 */
  function disposeCar(car) {
    if (!car) return;
    car.lod.traverse(function (o) {
      if (o.isMesh) {
        /* 지오메트리는 차량 id 캐시 공용이므로 dispose 하지 않음(재사용) */
        if (o.material && o.material !== car.bodyMat && o.material !== car.farMat && o.material !== car.glassMat && o.material !== car.tailMat && o.material !== car.headMat) {
          /* darkMat 등 내부 재질은 캐시하지 않았으므로 해제 */
          if (o.material.__shared !== true) o.material.dispose();
        }
      }
    });
  }
  function clearGeoCache() {
    for (var k in _geoCache) { try { _geoCache[k].dispose(); } catch (e) {} }
    _geoCache = {};
  }

  return { DEFS: DEFS, get: get, physicsSpec: physicsSpec, buildCar: buildCar, disposeCar: disposeCar, clearGeoCache: clearGeoCache };
});
