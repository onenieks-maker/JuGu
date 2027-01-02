/* =====================================================================
 * HEROES: RISE OF LEGENDS — BATTLE 3D (Three.js 실시간 3D 전투 렌더러)
 * 2.5D 논리 좌표(x, depth, z)를 그대로 3D 월드로 사상하여
 * 영웅·적·보스·투사체·장판·이펙트·파티클·데미지 숫자를 렌더링.
 * WebGL/THREE 미지원 시 available()=false → 기존 2D 캔버스 폴백.
 * ===================================================================== */
(function (global) {
  'use strict';

  const T = global.THREE;
  const H3 = global.Hero3D;
  const UNIT = 100;       // 논리 px → 3D unit
  const DEPTH_Z = 7.2;    // depth 0..1 → z 범위

  const S = {
    supported: false, inited: false, active: false, renderer: null, scene: null, camera: null,
    canvas: null, dmgLayer: null, dmgPool: [], dmgIdx: 0,
    heroRig: null, heroId: null, enemyRigs: new Map(), botRigs: new Map(),
    projMeshes: new Map(), areaMeshes: new Map(), fxObjs: new Map(), fxSeq: 0,
    keyLight: null, rimLight: null, heroLight: null, hemi: null, skyMats: null, themeId: 0, ground: null, skyline: null, moon: null,
    particles: null, pGeo: null, pPos: null, pCol: null, pMax: 500,
    cam: { x: 0, y: 4.2, z: 8, lx: 2, ly: 1.3, lz: 0, fov: 48, mode: 'normal', init: false, dyn: 0, view: 'wide', pulse: 0 },
    W: 1, H: 1, dpr: 1, quality: 'high', time: 0, lastInfo: {},
    hulkStepT: 0, hulkDust: [], extraShake: 0, shadowsOn: true,
    texCache: {}, matBasic: {},
    ultChargeFx: null, charges: [],
    // v4.0: 품질 자동 조정 · 지오메트리 캐시 · 오브젝트 풀링 · 적 텔레그래프
    userQuality: 'high', qualityEff: 'high', lowEnd: false, autoLevel: 0, autoAdjusted: false, autoReason: '',
    fillLight: null, heroRimLight: null, groundBounce: null, envMap: null,
    geo: {}, enemyRigPool: {}, projPool: {}, teleMeshes: new Map(), teleMat: null, coopMesh: null,
    perf: { frames: 0, acc: 0, badStreak: 0, goodStreak: 0, lastCheck: 0, fps: 60 },
    stats: { frames: 0, fxPeak: 0, lastMode: 'normal', hulkRendered: false, hulkHeightRatio: 0, heroMeshes: 0, motions: {}, pools: { enemyReused: 0, projReused: 0 }, bossMeshes: {}, bossFeatures: {}, bossIntro: false, ultProfiles: {}, lastUltProfile: '', afterimages: 0, smoke: 0, themeProps: 0, themeBatches: 0, skyInstanced: 0 },
    // [REBORN MAX] 잔상·연기 풀 · 테마 구조물
    ghostPool: [], smokePool: [], themeProps: null, themePropKey: 0, farSky: null, farSkyMat: null, ghostT: 0, ghostIdx: 0, smokeIdx: 0,
    // [2027-01-01] 아크 검기 트레일 · 화염 버스트 풀 · 대기 먼지 · 지평선 역광 · 백라이트
    arcPool: [], flamePool: [], arcIdx: 0, flameIdx: 0, motes: null, horizonGlow: null, backLight: null, _arcPrev: null, _ultArcRef: null
  }; ;

  /* ---- [v4.1] GSAP CINEMATICS · HIT DEBRIS · SHOCKWAVE · FREEZE GUARD STATE ---- */
  S.cine = { v: { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 0, roll: 0, amt: 0 }, mode: '' };
  S.gsapState = { loaded: !!(global.gsap), ultTl: null, bossTl: null, finalTl: null, lightTl: null, baseLights: null };
  S.shockwaves = []; S.debrisPool = []; S.hitLights = []; S.hitLightIdx = 0; S.hitThrottle = 0;
  S.p2 = { max: 640, list: [], geo: null, pos: null, col: null, points: null };
  S.glbReq = {}; S.contextLost = false; S.contextRestored = 0;
  S.stats.cinematics = 0; S.stats.shockwaves = 0; S.stats.hitDebris = 0; S.stats.hitLights = 0; S.stats.finalEvents = 0;
  S.stats.heroAnims = {}; S.stats.glbRigs = 0; S.stats.gsapTweens = 0; S.stats.globalEvents = 0; S.stats.lastFinalEvent = '';
  // [v7.1 IMPACT & CINEMATIC 2.0] 타격 반동 카메라 킥 · 접지 그림자 · 대기 미스트 · 바닥 발광
  S.kick = 0; S.contact = null; S.mists = null; S.gmat = null; S.mistGroup = null;
  S.stats.impactKicks = 0; S.stats.ultBeats = 0; S.stats.contactShadows = 0;
  // [v7.5] 프레임 루프 할당 0 — 재사용 스크래치(시야 세트·애니 상태 객체·데미지 좌표 벡터·열기 객체·카메라 프로파일 캐시)
  S._seenE = new Set(); S._seenBot = new Set(); S._seenP = new Set(); S._seenA = new Set(); S._seenF = new Set(); S._seenT = new Set();
  S._scratch = { heat: { heat: 0, lead: 0 }, dmgVec: T ? new T.Vector3() : null, profCache: {}, profKey: '' };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function rnd(n) { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function wx(x) { return x / UNIT; }
  function wz(depth) { return (depth - 0.52) * DEPTH_Z; }
  function wy(z) { return (z || 0) / UNIT; }

  /* ---------------- 텍스처 ---------------- */
  function canvasTex(key, w, h, draw, opts) {
    if (S.texCache[key]) return S.texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const t = new T.CanvasTexture(c);
    if (opts && opts.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
    if (opts && opts.srgb !== false) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    S.texCache[key] = t;
    return t;
  }
  /* =================================================================
   * [2027-01-01 투기장 바닥 PBR] 석재 판석 + 모래 먼지 + 균열 — 알베도/러프니스/범프 3장
   *  · 테마 색을 곱해 쓰는 중성 회색 판석이라 6개 챕터 색감을 그대로 따라간다.
   *  · 전부 절차적 Canvas(1회 생성 · 캐시) — 파일 추가 0.
   * ================================================================= */
  const GFLOOR_REPEAT = [26, 3];
  function _gRnd(seed) { let s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function groundTex() {
    return canvasTex('ground_v2', 512, 512, function (c, w, h) {
      const rnd = _gRnd(20270101);
      c.fillStyle = '#23252b'; c.fillRect(0, 0, w, h);           /* 줄눈(이음매) */
      const rows = 4, cols = 4, rh = h / rows, cw = w / cols;
      /* 판석 — 행마다 반 판씩 엇박자 */
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let k = -1; k < cols; k++) {
          const x = k * cw + off, y = r * rh;
          const tone = 0.84 + rnd() * 0.34;
          const rr = Math.round(112 * tone), gg = Math.round(114 * tone), bb = Math.round(120 * tone + (rnd() - 0.5) * 10);
          const lg = c.createLinearGradient(x, y, x + cw, y + rh);
          lg.addColorStop(0, 'rgb(' + Math.min(255, rr + 14) + ',' + Math.min(255, gg + 14) + ',' + Math.min(255, bb + 15) + ')');
          lg.addColorStop(0.55, 'rgb(' + rr + ',' + gg + ',' + bb + ')');
          lg.addColorStop(1, 'rgb(' + (rr - 14) + ',' + (gg - 14) + ',' + (bb - 12) + ')');
          c.fillStyle = lg; c.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          /* 모서리 베벨 */
          c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(x + 2, y + 2, cw - 4, 2); c.fillRect(x + 2, y + 2, 2, rh - 4);
          c.fillStyle = 'rgba(0,0,0,0.30)'; c.fillRect(x + 2, y + rh - 4, cw - 4, 2); c.fillRect(x + cw - 4, y + 2, 2, rh - 4);
          /* 판석 내부 미세 염록 */
          for (let m = 0; m < 26; m++) {
            c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + (rnd() * 0.06).toFixed(3) + ')' : 'rgba(0,0,0,' + (rnd() * 0.08).toFixed(3) + ')';
            c.fillRect(x + 4 + rnd() * (cw - 8), y + 4 + rnd() * (rh - 8), 2 + rnd() * 10, 1 + rnd() * 3);
          }
        }
      }
      /* 모래 바람이 쏠린 자리 — 따뜻한 모래 먼지 포근 */
      for (let i = 0; i < 26; i++) {
        const sx = rnd() * w, sy = rnd() * h, rx = 26 + rnd() * 90, ry = 14 + rnd() * 46;
        c.save(); c.translate(sx, sy); c.scale(rx, ry);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        const al = 0.10 + rnd() * 0.20;
        g.addColorStop(0, 'rgba(206,184,142,' + al.toFixed(3) + ')'); g.addColorStop(0.55, 'rgba(196,172,130,' + (al * 0.5).toFixed(3) + ')'); g.addColorStop(1, 'rgba(190,164,122,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore();
      }
      /* 균열 — 판석을 가로지르는 가는 금 */
      for (let i = 0; i < 16; i++) {
        c.strokeStyle = 'rgba(8,8,10,' + (0.30 + rnd() * 0.35).toFixed(3) + ')'; c.lineWidth = 0.8 + rnd() * 1.4;
        let px = rnd() * w, py = rnd() * h; c.beginPath(); c.moveTo(px, py);
        for (let q = 0; q < 5; q++) { px += (rnd() - 0.5) * 46; py += (rnd() - 0.5) * 46; c.lineTo(px, py); }
        c.stroke();
      }
      /* 휙 긁힌 흠집 · 발자국 먼지 */
      for (let i = 0; i < 70; i++) {
        c.strokeStyle = 'rgba(255,255,255,' + (0.04 + rnd() * 0.10).toFixed(3) + ')'; c.lineWidth = 0.6 + rnd() * 1.0;
        const x0 = rnd() * w, y0 = rnd() * h, a = rnd() * 6.28, l = 8 + rnd() * 34;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); c.stroke();
      }
      /* 모래 알갱이 · 자갈 */
      for (let i = 0; i < 1500; i++) {
        c.fillStyle = rnd() > 0.45 ? 'rgba(224,206,170,' + (0.10 + rnd() * 0.22).toFixed(3) + ')' : 'rgba(0,0,0,' + (0.06 + rnd() * 0.14).toFixed(3) + ')';
        c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      for (let i = 0; i < 120; i++) {
        const px = rnd() * w, py = rnd() * h, pr = 1 + rnd() * 2.4;
        c.fillStyle = 'rgba(30,30,34,0.45)'; c.beginPath(); c.arc(px, py + 0.8, pr, 0, 6.3); c.fill();
        c.fillStyle = 'rgba(170,168,160,0.55)'; c.beginPath(); c.arc(px, py, pr * 0.8, 0, 6.3); c.fill();
      }
    }, { repeat: GFLOOR_REPEAT });
  }
  function groundRoughTex() {
    /* 러프니스 — 젖은 듯 광택 있는 마모 구역(어두움)과 거친 줄눈·모래(밝음) */
    return canvasTex('ground_rough_v2', 256, 256, function (c, w, h) {
      const rnd = _gRnd(77);
      c.fillStyle = '#8c8c8c'; c.fillRect(0, 0, w, h);
      const rows = 4, cols = 4, rh = h / rows, cw = w / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let k = -1; k < cols; k++) {
          const x = k * cw + off, y = r * rh, v = Math.round(88 + rnd() * 78);
          c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; c.fillRect(x + 1, y + 1, cw - 2, rh - 2);
        }
      }
      c.strokeStyle = 'rgba(240,240,240,0.95)'; c.lineWidth = 2;           /* 줄눈 = 매우 거침 */
      for (let r = 0; r <= rows; r++) { c.beginPath(); c.moveTo(0, r * rh); c.lineTo(w, r * rh); c.stroke(); }
      for (let r = 0; r < rows; r++) { const off = (r % 2) * (cw * 0.5); for (let k = 0; k <= cols; k++) { const x = (k * cw + off) % w; c.beginPath(); c.moveTo(x, r * rh); c.lineTo(x, (r + 1) * rh); c.stroke(); } }
      for (let i = 0; i < 14; i++) {   /* 모래 쏠림 = 거침 */
        const sx = rnd() * w, sy = rnd() * h, rx = 14 + rnd() * 42, ry = 8 + rnd() * 22;
        c.save(); c.translate(sx, sy); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(244,244,244,0.62)'); g.addColorStop(0.6, 'rgba(236,236,236,0.3)'); g.addColorStop(1, 'rgba(230,230,230,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore();
      }
      for (let i = 0; i < 12; i++) {   /* 닳아 반질반질한 구역 */
        const sx = rnd() * w, sy = rnd() * h, rx = 18 + rnd() * 46, ry = 10 + rnd() * 26;
        c.save(); c.translate(sx, sy); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(40,40,40,0.55)'); g.addColorStop(0.6, 'rgba(60,60,60,0.25)'); g.addColorStop(1, 'rgba(70,70,70,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore();
      }
      for (let i = 0; i < 4200; i++) { c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; c.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
    }, { repeat: GFLOOR_REPEAT, srgb: false });
  }
  function groundBumpTex() {
    /* 범프 — 판석 요철 + 줄눈 홈 + 모래 알갱이 */
    return canvasTex('ground_bump_v2', 256, 256, function (c, w, h) {
      const rnd = _gRnd(131);
      c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, w, h);
      const rows = 4, cols = 4, rh = h / rows, cw = w / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let k = -1; k < cols; k++) {
          const x = k * cw + off, y = r * rh, v = Math.round(120 + rnd() * 44);
          c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; c.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 2, y + 2, cw - 4, 2);
          c.fillStyle = 'rgba(0,0,0,0.30)'; c.fillRect(x + 2, y + rh - 4, cw - 4, 2);
        }
      }
      c.strokeStyle = '#1c1c1c'; c.lineWidth = 3;                          /* 줄눈 홈 */
      for (let r = 0; r <= rows; r++) { c.beginPath(); c.moveTo(0, r * rh); c.lineTo(w, r * rh); c.stroke(); }
      for (let r = 0; r < rows; r++) { const off = (r % 2) * (cw * 0.5); for (let k = 0; k <= cols; k++) { const x = (k * cw + off) % w; c.beginPath(); c.moveTo(x, r * rh); c.lineTo(x, (r + 1) * rh); c.stroke(); } }
      for (let i = 0; i < 6000; i++) {
        const v = rnd() > 0.5 ? 255 : 0, a = 0.04 + rnd() * 0.14;
        c.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + a.toFixed(3) + ')'; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      for (let i = 0; i < 160; i++) {   /* 모래 알갱이 돌기 */
        c.fillStyle = 'rgba(210,210,210,0.5)'; c.beginPath(); c.arc(rnd() * w, rnd() * h, 1 + rnd() * 1.6, 0, 6.3); c.fill();
      }
    }, { repeat: GFLOOR_REPEAT, srgb: false });
  }
  /* [2027-01-01] 아크 검기 트레일 텍스처 — 부채꼴 크레센트(꼬리→머리로 밝아지는 그라데이션) */
  function slashArcTex() {
    return canvasTex('slasharc_v2', 128, 128, function (c, w, h) {
      const cx = w / 2, cy = h / 2, R = 52;
      for (let pass = 0; pass < 3; pass++) {
        const lw = [15, 7.5, 3][pass], alphaK = [0.32, 0.62, 1.0][pass];
        c.lineCap = 'round';
        for (let k = 0; k < 56; k++) {
          const a0 = -1.10 + (k / 56) * 2.20, a1 = -1.10 + ((k + 1.5) / 56) * 2.20;
          const al = Math.pow(k / 56, 1.7) * alphaK;
          c.strokeStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')';
          c.lineWidth = lw;
          c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
        }
      }
      /* 내부 잔상 번짐(해일 느낌) */
      const g = c.createRadialGradient(cx, cy, R - 26, cx, cy, R + 10);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.78, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R + 12, 0, Math.PI * 2); c.fill();
    }, { srgb: true });
  }
  /* [2027-01-01] 화염·불꽃 스파크 텍스처 — 위로 피어오르는 불꽃 혀 */
  function flameTex() {
    return canvasTex('flame_v1', 64, 64, function (c, w, h) {
      const g = c.createRadialGradient(32, 36, 1, 32, 34, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.24, 'rgba(255,240,210,0.86)'); g.addColorStop(0.55, 'rgba(255,190,110,0.40)'); g.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const g2 = c.createRadialGradient(32, 20, 1, 32, 20, 22);
      g2.addColorStop(0, 'rgba(255,255,240,0.72)'); g2.addColorStop(1, 'rgba(255,170,60,0)');
      c.fillStyle = g2; c.beginPath(); c.ellipse(32, 20, 12, 20, 0, 0, Math.PI * 2); c.fill();
    }, { srgb: true });
  }
  function windowTex(variant) {
    // [v7.4] 도시 빌딩 창문 텍스처 — 층간 띠·기둥 라인·창틀·켜진 창 비율(변형 3종)로 윤곽이 또렷한 고해상도(128×256)
    return canvasTex('win' + variant + '_v74', 128, 256, function (c, w, h) {
      const base = variant === 1 ? '#101a33' : variant === 2 ? '#161d3a' : '#0c1326';
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, base); g.addColorStop(0.55, base); g.addColorStop(1, '#060a16');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(150,200,255,0.16)';
      for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 2);
      c.fillStyle = 'rgba(120,170,240,0.10)';
      for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 2, h);
      const litP = variant === 1 ? 0.52 : variant === 2 ? 0.44 : 0.4;
      for (let y = 5; y < h - 6; y += 16) {
        for (let x = 5; x < w - 6; x += 12) {
          const on = Math.random() < litP;
          c.fillStyle = 'rgba(3,6,14,0.9)'; c.fillRect(x - 1, y - 1, 10, 10);
          if (on) {
            const roll = Math.random();
            let col;
            if (variant === 2) col = roll < 0.55 ? 'rgba(150,215,255,0.98)' : roll < 0.8 ? 'rgba(255,220,150,0.98)' : 'rgba(190,240,255,0.9)';
            else col = roll < 0.15 ? 'rgba(255,120,90,0.95)' : roll < 0.82 ? 'rgba(255,210,130,0.98)' : 'rgba(255,240,200,0.98)';
            c.fillStyle = col; c.fillRect(x, y, 8, 8);
            c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, y, 8, 3);
          } else {
            c.fillStyle = 'rgba(44,66,110,0.55)'; c.fillRect(x, y, 8, 8);
            c.fillStyle = 'rgba(90,140,210,0.18)'; c.fillRect(x, y, 8, 2);
          }
        }
      }
      c.fillStyle = 'rgba(190,225,255,0.22)'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 4, w, 4);
    }, { repeat: [1, 1] });
  }
  /* =================================================================
   * [v7.4] 3D CITY BATTLEFIELD — 도시 고층 빌딩·창문 불빛·스카이라인·구조물 윤곽
   *  - 중경 빌딩 90채(창문 텍스처 3변형) + 세로 모서리 윤곽·옥상 슬래브·층간 띠
   *  - 옥상 구조물(안테나·적색 경고등·옥탑·물탱크) · 네온 간판 3색 · 가로동 · 원경 2·3차 스카이라인 + 도시 야광 안개
   *  - 전부 GPU 인스턴싱(드로우콜 최소) · 공유 지오메트리 · 테마(applyTheme)에 맞춰 색 동기화
   * ================================================================= */
  function buildCity() {
    const sky = new T.Group(); sky.name = 'city'; S.scene.add(sky); S.skyline = sky;
    const mats = [
      new T.MeshStandardMaterial({ map: windowTex(0), emissiveMap: windowTex(0), emissive: new T.Color(0xffc080), emissiveIntensity: 1.05, roughness: 0.68, metalness: 0.3 }),
      new T.MeshStandardMaterial({ map: windowTex(1), emissiveMap: windowTex(1), emissive: new T.Color(0xffb070), emissiveIntensity: 1.1, roughness: 0.68, metalness: 0.3 }),
      new T.MeshStandardMaterial({ map: windowTex(2), emissiveMap: windowTex(2), emissive: new T.Color(0x88c8ff), emissiveIntensity: 1.0, roughness: 0.68, metalness: 0.3 })
    ];
    S.skyMats = mats;
    const dummy = new T.Object3D();
    const boxG = new T.BoxGeometry(1, 1, 1); boxG.__sharedSky = true;
    const cylG = new T.CylinderGeometry(0.5, 0.5, 1, 10); cylG.__sharedSky = true;
    const stat = { buildings: 0, edges: 0, signs: 0, ledges: 0, rooftops: 0, lamps: 0, beacons: 0, layers: 0 };
    try {
      /* ---- 1) 중경 빌딩 3배치 × 30채 ------- */
      const per = 30, X0 = -18, STEP = 0.82;
      const BLD = [];
      for (let batch = 0; batch < 3; batch++) {
        const im = new T.InstancedMesh(boxG, mats[batch], per);
        im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
        for (let j = 0; j < per; j++) {
          const i = batch * per + j;
          const hgt = 3.0 + rnd(i * 3.7 + 1) * 7.2 + (i % 6 === 0 ? 3.2 : 0);
          const bw = 1.15 + rnd(i * 1.9 + 5) * 1.5;
          const bz = -12.5 - rnd(i * 4.1 + 2) * 7.5;
          const bx = X0 + i * STEP + rnd(i * 2.3 + 9) * 0.34;
          dummy.position.set(bx, hgt / 2 - 0.05, bz);
          dummy.scale.set(bw, hgt, 1.5); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
          im.setMatrixAt(j, dummy.matrix);
          BLD.push({ x: bx, z: bz, w: bw, h: hgt, d: 1.5, i: i });
        }
        im.instanceMatrix.needsUpdate = true; sky.add(im);
      }
      stat.buildings = BLD.length; S.stats.skyInstanced = 3;

      /* ---- 2) 구조물 윤곽(모서리·옥상 슬래브·층간 띠) ------- */
      const edgeMat = new T.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.62, toneMapped: false, fog: true }); edgeMat.__city = true;
      const edgeMat2 = new T.MeshBasicMaterial({ color: 0xdfeeff, transparent: true, opacity: 0.34, toneMapped: false, fog: true }); edgeMat2.__city = true;
      S.cityEdgeMat = edgeMat; S.cityEdgeMat2 = edgeMat2;
      const edgeList = [];
      BLD.forEach(function (b) {
        edgeList.push([b.x - b.w / 2, b.h / 2, b.z + b.d / 2 + 0.02, 0.055, b.h, 0.055]);
        edgeList.push([b.x + b.w / 2, b.h / 2, b.z + b.d / 2 + 0.02, 0.055, b.h, 0.055]);
        edgeList.push([b.x, b.h + 0.05, b.z, b.w * 1.06, 0.1, b.d * 1.06]);
      });
      const edgeIM = new T.InstancedMesh(boxG, edgeMat, edgeList.length);
      edgeIM.frustumCulled = false; edgeIM.castShadow = false; edgeIM.receiveShadow = false;
      edgeList.forEach(function (e, k) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); edgeIM.setMatrixAt(k, dummy.matrix); });
      edgeIM.instanceMatrix.needsUpdate = true; sky.add(edgeIM);
      stat.edges = edgeList.length;
      const ledgeList = [];
      BLD.forEach(function (b) {
        for (let y = 0.9; y < b.h - 0.4; y += 0.95) ledgeList.push([b.x, y, b.z + b.d / 2 + 0.02, b.w * 1.02, 0.05, 0.045]);
      });
      const ledgeIM = new T.InstancedMesh(boxG, edgeMat2, ledgeList.length); ledgeIM.frustumCulled = false;
      ledgeList.forEach(function (e, k) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); ledgeIM.setMatrixAt(k, dummy.matrix); });
      ledgeIM.instanceMatrix.needsUpdate = true; sky.add(ledgeIM);
      stat.ledges = ledgeList.length;

      /* ---- 3) 옥상 구조물 — 안테나·경고등·옥탑·물탱크 ------- */
      const roofList = [], beaconList = [], tankList = [];
      BLD.forEach(function (b, k) {
        if (k % 3 === 0) {
          const ah = 0.7 + rnd(k * 2.7 + 3) * 1.5, ax = b.x + (rnd(k * 1.3 + 2) - 0.5) * b.w * 0.5;
          roofList.push([ax, b.h + ah / 2 + 0.1, b.z, 0.05, ah, 0.05]);
          beaconList.push([ax, b.h + ah + 0.2, b.z, 0.11, 0.11, 0.11]);
        }
        if (k % 4 === 1) {
          roofList.push([b.x - b.w * 0.22, b.h + 0.32, b.z + 0.1, b.w * 0.3, 0.5, 0.7]);
          tankList.push([b.x + b.w * 0.24, b.h + 0.42, b.z - 0.15, 0.42, 0.6, 0.42]);
        }
      });
      if (roofList.length) {
        const roofMat = new T.MeshStandardMaterial({ color: 0x233252, roughness: 0.7, metalness: 0.45 }); roofMat.__city = true;
        const roofIM = new T.InstancedMesh(boxG, roofMat, roofList.length); roofIM.frustumCulled = false;
        roofList.forEach(function (e, k2) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); roofIM.setMatrixAt(k2, dummy.matrix); });
        roofIM.instanceMatrix.needsUpdate = true; sky.add(roofIM);
        stat.rooftops += roofList.length;
      }
      if (tankList.length) {
        const tankMat = new T.MeshStandardMaterial({ color: 0x3a4a6b, roughness: 0.5, metalness: 0.6 }); tankMat.__city = true;
        const tankIM = new T.InstancedMesh(cylG, tankMat, tankList.length); tankIM.frustumCulled = false;
        tankList.forEach(function (e, k2) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); tankIM.setMatrixAt(k2, dummy.matrix); });
        tankIM.instanceMatrix.needsUpdate = true; sky.add(tankIM);
      }
      if (beaconList.length) {
        const bMat = new T.MeshBasicMaterial({ color: 0xff4d5e, toneMapped: false, fog: false }); bMat.__city = true;
        const bIM = new T.InstancedMesh(boxG, bMat, beaconList.length); bIM.frustumCulled = false;
        beaconList.forEach(function (e, k2) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); bIM.setMatrixAt(k2, dummy.matrix); });
        bIM.instanceMatrix.needsUpdate = true; sky.add(bIM);
        S.cityBeacons = bIM; S.cityBeaconsMat = bMat;
        stat.beacons = beaconList.length;
      }

      /* ---- 4) 네온 간판/빌보드 3색 ------- */
      const signCols = [0x45e3ff, 0xff5ccf, 0xffc24d];
      const signMats = signCols.map(function (c) { const m = new T.MeshBasicMaterial({ color: c, toneMapped: false, fog: true, transparent: true, opacity: 0.95 }); m.__city = true; return m; });
      S.citySignMats = signMats;
      const signLists = [[], [], []];
      BLD.forEach(function (b, k) {
        if (k % 5 !== 0) return;
        const si = Math.floor((k / 5)) % 3;
        const sw = 0.5 + rnd(k * 1.7 + 4) * 0.9, sh = 0.22 + rnd(k * 2.1 + 4) * 0.34;
        const sy = Math.min(b.h - 0.5, 1.1 + rnd(k * 3.1 + 8) * Math.max(0.4, b.h - 1.2));
        const sx = b.x + (rnd(k * 1.1 + 6) - 0.5) * Math.max(0, b.w - sw) * 0.7;
        signLists[si].push([sx, sy, b.z + b.d / 2 + 0.05, sw, sh, 0.05]);
        if (k % 10 === 0) signLists[(si + 1) % 3].push([b.x - b.w / 2 + 0.25, sy - 0.2, b.z + b.d / 2 + 0.06, 0.1, 0.9, 0.05]);
      });
      signLists.forEach(function (list, si) {
        if (!list.length) return;
        const im = new T.InstancedMesh(boxG, signMats[si], list.length); im.frustumCulled = false;
        list.forEach(function (e, k2) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); im.setMatrixAt(k2, dummy.matrix); });
        im.instanceMatrix.needsUpdate = true; sky.add(im);
        stat.signs += list.length;
      });

      /* ---- 5) 가로등 + 램프 불빛 ------- */
      const lampList = [], lampLightList = [];
      for (let x = -14; x < 56; x += 2.4) {
        lampList.push([x, 0.85, -5.0, 0.06, 1.7, 0.06]);
        lampList.push([x, 1.72, -4.78, 0.06, 0.06, 0.5]);
        lampLightList.push([x, 1.68, -4.54, 0.2, 0.08, 0.2]);
      }
      const lampMat = new T.MeshStandardMaterial({ color: 0x33405c, roughness: 0.5, metalness: 0.6 }); lampMat.__city = true;
      const lampIM = new T.InstancedMesh(boxG, lampMat, lampList.length); lampIM.frustumCulled = false;
      lampList.forEach(function (e, k2) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); lampIM.setMatrixAt(k2, dummy.matrix); });
      lampIM.instanceMatrix.needsUpdate = true; sky.add(lampIM);
      const lampGlowMat = new T.MeshBasicMaterial({ color: 0xffd88a, toneMapped: false, fog: false }); lampGlowMat.__city = true;
      const lampGlowIM = new T.InstancedMesh(boxG, lampGlowMat, lampLightList.length); lampGlowIM.frustumCulled = false;
      lampLightList.forEach(function (e, k2) { dummy.position.set(e[0], e[1], e[2]); dummy.scale.set(e[3], e[4], e[5]); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); lampGlowIM.setMatrixAt(k2, dummy.matrix); });
      lampGlowIM.instanceMatrix.needsUpdate = true; sky.add(lampGlowIM);
      stat.lamps = lampLightList.length;

      /* ---- 6) 원경 2·3차 스카이라인 + 도시 야광 안개 ------- */
      const farMat = new T.MeshBasicMaterial({ color: 0x0a1122, fog: true }); farMat.__fx = true;
      const FAR_N = 44;
      const far = new T.InstancedMesh(boxG, farMat, FAR_N); far.castShadow = false; far.receiveShadow = false; far.frustumCulled = false;
      for (let i = 0; i < FAR_N; i++) {
        const hgt = 5.5 + rnd(i * 5.3 + 7) * 10.5 + (i % 5 === 0 ? 5 : 0);
        const bw = 2.4 + rnd(i * 2.9 + 3) * 3.4;
        dummy.position.set(-24 + i * 2.0 + rnd(i * 3.1 + 4) * 1.6, hgt / 2 - 0.2, -25 - rnd(i * 4.7 + 6) * 8.5);
        dummy.scale.set(bw, hgt, 2.2); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        far.setMatrixAt(i, dummy.matrix);
      }
      far.instanceMatrix.needsUpdate = true; sky.add(far); S.farSky = far; S.farSkyMat = farMat;
      const ultraMat = new T.MeshBasicMaterial({ color: 0x101a33, fog: false, transparent: true, opacity: 0.82 }); ultraMat.__city = true;
      const ULTRA_N = 36;
      const ultra = new T.InstancedMesh(boxG, ultraMat, ULTRA_N); ultra.frustumCulled = false;
      for (let i = 0; i < ULTRA_N; i++) {
        const hgt = 9 + rnd(i * 6.1 + 11) * 16 + (i % 4 === 0 ? 7 : 0);
        const bw = 3.2 + rnd(i * 3.3 + 5) * 4.5;
        dummy.position.set(-34 + i * 2.6 + rnd(i * 2.7 + 8) * 2, hgt / 2 - 0.4, -42 - rnd(i * 5.1 + 3) * 6);
        dummy.scale.set(bw, hgt, 2.6); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        ultra.setMatrixAt(i, dummy.matrix);
      }
      ultra.instanceMatrix.needsUpdate = true; sky.add(ultra); S.ultraSky = ultra; S.ultraSkyMat = ultraMat;
      const hazeMat = new T.MeshBasicMaterial({ color: 0x2a4a7a, transparent: true, opacity: 0.22, depthWrite: false, fog: false, side: T.DoubleSide }); hazeMat.__city = true;
      const haze = new T.Mesh(new T.PlaneGeometry(130, 5.5), hazeMat); haze.position.set(24, 1.9, -14); haze.renderOrder = 1; sky.add(haze);
      S.cityHazeMat = hazeMat;
      stat.layers = 5;
      S.stats.city = stat;
      S.stats.cityVersion = 'v7.4';
    } catch (e) {
      for (let i = 0; i < 60; i++) {
        const hgt = 2.6 + rnd(i * 3.7 + 1) * 5.2;
        const bw = 1.2 + rnd(i * 1.9 + 5) * 1.6;
        const b = new T.Mesh(new T.BoxGeometry(bw, hgt, 1.4), mats[i % 3]);
        b.position.set(-12 + i * 1.1 + rnd(i * 2.3 + 9) * 0.5, hgt / 2 - 0.1, -13 - rnd(i * 4.1 + 2) * 8);
        b.castShadow = false; b.receiveShadow = false;
        sky.add(b);
      }
    }
  }
  function runeTex() {
    return canvasTex('rune', 256, 256, function (c, w, h) {
      c.clearRect(0, 0, w, h);
      c.translate(w / 2, h / 2);
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 4;
      c.beginPath(); c.arc(0, 0, 116, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 92, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, 62, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        c.beginPath(); c.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); c.lineTo(Math.cos(a) * 116, Math.sin(a) * 116); c.stroke();
        c.beginPath(); c.arc(Math.cos(a) * 104, Math.sin(a) * 104, 8, 0, Math.PI * 2); c.stroke();
      }
      c.beginPath(); c.moveTo(0, -62); c.lineTo(54, 31); c.lineTo(-54, 31); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(0, 62); c.lineTo(-54, -31); c.lineTo(54, -31); c.closePath(); c.stroke();
    }, { srgb: false });
  }
  function crackTex() {
    return canvasTex('cracks', 256, 256, function (c, w, h) {
      c.clearRect(0, 0, w, h); c.translate(w / 2, h / 2);
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
        let x = 0, y = 0, len = 0; c.lineWidth = 3 + Math.random() * 3;
        c.beginPath(); c.moveTo(0, 0);
        while (len < 110 + Math.random() * 16) {
          const step = 12 + Math.random() * 14; x += Math.cos(a + (Math.random() - 0.5) * 0.7) * step; y += Math.sin(a + (Math.random() - 0.5) * 0.7) * step; len += step;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(0, 0, 34, 0, Math.PI * 2); c.fill();
    }, { srgb: false });
  }

  /* ---------------- 기본 오브젝트 ---------------- */
  function fxMat(color, opacity, additive) {
    return new T.MeshBasicMaterial({
      color: new T.Color(color || '#ffffff'), transparent: true, opacity: opacity == null ? 1 : opacity,
      depthWrite: false, side: T.DoubleSide, blending: additive ? T.AdditiveBlending : T.NormalBlending
    });
  }
  // v4.0: 공통 지오메트리 재사용 — 이펙트/장판/링이 프레임마다 새 지오메트리를 만들지 않는다.
  function fxGeo(name) {
    if (S.geo[name]) return S.geo[name];
    let g;
    if (name === 'ring') g = new T.RingGeometry(0.82, 1, 48);
    else if (name === 'disc') g = new T.CircleGeometry(0.5, 32);
    else if (name === 'sph') g = new T.SphereGeometry(0.5, 14, 10);
    else if (name === 'plane') g = new T.PlaneGeometry(1, 1);
    else if (name === 'box') g = new T.BoxGeometry(1, 1, 1);
    else if (name === 'octa') g = new T.OctahedronGeometry(0.5, 0);
    else if (name === 'cyl') g = new T.CylinderGeometry(0.5, 0.5, 1, 16, 1, true);
    else if (name === 'tor') g = new T.TorusGeometry(0.5, 0.1, 8, 28);
    else g = new T.BoxGeometry(1, 1, 1);
    S.geo[name] = g; (S._sharedGeo || (S._sharedGeo = new Set())).add(g); return g;
  }
  // [FREEZE FIX] 이펙트/투사체별로 새로 만든 지오메트리에 __fxGeo 표시 → 제거 시 GPU 버퍼 해제
  function markFxGeo(root) {
    try {
      if (!S._sharedGeo) S._sharedGeo = new Set();
      if (S.pGeo) S._sharedGeo.add(S.pGeo);
      if (S.p2 && S.p2.geo) S._sharedGeo.add(S.p2.geo);
      root && root.traverse && root.traverse(function (n) {
        if (n.isMesh && n.geometry && !S._sharedGeo.has(n.geometry)) n.geometry.__fxGeo = true;
      });
    } catch (e) {}
  }
  function flatRing(color, opacity, additive) {
    const m = new T.Mesh(fxGeo('ring'), fxMat(color, opacity, additive !== false));
    m.rotation.x = -Math.PI / 2; return m;
  }
  function flatDisc(color, opacity, additive, tex) {
    const mat = fxMat(color, opacity, additive);
    if (tex) { mat.map = tex; mat.alphaMap = tex; mat.color = new T.Color(color || '#ffffff'); }
    const m = new T.Mesh(fxGeo('disc'), mat);
    m.rotation.x = -Math.PI / 2; return m;
  }
  function glowSphere(color, opacity) {
    const m = new T.Mesh(fxGeo('sph'), fxMat(color, opacity, true));
    return m;
  }
  function disposeObj(o) {
    if (!o) return;
    o.traverse && o.traverse(function (n) {
      if (n.material && n.material.__fx) { try { n.material.dispose(); S.stats.disposed = (S.stats.disposed || 0) + 1; } catch (e) {} }
      // [FREEZE FIX] 이펙트 전용 지오메트리도 해제 — 이전엔 머티리얼만 해제해 장시간 전투에서 GPU 지오메트리가 무한 누적되었다
      if (n.geometry && n.geometry.__fxGeo) { try { n.geometry.dispose(); S.stats.disposed = (S.stats.disposed || 0) + 1; } catch (e) {} }
    });
  }
  function fxM(color, op, additive) { const m = fxMat(color, op, additive); m.__fx = true; return m; }

  /* ---------------- v4.0 품질·환경맵·오브젝트 풀 helpers ---------------- */
  function makeEnvCube() {
    try {
      const faces = [];
      for (let i = 0; i < 6; i++) {
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
        const c = cv.getContext('2d');
        const g = c.createLinearGradient(0, 0, 0, 64);
        if (i === 2 || i === 3) { g.addColorStop(0, '#182a4e'); g.addColorStop(0.5, '#3a4a72'); g.addColorStop(1, '#070b16'); }
        else { g.addColorStop(0, '#101a30'); g.addColorStop(0.55, '#273a60'); g.addColorStop(0.62, '#5d6a8e'); g.addColorStop(1, '#060912'); }
        c.fillStyle = g; c.fillRect(0, 0, 64, 64);
        // 반사광 하이라이트 밴드
        const rg = c.createRadialGradient(32, 26, 2, 32, 26, 30);
        rg.addColorStop(0, i % 2 ? 'rgba(140,225,255,0.55)' : 'rgba(255,205,140,0.5)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = rg; c.fillRect(0, 0, 64, 64);
        faces.push(cv);
      }
      const tex = new T.CubeTexture(faces);
      tex.needsUpdate = true;
      if ('colorSpace' in tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      return tex;
    } catch (e) { return null; }
  }
  function resolveQuality() {
    let q = S.userQuality || 'high';
    // 소프트웨어 WebGL/저사양 기기: 사용자가 '높음'을 골라도 자동으로 '낮음'(그림자 OFF·DPR 1·파티클 축소)으로 시작
    if (q === 'high' && S.lowEnd) q = 'low';
    if (S.autoLevel >= 1 && q === 'high') q = 'medium';
    if (S.autoLevel >= 2) q = 'low';
    return q;
  }
  function detectQuality() {
    let gpu = 'unknown';
    try {
      const gl = S.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'unknown';
    } catch (e) {}
    S.gpu = String(gpu || 'unknown');
    const hw = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 8;
    const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
    const software = /swiftshader|software|llvmpipe|basic render/i.test(S.gpu);
    S.lowEnd = software || hw <= 4 || mem <= 4;
    let uq = 'high';
    try { uq = (global.GameSave && global.GameSave.state && global.GameSave.state.settings && global.GameSave.state.settings.quality) || 'high'; } catch (e) {}
    S.userQuality = uq;
    S.autoLevel = 0;
    S.autoAdjusted = S.lowEnd && uq !== 'low';
    S.autoReason = software ? 'software-webgl' : (hw <= 4 || mem <= 4 ? 'low-end-device' : '');
    S.quality = resolveQuality(); S.qualityEff = S.quality;
  }
  function applyQuality() {
    S.quality = resolveQuality(); S.qualityEff = S.quality;
    S.shadowsOn = S.quality !== 'low';
    try { if (S.renderer) { S.renderer.shadowMap.enabled = S.shadowsOn; if (S.shadowsOn) S.renderer.shadowMap.needsUpdate = true; } } catch (e) {}
    if (S.keyLight) {
      const ms = S.quality === 'high' ? 2048 : 1024;
      try {
        if (S.keyLight.shadow.mapSize.x !== ms) {
          S.keyLight.shadow.mapSize.set(ms, ms);
          if (S.keyLight.shadow.map) { S.keyLight.shadow.map.dispose(); S.keyLight.shadow.map = null; }
        }
      } catch (e) {}
    }
    S.pMax = S.quality === 'high' ? 500 : S.quality === 'medium' ? 320 : 160;
    // 저품질: 보조 조명·환경 반사맵을 끄고 핵심 4점 조명만 유지해 모바일/저사양 GPU 부담을 줄인다.
    const extra = S.quality !== 'low';
    if (S.fillLight) S.fillLight.visible = extra;
    if (S.heroRimLight) S.heroRimLight.visible = extra;
    if (S.groundBounce) S.groundBounce.visible = extra;
    if (S.backLight) S.backLight.visible = extra;
    try { if (S.scene) { S.scene.environment = extra ? S.envMap : null; } } catch (e) {}
    S.miniQuality = S.quality;
    try { if (S.mini3d && global.Mini3D) global.Mini3D.setQuality(S.quality); } catch (eM) { }
    /* [2027-01-02 Meshy] 아레나 석주 — low 품질에서는 숨김(다른 배경 구조물 유지) */
    try { if (global.HeroesPillar3D) global.HeroesPillar3D.updateVisibility(S); } catch (ePv) { }
    /* [2027-01-02 FX] PC High 전용 — 바닥 반사 광택·대기 스파크 (Low·Medium·모바일 자동 OFF) */
    try { var fxPcHigh = S.quality === 'high' && ((global.innerWidth || 0) >= 900); if (S.floorSheen) S.floorSheen.visible = fxPcHigh; if (S.sparks) S.sparks.pts.visible = fxPcHigh; } catch (eFQ) { }
    if (S.supported && S.W > 1) resize(S.W, S.H, S.dpr);
    return S.quality;
  }
  function setUserQuality(q) {
    if (q !== 'high' && q !== 'medium' && q !== 'low') return S.quality;
    S.userQuality = q;
    S.autoAdjusted = S.lowEnd && q !== 'low';
    return applyQuality();
  }
  function autoDisable(v) { S.autoDisabled = v !== false; return S.autoDisabled; }
  function forceQuality(q) {
    if (q !== 'high' && q !== 'medium' && q !== 'low') return S.quality;
    S.lowEnd = false; S.autoDisabled = true; S.autoLevel = 0; S.userQuality = q; S.quality = q; S.qualityEff = q;
    applyQuality(); return S.quality;
  }

  /* ---------------- 초기화 ---------------- */
  function init() {
    if (S.inited) return S.supported;
    S.inited = true;
    if (!T || !H3) return false;
    S.canvas = document.getElementById('battle3d-canvas');
    if (!S.canvas) return false;
    // [v3.2] WebGL 미지원 기기 — THREE.WebGLRenderer 생성 전에 감지 (콘솔 에러 없이 2D 전투로 폴백)
    try {
      const probe = document.createElement('canvas');
      const g = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
      /* [v7.14] probe 컨텍스트 즉시 반납 — 상시 WebGL 컨텍스트 점유 제거(활성 1개만 유지) */
      if (g) { try { const lx = g.getExtension('WEBGL_lose_context'); if (lx) lx.loseContext(); } catch (e0) {} }
      if (!g) return false;
    } catch (e) { return false; }
    try {
      S.renderer = new T.WebGLRenderer({ canvas: S.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { try { S.renderer = null; } catch (e2) {} }
    if (!S.renderer) return false;
    try {
      S.renderer.shadowMap.enabled = true;
      S.renderer.shadowMap.type = T.PCFSoftShadowMap;
      // [PERF/FREEZE] 그림자 패스를 매 프레임이 아닌 30Hz(격프레임)로 갱신 — GLB 리그(영웅 73·적 59·보스 99~107 메시)의
      //  섀도 패스 드로우콜을 절반으로 줄임 (모바일 WebView 프레임 정지 완화)
      S.renderer.shadowMap.autoUpdate = false;
      S.renderer.shadowMap.needsUpdate = true;
      if ('outputColorSpace' in S.renderer) S.renderer.outputColorSpace = T.SRGBColorSpace;
      S.renderer.toneMapping = T.ACESFilmicToneMapping;
      S.renderer.toneMappingExposure = 1.16;

      S.scene = new T.Scene();
      S.scene.background = new T.Color('#070b18');
      // v4.0: 금속·갑옷 반사광을 위한 경량 환경 큐브맵
      S.envMap = makeEnvCube();
      if (S.envMap) { S.scene.environment = S.envMap; if ('environmentIntensity' in S.scene) S.scene.environmentIntensity = 0.55; }
      S.scene.fog = new T.Fog(0x0a1226, 30, 80);
      S.camera = new T.PerspectiveCamera(48, 1, 0.1, 220);
      S.camera.position.set(0, 4.2, 8);

      // 조명
      const hemi = new T.HemisphereLight(0x9fc0ff, 0x32202c, 0.82); S.scene.add(hemi); S.hemi = hemi;
      const key = new T.DirectionalLight(0xfff1dc, 2.65); key.position.set(-4, 15, 8); key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -14; key.shadow.camera.right = 14; key.shadow.camera.top = 11; key.shadow.camera.bottom = -11;
      key.shadow.camera.near = 1; key.shadow.camera.far = 60; key.shadow.bias = -0.0007; key.shadow.normalBias = 0.02;
      if ('radius' in key.shadow) key.shadow.radius = 3.2;
      S.scene.add(key); S.scene.add(key.target); S.keyLight = key;
      const rim = new T.DirectionalLight(0xff6a4a, 1.15); rim.position.set(6, 6, -10); S.scene.add(rim); S.rimLight = rim;
      // [2027-01-01] 따뜻한 역광(백라이트) — 스카이라인 쪽 낮은 각도에서 실루엣·지면을 비춰 입체감 강화
      const backL = new T.DirectionalLight(0xffb070, 1.35); backL.position.set(-3, 3.6, -12); S.scene.add(backL); S.backLight = backL;
      // v4.0: 림라이트/필라이트/지면 반사광 3점 보강 — 캐릭터 입체감·금속 하이라이트 강화
      const fill = new T.DirectionalLight(0x73d8ff, 0.85); fill.position.set(5, 5, 11); S.scene.add(fill); S.fillLight = fill;
      const heroLight = new T.PointLight(0x7fe3ff, 7.5, 8.5, 2); heroLight.position.set(0, 2, 1); S.scene.add(heroLight); S.heroLight = heroLight;
      const heroRim = new T.PointLight(0xffd28a, 3.8, 7.5, 2); heroRim.position.set(0, 2.4, -1.2); S.scene.add(heroRim); S.heroRimLight = heroRim;
      const bounce = new T.PointLight(0x5f86ff, 2.2, 9, 2); bounce.position.set(0, 0.25, 0.6); S.scene.add(bounce); S.groundBounce = bounce;

      // 바닥
      // [v7.1] 바닥 광택 강화 — 금속도·낮은 거칠기로 EnvMap 반사감 상승
      const gmat = new T.MeshStandardMaterial({ map: groundTex(), roughnessMap: groundRoughTex(), bumpMap: groundBumpTex(), bumpScale: 0.085, color: 0xffffff, metalness: 0.34, roughness: 0.66, envMap: S.envMap || null, envMapIntensity: 0.9 });
      const ground = new T.Mesh(new T.PlaneGeometry(220, 18), gmat);
      ground.rotation.x = -Math.PI / 2; ground.position.set(24, 0, 0); ground.receiveShadow = true; S.scene.add(ground); S.ground = ground; S.gmat = gmat;
      /* [2027-01-02 FX] PC High 전용 — 바닥 은은한 반사 광택(가산 시트 1장 · 0 DC 추가는 High에서만 1) */
      try {
        const rc = document.createElement('canvas'); rc.width = 256; rc.height = 256;
        const rx = rc.getContext('2d');
        const rg = rx.createLinearGradient(0, 0, 0, 256);
        rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.42, 'rgba(255,255,255,0.55)'); rg.addColorStop(0.64, 'rgba(255,255,255,0.26)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        rx.fillStyle = rg; rx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 24; i++) { const px = Math.random() * 256, py = 70 + Math.random() * 150, pr = 8 + Math.random() * 34; const g2 = rx.createRadialGradient(px, py, 1, px, py, pr); g2.addColorStop(0, 'rgba(255,255,255,0.22)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); rx.fillStyle = g2; rx.fillRect(px - pr, py - pr, pr * 2, pr * 2); }
        const rtex = new T.CanvasTexture(rc); rtex.colorSpace = T.SRGBColorSpace;
        const rmat = new T.MeshBasicMaterial({ map: rtex, transparent: true, opacity: 0.28, depthWrite: false, blending: T.AdditiveBlending, color: 0xffd9a8, fog: false });
        rmat.__fx = true;
        const rgeo = new T.PlaneGeometry(220, 18); rgeo.__fxGeo = true;
        const rmesh = new T.Mesh(rgeo, rmat); rmesh.rotation.x = -Math.PI / 2; rmesh.position.set(24, 0.018, 0); rmesh.renderOrder = 2; rmesh.name = 'floorSheen'; rmesh.visible = false;
        S.scene.add(rmesh); S.floorSheen = rmesh;
      } catch (eFS) {}
      // 도로 변 발광 라인
      [-1, 1].forEach(function (side) {
        const strip = new T.Mesh(new T.BoxGeometry(220, 0.05, 0.08), H3.mat('#5fe6ff', { em: '#5fe6ff', ei: 1.2, metal: 0.4, rough: 0.3 }));
        strip.position.set(24, 0.03, side * (DEPTH_Z / 2 + 0.3)); S.scene.add(strip);
      });
      // [2027-01-01] 지평선 역광 글로우 — 스카이라인 뒤 대기 산란(가산 평면 1장, 테마 색상으로 보정)
      try {
        const gc = document.createElement('canvas'); gc.width = 256; gc.height = 128;
        const gx = gc.getContext('2d');
        const gg = gx.createRadialGradient(128, 108, 4, 128, 108, 128);
        gg.addColorStop(0, 'rgba(255,255,255,0.95)'); gg.addColorStop(0.30, 'rgba(255,255,255,0.44)'); gg.addColorStop(0.62, 'rgba(255,255,255,0.13)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
        gx.fillStyle = gg; gx.fillRect(0, 0, 256, 128);
        const gtex = new T.CanvasTexture(gc); gtex.colorSpace = T.SRGBColorSpace;
        const hgMat = new T.MeshBasicMaterial({ map: gtex, transparent: true, opacity: 0.46, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide, color: 0xff8a4a });
        hgMat.__fx = true;
        const hgMesh = new T.Mesh(new T.PlaneGeometry(132, 36), hgMat);
        hgMesh.position.set(24, 4.2, -44); hgMesh.renderOrder = -5; hgMesh.name = 'horizonGlow';
        S.scene.add(hgMesh); S.horizonGlow = hgMesh;
      } catch (eHG) {}
      // [2027-01-01] 대기 먼지 — 빛에 떠도는 미립자(Points 1드로잉, 220개 · Low는 90개)
      try {
        const MN = 220;
        const mc = document.createElement('canvas'); mc.width = 32; mc.height = 32;
        const mcx = mc.getContext('2d'); const mg = mcx.createRadialGradient(16, 16, 0, 16, 16, 16);
        mg.addColorStop(0, 'rgba(255,255,255,1)'); mg.addColorStop(0.4, 'rgba(255,255,255,0.5)'); mg.addColorStop(1, 'rgba(255,255,255,0)');
        mcx.fillStyle = mg; mcx.fillRect(0, 0, 32, 32);
        const mtex = new T.CanvasTexture(mc); mtex.colorSpace = T.SRGBColorSpace;
        const mpos = new Float32Array(MN * 3); const mbase = [];
        for (let i = 0; i < MN; i++) {
          const x = rand(-10, 34), y = rand(0.2, 6.5), z = rand(-6, 6);
          mpos[i * 3] = x; mpos[i * 3 + 1] = y; mpos[i * 3 + 2] = z;
          mbase.push({ x: x, y: y, z: z, ph: Math.random() * 6.28, sp: 0.15 + Math.random() * 0.35 });
        }
        const mgeo = new T.BufferGeometry(); mgeo.setAttribute('position', new T.BufferAttribute(mpos, 3));
        const mmat = new T.PointsMaterial({ size: 0.085, map: mtex, transparent: true, opacity: 0.46, depthWrite: false, blending: T.AdditiveBlending, color: 0xffd9a8, sizeAttenuation: true, fog: false });
        mmat.__fx = true;
        const mpts = new T.Points(mgeo, mmat); mpts.frustumCulled = false; mpts.renderOrder = 3; mpts.name = 'dustMotes';
        S.scene.add(mpts); S.motes = { pts: mpts, pos: mpos, base: mbase, n: MN, mat: mmat };
      } catch (eMot) {}
      /* [2027-01-02 FX] PC High 전용 — 대기 스파크/먼지 입자(단일 Points 버퍼 · 1드로우콜) */
      try {
        const SN = 90;
        const sc = document.createElement('canvas'); sc.width = 32; sc.height = 32;
        const sx = sc.getContext('2d'); const sg = sx.createRadialGradient(16, 16, 0, 16, 16, 16);
        sg.addColorStop(0, 'rgba(255,255,255,1)'); sg.addColorStop(0.35, 'rgba(255,255,255,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        sx.fillStyle = sg; sx.fillRect(0, 0, 32, 32);
        const stex = new T.CanvasTexture(sc); stex.colorSpace = T.SRGBColorSpace;
        const spos = new Float32Array(SN * 3); const sbase = [];
        for (let i = 0; i < SN; i++) { const x = rand(-10, 34), y = rand(0.3, 5.5), z = rand(-5, 5); spos[i * 3] = x; spos[i * 3 + 1] = y; spos[i * 3 + 2] = z; sbase.push({ x: x, y: y, z: z, ph: Math.random() * 6.28, sp: 0.5 + Math.random() * 1.2 }); }
        const sgeo = new T.BufferGeometry(); sgeo.setAttribute('position', new T.BufferAttribute(spos, 3));
        const smat = new T.PointsMaterial({ size: 0.11, map: stex, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, color: 0xffd9a0, sizeAttenuation: true, fog: false });
        smat.__fx = true;
        const spts = new T.Points(sgeo, smat); spts.frustumCulled = false; spts.renderOrder = 3; spts.name = 'atmoSparks'; spts.visible = false;
        S.scene.add(spts); S.sparks = { pts: spts, pos: spos, base: sbase, n: SN, mat: smat };
      } catch (eSp) {}
      // 스카이라인 — [v7.4] 3D 도시 빌딩 전장 (고층 빌딩 · 창문 불빛 · 스카이라인 · 구조물 윤곽)
      try { if (S.skyline) { try { S.scene.remove(S.skyline); } catch (e0) {} } buildCity(); } catch (eCity) { S.stats.cityError = String((eCity && eCity.message) || eCity); }
      /* [2027-01-02 Meshy] 아레나 석주 콜로네이드 — 전장 뒤편(z=-6.4)에 InstancedMesh 10본(1 드로우콜). low 품질은 숨김 */
      try { if (global.HeroesPillar3D) global.HeroesPillar3D.attach(T, S); } catch (ePil) { S.stats.pillarError = String((ePil && ePil.message) || ePil); }
      // 달
      const moon = new T.Mesh(new T.SphereGeometry(2.9, 20, 14), new T.MeshBasicMaterial({ color: 0xff8a6a, fog: false }));
      moon.position.set(24, 11.5, -36); S.scene.add(moon); S.moon = moon;
      // 별
      const starGeo = new T.BufferGeometry(); const sp = new Float32Array(260 * 3);
      for (let i = 0; i < 260; i++) { sp[i * 3] = rand(-34, 90); sp[i * 3 + 1] = rand(8, 36); sp[i * 3 + 2] = rand(-60, -32); }
      starGeo.setAttribute('position', new T.BufferAttribute(sp, 3));
      S.scene.add(new T.Points(starGeo, new T.PointsMaterial({ color: 0xdbe9ff, size: 0.16, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.8 })));

      // [v7.1] 접지 그림자 — 발밑 타원형 소프트 섀도 (InstancedMesh 1드로우콜)
      try {
        const cc = document.createElement('canvas'); cc.width = 64; cc.height = 64;
        const cx = cc.getContext('2d');
        const gr = cx.createRadialGradient(32, 32, 2, 32, 32, 31);
        gr.addColorStop(0, 'rgba(0,0,0,0.78)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
        const ctex = new T.CanvasTexture(cc); ctex.colorSpace = T.SRGBColorSpace;
        const cgeo = new T.PlaneGeometry(1, 1); cgeo.__fxGeo = true;
        const cmat = new T.MeshBasicMaterial({ map: ctex, transparent: true, opacity: 0.62, depthWrite: false, color: 0x000000, fog: false });
        const cim = new T.InstancedMesh(cgeo, cmat, 14);
        cim.frustumCulled = false; cim.renderOrder = 1;
        const hid = new T.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
        for (let i = 0; i < 14; i++) cim.setMatrixAt(i, hid);
        cim.instanceMatrix.needsUpdate = true;
        S.scene.add(cim);
        S.contact = { mesh: cim, dummy: new T.Object3D(), count: 14 };
      } catch (eC) {}
      // [v7.1] 대기 미스트 레이어 2장 — 원경 깊이감 (저비용 가산 빌보드)
      try {
        const mc = document.createElement('canvas'); mc.width = 256; mc.height = 64;
        const mx = mc.getContext('2d');
        const mg = mx.createLinearGradient(0, 0, 0, 64);
        mg.addColorStop(0, 'rgba(150,190,255,0)'); mg.addColorStop(0.45, 'rgba(150,190,255,0.28)'); mg.addColorStop(1, 'rgba(150,190,255,0)');
        mx.fillStyle = mg; mx.fillRect(0, 0, 256, 64);
        for (let i = 0; i < 26; i++) { const px = Math.random() * 256, pw = 20 + Math.random() * 50; const rg = mx.createRadialGradient(px, 34, 2, px, 34, pw); rg.addColorStop(0, 'rgba(210,228,255,0.16)'); rg.addColorStop(1, 'rgba(210,228,255,0)'); mx.fillStyle = rg; mx.fillRect(px - pw, 0, pw * 2, 64); }
        const mtex = new T.CanvasTexture(mc); mtex.colorSpace = T.SRGBColorSpace; mtex.wrapS = T.RepeatWrapping;
        const mgrp = new T.Group(); S.mists = [];
        [[-16, 2.4, 0.20], [-22, 3.4, 0.14]].forEach(function (cf, i) {
          const mm = new T.MeshBasicMaterial({ map: mtex, transparent: true, opacity: cf[2], depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide });
          mm.__fx = true;
          const pl = new T.Mesh(new T.PlaneGeometry(120, 10), mm);
          pl.position.set(24, cf[1], cf[0]); pl.renderOrder = 2;
          mgrp.add(pl); S.mists.push({ mesh: pl, base: cf[2], speed: 0.05 + i * 0.03 });
        });
        S.scene.add(mgrp); S.mistGroup = mgrp;
      } catch (eM) {}

      // 파티클
      S.pGeo = new T.BufferGeometry();
      S.pPos = new Float32Array(S.pMax * 3); S.pCol = new Float32Array(S.pMax * 3);
      S.pGeo.setAttribute('position', new T.BufferAttribute(S.pPos, 3));
      S.pGeo.setAttribute('color', new T.BufferAttribute(S.pCol, 3));
      S.particles = new T.Points(S.pGeo, new T.PointsMaterial({ size: 0.11, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }));
      S.particles.frustumCulled = false; S.scene.add(S.particles);

      // 데미지 숫자 DOM 풀
      S.dmgLayer = document.getElementById('dmg-layer');
      if (S.dmgLayer) {
        S.dmgLayer.innerHTML = '';
        for (let i = 0; i < 48; i++) {
          const d = document.createElement('div'); d.className = 'dmg-num'; d.style.display = 'none';
          S.dmgLayer.appendChild(d); S.dmgPool.push(d);
        }
      }
      // [v4.1] pooled 3D hit debris (armor shards / sparks)
      const dGeoBox = new T.BoxGeometry(1, 1, 1), dGeoOcta = new T.OctahedronGeometry(0.5, 0);
      for (let i = 0; i < 44; i++) {
        const mm = new T.Mesh(i % 3 === 0 ? dGeoOcta : dGeoBox, new T.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 1, depthWrite: false }));
        mm.visible = false; S.scene.add(mm);
        S.debrisPool.push({ mesh: mm, active: false, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, life: 0, max: 0.5, base: 0.2 });
      }
      // [v4.1] pooled dynamic hit point lights (max 3 active)
      for (let i = 0; i < 3; i++) {
        const pl = new T.PointLight(0xffd166, 0, 7, 2); pl.position.set(0, 1, 0); pl.visible = false; S.scene.add(pl);
        S.hitLights.push({ light: pl, t: 0, dur: 0.16, base: 0 });
      }
      // [REBORN MAX] 잔상(회피·점프·필살기) 풀 — 가산 발광 실루엣 10개
      const ghostGeo = new T.CapsuleGeometry(0.34, 1.0, 4, 10); ghostGeo.__fxGeo = true;
      for (let i = 0; i < 10; i++) {
        const gm = new T.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }); gm.__fx = true;
        const gz = new T.Mesh(ghostGeo, gm); gz.visible = false; gz.frustumCulled = false; S.scene.add(gz);
        S.ghostPool.push({ mesh: gz, t: 0, dur: 0.26, active: false, base: 1 });
      }
      // [REBORN MAX] 연기·먼지 퍼프 풀 16개
      const puffGeo = new T.SphereGeometry(0.5, 8, 6); puffGeo.__fxGeo = true;
      for (let i = 0; i < 16; i++) {
        const pm = new T.MeshBasicMaterial({ color: 0x8a8f9c, transparent: true, opacity: 0, depthWrite: false }); pm.__fx = true;
        const pz = new T.Mesh(puffGeo, pm); pz.visible = false; pz.frustumCulled = false; S.scene.add(pz);
        S.smokePool.push({ mesh: pz, t: 0, dur: 0.6, active: false, vy: 0, vx: 0, base: 0.6 });
      }
      // [2027-01-01] 아크 검기 트레일 풀(8) — 골든/시안 크레센트가 부채꼴로 스윕하며 사라진다
      try {
        const arcTex = slashArcTex();
        for (let i = 0; i < 8; i++) {
          const am = new T.MeshBasicMaterial({ map: arcTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, color: 0xffd166, side: T.DoubleSide, toneMapped: false });
          am.__fx = true;
          const aGeo = new T.PlaneGeometry(1, 1); aGeo.__fxGeo = true;
          const aMesh = new T.Mesh(aGeo, am); aMesh.visible = false; aMesh.frustumCulled = false; aMesh.renderOrder = 5;
          S.scene.add(aMesh);
          S.arcPool.push({ mesh: aMesh, active: false, t: 0, dur: 0.2, rot0: 0, sweep: 0, scale: 1, s0: 0.8, tilt: 0 });
        }
      } catch (eArc) {}
      // [2027-01-01] 화염·불꽃 스파크 버스트 풀(12)
      try {
        const fTex = flameTex();
        for (let i = 0; i < 12; i++) {
          const fm = new T.MeshBasicMaterial({ map: fTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, color: 0xffb347 });
          fm.__fx = true;
          const fGeo = new T.PlaneGeometry(1, 1); fGeo.__fxGeo = true;
          const fMesh = new T.Mesh(fGeo, fm); fMesh.visible = false; fMesh.frustumCulled = false; fMesh.renderOrder = 4;
          S.scene.add(fMesh);
          S.flamePool.push({ mesh: fMesh, active: false, t: 0, dur: 0.4, vx: 0, vy: 0, vz: 0, s0: 0.4, s1: 1.1 });
        }
      } catch (eFl) {}
      // [v4.1] Battle3D-originated burst particles (cinematics · hit sparks)
      S.p2.geo = new T.BufferGeometry();
      S.p2.pos = new Float32Array(S.p2.max * 3); S.p2.col = new Float32Array(S.p2.max * 3);
      S.p2.geo.setAttribute('position', new T.BufferAttribute(S.p2.pos, 3));
      S.p2.geo.setAttribute('color', new T.BufferAttribute(S.p2.col, 3));
      S.p2.points = new T.Points(S.p2.geo, new T.PointsMaterial({ size: 0.17, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }));
      S.p2.points.frustumCulled = false; S.scene.add(S.p2.points);
      // [FREEZE HARDENING] WebGL context loss → immediate safe 2D fallback (no frozen frame)
      try {
        S.canvas.addEventListener('webglcontextlost', function (ev) {
          try { ev.preventDefault(); } catch (e) {}
          try { global.__ctxLostAt = { t: Math.round(performance.now()), frames: S.stats.frames, fx: S.fxObjs ? S.fxObjs.size : -1, geo: S.renderer && S.renderer.info ? S.renderer.info.memory.geometries : -1, prog: S.renderer && S.renderer.info && S.renderer.info.programs ? S.renderer.info.programs.length : -1, themeKey: S.themePropKey }; } catch (e2) {}
          S.contextLost = true; S.supported = false; S.active = false;
          S.stats.contextLostCount = (S.stats.contextLostCount || 0) + 1;
          try { if (S.scene) S.scene.traverse(function (n) { if (n.isMesh && n.material) { /* 재복구 시 three.js가 자동 재업로드 */ } }); } catch (eCL) {}
          try { ['ultTl', 'bossTl', 'finalTl', 'lightTl'].forEach(function (k) { if (S.gsapState[k]) { S.gsapState[k].kill(); S.gsapState[k] = null; } }); } catch (e) {}
          S.cine.v.amt = 0; S.cine.mode = '';
          try { if (global.GameBattle && global.GameBattle._onWebGLContextLost) global.GameBattle._onWebGLContextLost(); } catch (e) {}
        }, false);
        S.canvas.addEventListener('webglcontextrestored', function () {
          S.contextRestored++;
          /* [Phase B-1 · G-04] 기본 restore=false 정책 — webglcontextrestored 가 와도 2D 폴백을 유지한다(같은 세션 자동 재시도 금지 · 다음 진입 시 새 Renderer).
             Mini3D attach의 restore(false) 가 fallback('restore-failed') 을 호출해 2D 상태를 유지한다. */
          try { if (global.UI && UI.toast) UI.toast('3D 그래픽을 복구하지 못해 2D로 계속합니다 · 세이브는 그대로입니다', 'ok'); } catch (e) {}
        }, false);
      } catch (e) {}
      S.supported = true;
      detectQuality();
      applyQuality();
      attachMini3D();
      /* [High 전용 리얼리티] 절차적 PBR 마이크로 디테일·림 밸런스·노출 — Low/Medium 에서는 JGRH 가 즉시 비활성 */
      try { if (global.JGRH && S.renderer) S.reality = global.JGRH.attach(S.renderer, { THREE: T, isHigh: function () { return S.quality === "high"; }, exposure: 1.22, env: { mode: "off" }, rim: { color: 0x7fd0ff, intensity: 0.85, pos: [5, 7, -9] }, envBoost: 1.35 }); } catch (eRH) {}
      return true;
    } catch (e) {
      S.supported = false; return false;
    }
  }

  /* [Phase 2] 공통 Mini3D 게임 런타임 부착 — FPS·draw·메트릭 표준화 + 컨텍스트 손실/복구·2D 폴백 계약 통일.
     HEROES 고유의 autoLevel·저소사양 감지 품질 로직은 그대로 유지하고, Mini3D 에는 현재 품질 단계를 수동 동기화한다. */
  function attachMini3D() {
    try {
      const M = global.Mini3D;
      if (!M || !M.attach || !S.renderer) return false;
      M.init({ profile: 'game', quality: (S.quality || 'high'), fallback: '2d' });
      S.mini3d = M.attach({
        id: 'heroes-battle3d', canvas: S.canvas, renderer: S.renderer, scene: S.scene, camera: S.camera,
        applyQuality: function (q) { S.miniQuality = q; },
        /* [Phase B-1 · G-04] 기본 restore=false — webglcontextrestored 가 와도 2D 폴백 유지(같은 세션 자동 재시도 금지) */
        onContextRestored: function () { return false; },
        restore: function () { return false; },
        fallback: function (reason) {
          /* 2D 폴백 계약: HEROES 기존 2D 캔버스 폴백으로 전환(빈 화면 금지 · 세이브 유지) */
          S.contextLost = true; S.supported = false; S.active = false;
          try { if (global.GameBattle && global.GameBattle._onWebGLContextLost) global.GameBattle._onWebGLContextLost(); } catch (e) { }
        },
        disposeResources: function () { try { S.stats.miniDisposed = (S.stats.miniDisposed || 0) + 1; } catch (e) { } }
      });
      S.miniQuality = S.quality;
      return true;
    } catch (e) { S.mini3d = null; return false; }
  }

  function resize(W, H, dpr) {
    if (!S.supported) return;
    S.W = W; S.H = H; S.dpr = dpr || 1;
    const q = S.quality || 'high';
    const cap = q === 'high' ? 2 : q === 'medium' ? 1.5 : 1;
    S.renderer.setPixelRatio(Math.min(S.dpr || 1, cap));
    S.renderer.setSize(W, H, false);
    if (S.camera) { S.camera.aspect = W / Math.max(1, H); S.camera.updateProjectionMatrix(); }
  }

  function reset() {
    if (!S.supported) return;
    // 동적 오브젝트 제거
    if (S.heroRig) { S.scene.remove(S.heroRig.root); S.heroRig = null; S.heroId = null; }
    if (S.coopRig) { try { S.scene.remove(S.coopRig.rig.root); H3.disposeRig(S.coopRig.rig); } catch (eCoopD) {} S.coopRig = null; }
    S.enemyRigs.forEach(function (r) { S.scene.remove(r.root); if (!r.isBoss && r.kind === 'enemy') { const pk = r.poolKey || (r.poolKey = 'enemy:' + r.enemyType + ':' + (r.elite ? 1 : 0) + ':' + (r.strongElite ? 1 : 0)); (S.enemyRigPool[pk] || (S.enemyRigPool[pk] = [])).push(r); } else disposeObj(r.root); });
    S.enemyRigs.clear();
    S.teleMeshes.forEach(function (g) { S.scene.remove(g.obj); }); S.teleMeshes.clear();
    if (S.coopMesh) { S.scene.remove(S.coopMesh); S.coopMesh = null; }
    S.botRigs.forEach(function (r) { S.scene.remove(r.root); }); S.botRigs.clear();
    S.projMeshes.forEach(function (m) { S.scene.remove(m); if (m.userData && m.userData.__pool) { (S.projPool[m.userData.__pool] || (S.projPool[m.userData.__pool] = [])).push(m); } else disposeObj(m); }); S.projMeshes.clear();
    S.areaMeshes.forEach(function (a) { S.scene.remove(a.mesh); disposeObj(a.mesh); if (a.extra) { S.scene.remove(a.extra); disposeObj(a.extra); } }); S.areaMeshes.clear();
    S.fxObjs.forEach(function (f) { S.scene.remove(f.obj); disposeObj(f.obj); }); S.fxObjs.clear();
    S.dmgPool.forEach(function (d) { d.style.display = 'none'; });
    // [v4.1] 시네마틱 타임라인·충격파·파편·히트라이트 정리 (재진입/이탈 시 잔류 방지)
    try { ['ultTl', 'bossTl', 'finalTl', 'lightTl', 'relTween'].forEach(function (k) { if (S.gsapState[k]) { S.gsapState[k].kill(); S.gsapState[k] = null; } }); } catch (e) {}
    try { if (S.gsapState.baseLights) restoreLights(S.gsapState.baseLights); } catch (e) {}
    S.cine.v.amt = 0; S.cine.v.roll = 0; S.cine.mode = '';
    S.shockwaves.forEach(function (f) { try { f.cleanup && f.cleanup(); } catch (e) {} }); S.shockwaves.length = 0;
    S.debrisPool.forEach(function (d) { d.active = false; d.mesh.visible = false; });
    S.hitLights.forEach(function (h) { h.light.visible = false; h.light.intensity = 0; h.t = 0; });
    if (S.p2 && S.p2.list) S.p2.list.length = 0;
    S.cam.init = false; S.cam.mode = 'normal'; S.cam.dyn = 0;
    S.hulkStepT = 0; S.extraShake = 0; S.charges = []; S.kick = 0;
    try { if (S.gmat) { S.gmat.emissiveIntensity = 0; } } catch (e) {}
    S.stats.frames = 0; S.stats.fxPeak = 0;
    // [REBORN MAX] 잔상·연기 풀·필살기 플래그 초기화
    if (S.ghostPool) S.ghostPool.forEach(function (g) { g.active = false; g.mesh.visible = false; });
    if (S.smokePool) S.smokePool.forEach(function (p) { p.active = false; p.mesh.visible = false; });
    // [2027-01-01] 검기 아크·화염 버스트 풀 초기화
    if (S.arcPool) S.arcPool.forEach(function (a) { a.active = false; a.mesh.visible = false; });
    if (S.flamePool) S.flamePool.forEach(function (f) { f.active = false; f.mesh.visible = false; });
    S._arcPrev = null; S._ultArcRef = null;
    S.ghostT = 0; S._q2 = S._p2 = S._m2 = S._s2 = false;
  }

  /* ---------------- 영웅 리그 ---------------- */
  function ensureHero(h) {
    const wantGLB = !!(global.GLBModels && global.GLBModels.has('hero', h.id));
    const stale = S.heroRig && S.heroId === h.id && (!!S.heroRig.fromGLB !== wantGLB);
    if (!S.heroRig || S.heroId !== h.id || stale) {
      if (S.heroRig) S.scene.remove(S.heroRig.root);
      S.heroRig = H3.createRig('hero', h.id);
      S.heroId = h.id;
      if (S.heroRig.fromGLB) S.stats.glbRigs++;
      S.scene.add(S.heroRig.root);
      S.stats.heroMeshes = 0;
      S.heroRig.root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; S.stats.heroMeshes++; } });
      if (S.heroRig.isHulk) {
        const box = new T.Box3().setFromObject(S.heroRig.root);
        S.stats.hulkRendered = true;
        S.stats.hulkHeight = box.max.y - box.min.y;
      }
    }
    if (!wantGLB && global.GLBModels) {
      const gk = 'hero:' + h.id;
      if (!S.glbReq[gk]) { S.glbReq[gk] = 1; try { const pr = global.GLBModels.load('hero', h.id); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
    }
    return S.heroRig;
  }

  /* ---------------- 투사체 메시 ---------------- */
  // 미사일 전용 지오메트리(공유 캐시): 로컬 +x가 기수 방향
  let _missileGeo = null;
  function missileGeo() {
    if (_missileGeo) return _missileGeo;
    const fin = new T.BoxGeometry(0.30, 0.2, 0.024); fin.translate(-0.2, 0.21, 0);       // 꼬리 날개(방사형)
    const canard = new T.BoxGeometry(0.16, 0.1, 0.02); canard.translate(0.32, 0.16, 0);     // 전방 카나드
    _missileGeo = {
      nose: new T.ConeGeometry(0.125, 0.42, 16),
      body: new T.CylinderGeometry(0.125, 0.125, 0.62, 16),
      mid: new T.CylinderGeometry(0.132, 0.132, 0.06, 16),
      band: new T.TorusGeometry(0.131, 0.017, 8, 20),
      nozzle: new T.CylinderGeometry(0.075, 0.115, 0.14, 14),
      engRing: new T.TorusGeometry(0.085, 0.022, 6, 18),
      engCore: new T.SphereGeometry(0.085, 12, 10),
      fin: fin, canard: canard,
      fIn: new T.ConeGeometry(0.075, 0.42, 12, 1, true),
      fMid: new T.ConeGeometry(0.12, 0.75, 14, 1, true),
      fOut: new T.ConeGeometry(0.17, 1.15, 14, 1, true),
      puff: new T.SphereGeometry(1, 10, 8)
    };
    try { const set = S._sharedGeo || (S._sharedGeo = new Set()); Object.keys(_missileGeo).forEach(function (k) { set.add(_missileGeo[k]); }); } catch (e) {}
    return _missileGeo;
  }

  // 미사일 메시 프레임 갱신: 비행 방향으로 기수 회전·롤 + 추진 화염 깜빡임/잔상
  function updateMissileMesh(p, m, dt, x, y, z) {
    const ud = m.userData;
    let dx = 0, dy = 0, dz = 0;
    if (ud.px != null) { dx = x - ud.px; dy = y - ud.py; dz = z - ud.pz; }
    ud.px = x; ud.py = y; ud.pz = z;
    const hlen = Math.hypot(dx, dz);
    if (hlen > 0.0008) {
      ud.yaw = Math.atan2(-dz, dx); ud.pitch = clamp(Math.atan2(dy, hlen), -0.9, 0.9);
    } else if (ud.yaw == null) {
      ud.yaw = (p.vx || 0) >= 0 ? 0 : Math.PI; ud.pitch = 0;
    }
    m.rotation.set(0, ud.yaw, ud.pitch || 0);
    if (ud.spin) ud.spin.rotation.x += dt * 13;
    const t = S.time;
    if (ud.flames) {
      const f1 = Math.sin(t * 47 + (p.x || 0) * 0.11), f2 = Math.sin(t * 83 + (p.y || 0) * 0.07);
      ud.flames.forEach(function (fl, i) {
        const k = 0.86 + 0.22 * f1 + 0.08 * f2 * (i === 0 ? 1 : 0.5);
        fl.scale.set(k, 0.9 + 0.25 * (f1 * 0.5 + 0.5) + i * 0.05, k);   // 로컬 y = 꼬리 방향 길이
        fl.material.opacity = fl.userData.baseOp * (0.8 + 0.2 * f2);
      });
    }
    if (ud.puffs) {
      ud.puffs.forEach(function (pf, i) {
        const k = 0.8 + 0.3 * Math.sin(t * 36 + i * 1.9);
        pf.scale.setScalar(pf.userData.baseS * k);
        pf.material.opacity = pf.userData.baseOp * (0.75 + 0.25 * Math.sin(t * 40 + i * 2.3));
      });
    }
    if (ud.engine && ud.engine.material) ud.engine.material.opacity = 0.85 + 0.15 * Math.sin(t * 60);
  }

  function makeProjMesh(p) {
    const g = new T.Group();
    const c = p.color || '#ffd166';
    const fm = fxMat(c, 1, true); fm.__fx = true;
    if (p.kind === 'arrow') {
      const sh = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.72, 6), fm); sh.rotation.z = Math.PI / 2; g.add(sh);
      const tip = new T.Mesh(new T.ConeGeometry(0.06, 0.18, 8), fxMat('#ffffff', 1, true)); tip.material.__fx = true; tip.rotation.z = -Math.PI / 2; tip.position.x = 0.42; g.add(tip);
    } else if (p.kind === 'missile') {
      // 정밀 유도 미사일: 뾰족한 원뿔 탄두 + 메탈 바디·조인트 밴드 + 꼬리 날개 4매·전방 카나드 + 발광 추진기·화염 꼬리 잔상
      const bodyMat = H3.mat('#c6d1e2', { metal: 0.92, rough: 0.26 });
      const tipMat = H3.mat('#eef4ff', { metal: 0.95, rough: 0.14 });
      const darkMat = H3.mat('#232a3a', { metal: 0.85, rough: 0.4 });
      const MG = missileGeo();
      const spin = new T.Group(); spin.rotation.x = rand(0, Math.PI * 2); g.add(spin);   // 비행 롤 그룹
      const nose = new T.Mesh(MG.nose, tipMat); nose.rotation.z = -Math.PI / 2; nose.position.x = 0.52; spin.add(nose);
      const body = new T.Mesh(MG.body, bodyMat); body.rotation.z = Math.PI / 2; spin.add(body);
      const band = new T.Mesh(MG.band, fxMat(c, 0.95, true)); band.material.__fx = true; band.rotation.y = Math.PI / 2; band.position.x = 0.31; spin.add(band);
      const mid = new T.Mesh(MG.mid, darkMat); mid.rotation.z = Math.PI / 2; mid.position.x = 0.08; spin.add(mid);
      const nozzle = new T.Mesh(MG.nozzle, darkMat); nozzle.rotation.z = Math.PI / 2; nozzle.position.x = -0.38; spin.add(nozzle);
      for (let i = 0; i < 4; i++) {
        const fin = new T.Mesh(MG.fin, bodyMat); fin.rotation.x = i * Math.PI / 2; spin.add(fin);
        const can = new T.Mesh(MG.canard, tipMat); can.rotation.x = i * Math.PI / 2 + Math.PI / 4; spin.add(can);
      }
      // 후면 발광 추진기(노즐 글로우 링 + 엔진 코어)
      const engRing = new T.Mesh(MG.engRing, fxMat('#fff1c8', 0.95, true)); engRing.material.__fx = true; engRing.rotation.y = Math.PI / 2; engRing.position.x = -0.45; g.add(engRing);
      const engine = new T.Mesh(MG.engCore, fxMat('#fff3c4', 0.95, true)); engine.material.__fx = true; engine.position.x = -0.44; g.add(engine);
      // 화염 꼬리: 외곽 시스 → 컬러 플레임 → 백열 코어
      const flames = [];
      [[MG.fOut, c, 0.24, -0.44 - 0.575], [MG.fMid, c, 0.62, -0.44 - 0.375], [MG.fIn, '#fff7dd', 0.95, -0.44 - 0.21]].forEach(function (f) {
        const m2 = new T.Mesh(f[0], fxMat(f[1], f[2], true)); m2.material.__fx = true; m2.rotation.z = Math.PI / 2; m2.position.x = f[3];
        m2.userData.baseOp = f[2]; g.add(m2); flames.push(m2);
      });
      // 꼬리 잔상(뒤로 갈수록 작고 흐려지는 후광 3단)
      const puffs = [];
      [[-1.02, 0.11, 0.34], [-1.34, 0.085, 0.22], [-1.62, 0.06, 0.13]].forEach(function (q) {
        const pf = new T.Mesh(MG.puff, fxMat(c, q[2], true)); pf.material.__fx = true; pf.position.x = q[0]; pf.scale.setScalar(q[1]);
        pf.userData.baseS = q[1]; pf.userData.baseOp = q[2]; g.add(pf); puffs.push(pf);
      });
      g.userData.spin = spin; g.userData.flames = flames; g.userData.puffs = puffs; g.userData.engine = engine;
    } else if (p.kind === 'shield') {
      const d = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.08, 20), fxMat(c, 0.95, true)); d.material.__fx = true; d.rotation.x = Math.PI / 2; g.add(d);
      const r = new T.Mesh(new T.TorusGeometry(0.34, 0.04, 6, 20), fxMat('#ffffff', 0.9, true)); r.material.__fx = true; g.add(r);
    } else if (p.kind === 'hammer') {
      const hd = new T.Mesh(new T.BoxGeometry(0.36, 0.24, 0.24), fxMat('#cfd9e8', 1, false)); hd.material.__fx = true; g.add(hd);
      const hd2 = new T.Mesh(new T.BoxGeometry(0.38, 0.07, 0.26), fxMat(c, 1, true)); hd2.material.__fx = true; g.add(hd2);
      const hl = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.5, 6), fxMat('#6b4423', 1, false)); hl.material.__fx = true; hl.position.x = -0.3; hl.rotation.z = Math.PI / 2; g.add(hl);
    } else if (p.kind === 'arc') {
      const s = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), fm); g.add(s);
      const t = new T.Mesh(new T.ConeGeometry(0.09, 0.42, 8), fxMat(c, 0.55, true)); t.material.__fx = true; t.rotation.z = Math.PI / 2; t.position.x = -0.25; g.add(t);
    } else if (p.kind === 'vision' || p.kind === 'doomorb') {
      const s = new T.Mesh(new T.SphereGeometry(p.kind === 'vision' ? 0.13 : 0.16, 10, 8), fm); g.add(s);
      const t = new T.Mesh(new T.CylinderGeometry(0.05, 0.02, 0.6, 8), fxMat(c, 0.5, true)); t.material.__fx = true; t.rotation.z = Math.PI / 2; t.position.x = -0.32; g.add(t);
    } else if (p.kind === 'mystic') {
      // 닥터 스트레인지: 오렌지 비전 에너지탄 + 회전 마법진 링 (3D)
      const big = (p.radius || 22) > 26;
      const s = new T.Mesh(new T.SphereGeometry(big ? 0.24 : 0.16, 12, 10), fm); g.add(s);
      const core = new T.Mesh(new T.SphereGeometry(big ? 0.12 : 0.08, 8, 6), fxMat('#fff3c4', 1, true)); core.material.__fx = true; g.add(core);
      const ring = new T.Mesh(new T.TorusGeometry(big ? 0.36 : 0.26, 0.035, 6, 20), fxMat('#ffd166', 0.95, true)); ring.material.__fx = true; ring.rotation.y = Math.PI / 2; g.add(ring);
      const trail = new T.Mesh(new T.ConeGeometry(big ? 0.16 : 0.1, 0.7, 8), fxMat(c, 0.55, true)); trail.material.__fx = true; trail.rotation.z = Math.PI / 2; trail.position.x = -0.42; g.add(trail);
    } else {
      const s = new T.Mesh(new T.SphereGeometry(Math.max(0.1, (p.radius || 18) / 160), 10, 8), fm); g.add(s);
    }
    markFxGeo(g);
    return g;
  }

  /* ---------------- 이펙트 빌더 ---------------- */
  function makeFx(fx, B) {
    const c = fx.color || '#ffd166';
    const X = wx(fx.x || 0), Z = wz(fx.depth != null ? fx.depth : 0.55), Y = wy(fx.z || 0);
    const kind = fx.kind;
    const Rraw = (fx.r || 80) / UNIT;
    const rCap = (kind === 'ring' || kind === 'warning') ? 2.8 : (kind === 'magicCircle' || kind === 'cracks' || kind === 'crater') ? 2.2 : (kind === 'orbit') ? 2.0 : 1.5;
    const R = Math.min(rCap, Rraw);
    const g = new T.Group(); g.position.set(X, 0, Z);
    let update = null;
    if (kind === 'ring') {
      const ring = flatRing(c, 0.8, true); ring.material.__fx = true; ring.position.y = 0.04; g.add(ring);
      const ring2 = flatRing('#ffffff', 0.4, true); ring2.material.__fx = true; ring2.position.y = 0.06; g.add(ring2);
      update = function (p) { const s = R * (0.25 + 0.85 * p); ring.scale.set(s, s, s); ring.material.opacity = (1 - p) * 0.62; ring2.scale.set(s * 0.82, s * 0.82, s * 0.82); ring2.material.opacity = (1 - p) * 0.28; };
    } else if (kind === 'impact') {
      const d = flatDisc(c, 0.3, true); d.material.__fx = true; d.position.y = 0.05; g.add(d);
      const ir = flatRing(c, 0.9, true); ir.material.__fx = true; ir.position.y = 0.07; g.add(ir);
      const s0 = glowSphere('#ffffff', 0.28); s0.material.__fx = true; s0.position.y = Math.max(0.2, Y); g.add(s0);
      update = function (p) { const s = R * (1.0 + p * 0.4); d.scale.set(s * 2, s * 2, 1); d.material.opacity = (1 - p) * 0.28; const rs = R * (0.5 + p * 1.15); ir.scale.set(rs, rs, rs); ir.material.opacity = (1 - p) * 0.75; const ss = R * (0.55 - p * 0.38); s0.scale.setScalar(Math.max(0.05, ss)); s0.material.opacity = (1 - p) * 0.26; };
    } else if (kind === 'explosion') {
      const sp = glowSphere(c, 0.32); sp.material.__fx = true; g.add(sp);
      const sp2 = glowSphere('#ffffff', 0.16); sp2.material.__fx = true; g.add(sp2);
      const exRing = flatRing(c, 0.85, true); exRing.material.__fx = true; exRing.position.y = 0.05; g.add(exRing);
      g.position.y = Math.max(0.15, Y);
      update = function (p) { const s = R * (0.3 + p * 0.92); sp.scale.setScalar(s); sp.material.opacity = (1 - p) * 0.24; sp2.scale.setScalar(s * 0.42); sp2.material.opacity = (1 - p) * 0.1; const rs = R * (0.45 + p * 1.3); exRing.scale.set(rs, rs, rs); exRing.material.opacity = (1 - p) * 0.6; };
    } else if (kind === 'slash') {
      const m = new T.Mesh(new T.TorusGeometry(0.42, 0.07, 6, 20, Math.PI), fxMat(c, 0.9, true)); m.material.__fx = true;
      g.add(m); g.position.y = Math.max(0.6, Y);
      const dir = fx.dir || 1; m.rotation.y = dir > 0 ? 0 : Math.PI;
      update = function (p) { const s = (R || 0.7) * (0.8 + p * 0.8); m.scale.set(s, s, s); m.material.opacity = (1 - p) * 0.9; m.rotation.z = -0.8 + p * 1.6; };
    } else if (kind === 'beam') {
      // 레이저/빔: 고휘도 흰색 코어 + 2겹 발광 에너지 시스 + 빔을 따라 흐르는 에너지 링 + 총구·착탄 스파크
      const len = (fx.len || 600) / UNIT, w = Math.min(fx.big ? 0.56 : 0.42, Math.max(0.08, (fx.w || 60) / UNIT / 2)), dir = fx.dir || 1;
      const cy = Math.max(0.5, Y), x0 = (fx.x / UNIT) + dir * 0.06, x1 = x0 + dir * len;
      const beam = new T.Group();
      function layer(rad, color, op, normalBlend) {
        const mat = normalBlend
          ? new T.MeshBasicMaterial({ color: new T.Color(color), transparent: true, opacity: op, depthWrite: false, side: T.FrontSide, blending: T.NormalBlending })
          : fxMat(color, op, true);
        mat.__fx = true; mat.toneMapped = false;   // 발광 색을 톤매핑에 희석되지 않게 원색 유지
        const m = new T.Mesh(new T.CylinderGeometry(rad, rad, len, 18, 1, true), mat);
        m.rotation.z = Math.PI / 2; m.position.set(x0 + dir * len / 2, cy, Z); beam.add(m); return m;
      }
      const outer = layer(w * 1.06, c, 0.16);            // 외곽 발광 헤일로(가산)
      // 에너지 시스: 원 색상의 채도를 올려 또렷한 색 실린더로(흰 코어와 확실히 대비)
      let sheathCol = c; try { sheathCol = new T.Color(c); sheathCol.offsetHSL(0, 0.2, -0.05); } catch (e) { sheathCol = c; }
      const sheath = layer(w * 0.68, sheathCol, 0.5, true);
      const core = layer(w * 0.20, '#ffffff', 0.82);     // 고휘도 흰색 코어
      // 빔을 따라 흐르는 에너지 링(빔 축과 수직인 토러스)
      const rings = [];
      const ringN = fx.big ? 10 : 6;
      for (let i = 0; i < ringN; i++) {
        const big = i % 2 === 0;
        const rm = fxMat(i % 4 === 0 ? '#ffffff' : c, 0.9, true); rm.__fx = true; rm.toneMapped = false;
        const ring = new T.Mesh(new T.TorusGeometry(w * (big ? 0.96 : 0.72), Math.max(0.016, w * (big ? 0.07 : 0.052)), 6, 22), rm);
        ring.rotation.y = Math.PI / 2; ring.userData.phase = i / ringN; beam.add(ring); rings.push(ring);
      }
      // 총구 스파크
      const muzzle = new T.Mesh(new T.SphereGeometry(w * 0.9, 12, 10), fxMat(c, 0.85, true)); muzzle.material.__fx = true; muzzle.position.set(x0, cy, Z); beam.add(muzzle);
      const muzzleCore = new T.Mesh(new T.SphereGeometry(w * 0.42, 10, 8), fxMat('#ffffff', 0.95, true)); muzzleCore.material.__fx = true; muzzleCore.position.set(x0, cy, Z); beam.add(muzzleCore);
      // 착탄 스파크: 중심 섬광 + 방사형 스파이크 6개 + 퍼지는 충격 링
      const hitGlow = new T.Mesh(new T.SphereGeometry(w * 0.62, 14, 10), fxMat('#ffffff', 0.9, true)); hitGlow.material.__fx = true; hitGlow.position.set(x1, cy, Z); beam.add(hitGlow);
      const hitRing = new T.Mesh(new T.TorusGeometry(w * 0.75, Math.max(0.016, w * 0.07), 6, 24), fxMat(c, 0.8, true)); hitRing.material.__fx = true; hitRing.rotation.y = Math.PI / 2; hitRing.position.set(x1, cy, Z); beam.add(hitRing);
      const spikes = [];
      const spikeGeo = new T.ConeGeometry(Math.max(0.03, w * 0.14), w * 1.5, 6); spikeGeo.translate(0, w * 0.75, 0);
      for (let i = 0; i < 6; i++) {
        const sp = new T.Mesh(spikeGeo, fxMat(i % 2 ? c : '#ffffff', 0.85, true)); sp.material.__fx = true;
        sp.rotation.x = i / 6 * Math.PI * 2 + 0.26; sp.position.set(x1, cy, Z); beam.add(sp); spikes.push(sp);
      }
      // [v7.13] 빔은 전용 지오메트리(실린더 3 + 토러스 10 + 스파크)를 만들고 일찍 return하느라 markFxGeo를 건너뛰었다
      //  → 필살기마다 지오메트리가 GPU에 쌓여(유니빔 1회 ≈ 17개, 변형 4연사 ≈ 136개) 느려지다 결국 WebGL 컨텍스트가 날아갔다. 제거 시 함께 해제한다.
      markFxGeo(beam);
      S.scene.add(beam);
      return { obj: beam, update: (function (parts, rings, spikes, len, dir, x0) { return function (p) {
        const grow = Math.min(1, p / 0.16), fade = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
        const vis = fade * grow, t = S.time;
        const flick = 1 + Math.sin(t * 46) * 0.07;
        parts.core.material.opacity = 0.85 * vis; parts.core.scale.set(flick, 1, flick);
        const sp1 = 0.88 + 0.12 * Math.sin(t * 31);
        parts.sheath.material.opacity = (0.44 + 0.1 * Math.sin(t * 27)) * vis; parts.sheath.scale.set(sp1, 1 + 0.03 * Math.sin(t * 22), sp1);
        parts.outer.material.opacity = 0.14 * vis * flick; const so = 1.05 + 0.09 * Math.sin(t * 19); parts.outer.scale.set(so, 1, so);
        // 흐르는 에너지 링: 총구 → 착탄점으로 이동하며 중간에서 가장 밝게
        for (let i = 0; i < rings.length; i++) {
          const r = rings[i], ph = (r.userData.phase + t * (fx.big ? 1.1 : 1.7)) % 1;
          r.position.set(x0 + dir * ph * len, parts.cy, parts.z);
          r.scale.setScalar(0.72 + 0.38 * Math.sin(ph * Math.PI));
          r.material.opacity = vis * Math.sin(ph * Math.PI) * 0.95;
        }
        // 총구 스파크
        parts.muzzle.scale.setScalar(0.85 + 0.3 * Math.sin(t * 52)); parts.muzzle.material.opacity = 0.8 * vis;
        parts.muzzleCore.scale.setScalar(0.85 + 0.25 * Math.sin(t * 60 + 1)); parts.muzzleCore.material.opacity = 0.95 * vis;
        // 착탄 스파크: 섬광 펄스 + 방사형 스파이크 + 퍼지는 링
        parts.hitGlow.scale.setScalar(0.75 + 0.45 * Math.abs(Math.sin(t * 40)) + 0.3 * grow); parts.hitGlow.material.opacity = 0.92 * vis;
        const rp = (t * 3.2) % 1; parts.hitRing.scale.setScalar(0.55 + rp * 1.2); parts.hitRing.material.opacity = vis * (1 - rp) * 0.85;
        for (let i = 0; i < spikes.length; i++) {
          const sp = spikes[i], k = 0.75 + 0.45 * Math.abs(Math.sin(t * 34 + i * 1.1));
          sp.scale.set(k, 0.8 + 0.5 * Math.abs(Math.sin(t * 28 + i)), k); sp.material.opacity = 0.85 * vis;
        }
      }; })({ core: core, sheath: sheath, outer: outer, muzzle: muzzle, muzzleCore: muzzleCore, hitGlow: hitGlow, hitRing: hitRing, cy: cy, z: Z }, rings, spikes, len, dir, x0), preAdded: true };
    } else if (kind === 'magicCircle') {
      if (Rraw < 0.8) {
        const d = flatDisc(c, 0.8, false, runeTex()); d.material.__fx = true; d.position.y = 0.06; g.add(d);
        const r = flatRing(c, 0.75, false); r.material.__fx = true; r.position.y = 0.05; g.add(r);
        update = function (p) { const s = R * 2 * (0.4 + 0.6 * Math.min(1, p * 2.2)); d.scale.set(s, s, 1); d.rotation.z += 0.06; d.material.opacity = 0.72 * (p > 0.75 ? (1 - p) / 0.25 : 1); r.scale.set(s * 0.56, s * 0.56, s * 0.56); r.material.opacity = 0.65 * (1 - p); };
      } else {
        // [v6.0] 3D 차원 마법진 — 회전 룬 디스크 2겹(역회전) + 상승 에너지 기둥 + 중심 글로우 + (큰 마법진) 반구 돔
        const d = flatDisc(c, 0.8, false, runeTex()); d.material.__fx = true; d.position.y = 0.06; g.add(d);
        const r = flatRing(c, 0.75, false); r.material.__fx = true; r.position.y = 0.05; g.add(r);
        const c2 = fx.color2 || '#ffffff';
        const d2 = flatDisc(c2, 0.55, false, runeTex()); d2.material.__fx = true; d2.position.y = 0.08; d2.rotation.z = Math.PI / 4; g.add(d2);
        const r2 = flatRing(c2, 0.7, true); r2.material.__fx = true; r2.position.y = 0.09; g.add(r2);
        const col = new T.Mesh(new T.CylinderGeometry(0.34, 0.78, 3.6, 16, 1, true), fxMat(c, 0.26, true)); col.material.__fx = true; col.position.y = 1.8; g.add(col);
        const glow = glowSphere(c, 0.3); glow.material.__fx = true; glow.position.y = 1.15; g.add(glow);
        let dome = null;
        if (Rraw >= 2.0 && S.quality !== 'low') { dome = new T.Mesh(new T.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), fxMat(c, 0.16, true)); dome.material.__fx = true; dome.position.y = 0.05; g.add(dome); }
        update = function (p, dt) {
          const s = R * 2 * (0.4 + 0.6 * Math.min(1, p * 2.2));
          const fade = p > 0.75 ? (1 - p) / 0.25 : 1;
          d.scale.set(s, s, 1); d.rotation.z += 0.06; d.material.opacity = 0.72 * fade;
          r.scale.set(s * 0.56, s * 0.56, s * 0.56); r.material.opacity = 0.65 * (1 - p);
          d2.scale.set(s * 0.72, s * 0.72, 1); d2.rotation.z -= 0.09; d2.material.opacity = 0.52 * fade;
          r2.scale.set(s * 0.34, s * 0.34, s * 0.34); r2.rotation.z += 0.04; r2.material.opacity = 0.55 * (1 - p);
          const ch = (2.6 + R * 0.9) * Math.min(1, p * 2.4);
          col.scale.set(0.7 + p * 0.3, ch / 3.6, 0.7 + p * 0.3); col.position.y = ch / 2; col.rotation.y += (dt || 0.016) * 1.8; col.material.opacity = 0.26 * fade * (0.8 + 0.2 * Math.sin(S.time * 14));
          glow.scale.setScalar(0.5 + p * 0.9); glow.material.opacity = 0.42 * fade;
          if (dome) { dome.scale.set(s * 0.52, s * 0.42, s * 0.52); dome.material.opacity = 0.18 * fade; dome.rotation.y += (dt || 0.016) * 0.9; }
        };
      }
    } else if (kind === 'cracks' || kind === 'crater') {
      const isCrater = kind === 'crater';
      const d = flatDisc(isCrater ? '#0a0d16' : c, isCrater ? 0.85 : 0.92, !isCrater, crackTex()); d.material.__fx = true; d.position.y = 0.035; g.add(d);
      const r = flatRing(isCrater ? '#ffb347' : c, 0.85, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      update = function (p) { const s = R * 2; d.scale.set(s, s, 1); const fade = isCrater ? Math.min(1, (1 - p) * 2.2) : (1 - p); d.material.opacity = (isCrater ? 0.82 : 0.9) * fade; r.scale.set(s * 0.56, s * 0.56, s * 0.56); r.material.opacity = (isCrater ? (1 - p) * 0.4 : (1 - p) * 0.7); };
    } else if (kind === 'bolt') {
      // [v6.0] 하늘 낙뢰 기둥 — 메인 낙뢰 + 백색 코어 + 지그재그 분기 번개 + 지면 충격 링/섬광
      const hgt = 14, rad = Math.max(0.09, (fx.r || 90) / UNIT * 0.085);
      const mainMat = fxMat(c, 0.95, true); mainMat.__fx = true;
      const coreMat = fxMat('#ffffff', 0.95, true); coreMat.__fx = true;
      const m = new T.Mesh(new T.CylinderGeometry(rad * 0.35, rad, hgt, 8, 1, true), mainMat); m.position.set(X, hgt / 2, Z); g.add(m);
      const core = new T.Mesh(new T.CylinderGeometry(rad * 0.14, rad * 0.42, hgt * 0.98, 6, 1, true), coreMat); core.position.set(X, hgt * 0.5, Z); g.add(core);
      const branches = [];
      const nBr = S.quality === 'low' ? 3 : 5;
      for (let i = 0; i < nBr; i++) {
        const bh = hgt * rand(0.32, 0.78), bm = fxMat(i % 2 ? '#ffffff' : c, 0.9, true); bm.__fx = true;
        const br = new T.Mesh(new T.CylinderGeometry(rad * 0.10, rad * 0.28, bh * 0.42, 5, 1, true), bm);
        const ang = rand(0, Math.PI * 2), off = rad * rand(0.7, 1.6);
        br.position.set(X + Math.cos(ang) * off, bh, Z + Math.sin(ang) * off * 0.5);
        br.rotation.z = Math.cos(ang) * rand(0.5, 0.95); br.rotation.x = Math.sin(ang) * rand(0.35, 0.8);
        g.add(br); branches.push(br);
      }
      const crown = new T.Mesh(new T.SphereGeometry(rad * 1.7, 10, 8), fxMat(c, 0.9, true)); crown.material.__fx = true; crown.position.set(X, 0.35, Z); g.add(crown);
      const fl = flatDisc('#ffffff', 0.95, true); fl.material.__fx = true; fl.position.y = 0.07; g.add(fl);
      const ring = flatRing(c, 0.9, true); ring.material.__fx = true; ring.position.y = 0.06; g.add(ring);
      update = function (p) {
        const flick = 1 + Math.sin(p * 46) * 0.28;
        m.scale.set(flick, 1, flick); mainMat.opacity = (1 - p) * 0.95;
        core.scale.set(1 + Math.sin(p * 60) * 0.35, 1, 1); coreMat.opacity = (1 - p) * 0.95;
        for (let i = 0; i < branches.length; i++) {
          const b = branches[i]; b.material.opacity = (1 - p) * (0.55 + 0.45 * Math.abs(Math.sin(S.time * 40 + i * 1.7)));
          b.scale.set(1, 0.7 + 0.5 * Math.abs(Math.sin(S.time * 34 + i)), 1);
        }
        crown.scale.setScalar(0.6 + p * 1.1); crown.material.opacity = (1 - p) * 0.8;
        const s = R * 2 * (0.6 + p * 0.85); fl.scale.set(s, s, 1); fl.material.opacity = (1 - p) * 0.9;
        ring.scale.set(s * 0.9, s * 0.9, s * 0.9); ring.material.opacity = (1 - p) * 0.8;
      };
    } else if (kind === 'portal') {
      // 공간 포탈 (원형 3D): 오렌지 마법진 + 보랏빛 공간 왜곡
      const pr = Math.min(1.6, Math.max(0.35, (fx.r || 46) / UNIT * 1.4));
      const disc = new T.Mesh(new T.CircleGeometry(pr, 24), fxMat(c, 0.55, true)); disc.material.__fx = true; disc.position.y = Math.max(0.5, Y); g.add(disc);
      const ring = new T.Mesh(new T.TorusGeometry(pr, 0.07, 8, 28), fxMat(c, 0.95, true)); ring.material.__fx = true; ring.position.y = Math.max(0.5, Y); g.add(ring);
      const ring2 = new T.Mesh(new T.TorusGeometry(pr * 0.72, 0.045, 6, 24), fxMat('#b06cff', 0.9, true)); ring2.material.__fx = true; ring2.position.y = Math.max(0.5, Y); g.add(ring2);
      update = function (p) {
        const sc = 0.55 + 0.55 * Math.min(1, p * 1.6);
        disc.scale.setScalar(sc); ring.scale.setScalar(sc); ring2.scale.setScalar(sc);
        ring.rotation.y += 0.12; ring2.rotation.y -= 0.1; disc.rotation.z += 0.05;
        const op = p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1;
        disc.material.opacity = 0.55 * op; ring.material.opacity = 0.95 * op; ring2.material.opacity = 0.9 * op;
      };
    } else if (kind === 'arrowRain') {
      const arrows = [];
      for (let i = 0; i < 9; i++) {
        const a = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.9, 5), fxMat(c, 0.95, true)); a.material.__fx = true;
        a.position.set(rand(-R, R), 5 + rand(0, 3), rand(-R, R)); a.rotation.z = rand(-0.15, 0.15); g.add(a); arrows.push(a);
      }
      update = function (p) { const y = (1 - p) * 6.5; arrows.forEach(function (a, i) { a.position.y = 0.4 + ((p + i * 0.07) % 1) * 3.2; a.material.opacity = 0.95 * (1 - p * 0.5); }); };
    } else if (kind === 'chain') {
      const p1 = new T.Vector3(wx(fx.x1), wy(fx.z1 || 50) + 0.4, wz(fx.d1)), p2 = new T.Vector3(wx(fx.x2), wy(fx.z2 || 50) + 0.4, wz(fx.d2));
      const len = p1.distanceTo(p2) || 0.1;
      const m = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, len, 6), fxMat(c, 0.95, true)); m.material.__fx = true;
      m.position.copy(p1).add(p2).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
      const grp = new T.Group(); grp.add(m); markFxGeo(grp); S.scene.add(grp);
      return { obj: grp, update: function (p) { m.material.opacity = (1 - p) * 0.95; }, preAdded: true };
    } else if (kind === 'guard') {
      const sp = new T.Mesh(new T.SphereGeometry(1, 18, 12), fxMat(c, 0.22, true)); sp.material.__fx = true; sp.scale.setScalar(1.35); sp.position.y = 1.1; g.add(sp);
      const wr = new T.Mesh(new T.TorusGeometry(1.25, 0.03, 6, 36), fxMat(c, 0.8, true)); wr.material.__fx = true; wr.rotation.x = Math.PI / 2; wr.position.y = 1.0; g.add(wr);
      markFxGeo(g);
      return { obj: g, follow: fx.follow, update: function (p, dt) { wr.rotation.z += dt * 2; sp.material.opacity = 0.16 + Math.abs(Math.sin(S.time * 4)) * 0.1; } };
    } else if (kind === 'dash') {
      const dir = fx.dir || 1;
      const m = new T.Mesh(new T.BoxGeometry(2.2, 0.24, 0.55), fxMat(c, 0.55, true)); m.material.__fx = true; m.position.set(dir * 0.8, Math.max(0.4, Y), 0); g.add(m);
      update = function (p) { m.scale.set(1 - p * 0.6, 1 - p * 0.5, 1 - p * 0.5); m.material.opacity = (1 - p) * 0.6; };
    } else if (kind === 'spawn') {
      const r = flatRing(c, 0.9, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      const b = glowSphere(c, 0.7); b.material.__fx = true; b.position.y = 0.8; g.add(b);
      update = function (p) { const s = 1.6 * (1 - p) + 0.2; r.scale.set(s, s, s); r.material.opacity = (1 - p) * 0.9; b.scale.setScalar(1.3 * p); b.material.opacity = (1 - p) * 0.7; };
    } else if (kind === 'warning') {
      const r = flatRing(c, 0.85, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      update = function (p) { const s = 1.9; r.scale.set(s, s, s); r.material.opacity = (0.35 + 0.5 * Math.abs(Math.sin(p * Math.PI * 5))); };
    } else if (kind === 'rareDrop' || kind === 'legendaryDrop') {
      const col = kind === 'legendaryDrop' ? '#ffb020' : '#ffd166';
      const pil = new T.Mesh(new T.CylinderGeometry(0.14, 0.24, 9, 12, 1, true), fxMat(col, 0.34, true)); pil.material.__fx = true; pil.position.y = 4.5; g.add(pil);
      const r = flatRing(col, 0.95, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      const r2 = flatRing('#ffffff', 0.8, true); r2.material.__fx = true; r2.position.y = 0.07; g.add(r2);
      const cr = new T.Mesh(new T.OctahedronGeometry(0.22, 0), fxMat(col, 1, true)); cr.material.__fx = true; cr.position.y = 1.4; g.add(cr);
      update = function (p) { const s = 1.0 + p * 1.1; r.scale.set(s, s, s); r2.scale.set(s * 0.6, s * 0.6, s * 0.6); r.material.opacity = (1 - p) * 0.78; r2.material.opacity = (1 - p) * 0.5; cr.rotation.y += 0.08; cr.position.y = 1.4 + Math.sin(p * Math.PI) * 0.8; pil.material.opacity = Math.sin(p * Math.PI) * 0.3; cr.material.opacity = 1 - p * 0.6; };
    } else if (kind === 'web') {
      // [v6.0] 스파이더맨 거미줄 3D 구속 — 8방향 방사 실 + 역회전 원형 실 2겹 + 수직 실 4줄 + 중심 코어
      const wr = Math.max(0.8, Math.min(1.6, (fx.r || 110) / UNIT * 0.9));
      const wm = fxMat(c || '#ffffff', 0.95, true); wm.__fx = true;
      const wm2 = fxMat(fx.color2 || '#ff5c5c', 0.85, true); wm2.__fx = true;
      const spokes = [], wrings = [];
      const nSp = S.quality === 'low' ? 6 : 8;
      for (let i = 0; i < nSp; i++) {
        const a = i / nSp * Math.PI * 2;
        const sp = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, wr, 4), i % 2 ? wm2 : wm);
        sp.rotation.z = Math.PI / 2; sp.rotation.y = -a;
        sp.position.set(Math.cos(a) * wr / 2, 0.9, Math.sin(a) * wr / 2 * 0.65);
        g.add(sp); spokes.push(sp);
      }
      for (let k = 0; k < 2; k++) {
        const rr = new T.Mesh(new T.TorusGeometry(wr * (k === 0 ? 0.55 : 0.92), 0.028, 5, 28), k === 0 ? wm2 : wm);
        rr.rotation.x = Math.PI / 2; rr.position.y = 0.55 + k * 0.7; rr.scale.set(1, 0.68, 1); g.add(rr); wrings.push(rr);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const v = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.9, 4), i % 2 ? wm : wm2);
        v.position.set(Math.cos(a) * wr * 0.72, 0.95, Math.sin(a) * wr * 0.72 * 0.65);
        g.add(v); spokes.push(v);
      }
      const coreW = glowSphere(c || '#ffffff', 0.25); coreW.material.__fx = true; coreW.position.y = 1.0; g.add(coreW);
      update = function (p, dt) {
        const e = 1 - Math.pow(1 - Math.min(1, p * 1.9), 3);
        const sc = 0.25 + e * 0.82;
        g.scale.set(sc, 0.4 + e * 0.6, sc);
        g.rotation.y += (dt || 0.016) * 2.0;
        const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        wm.opacity = 0.95 * fade; wm2.opacity = 0.9 * fade;
        for (let i = 0; i < wrings.length; i++) { wrings[i].rotation.z += (dt || 0.016) * (i === 0 ? 1.6 : -1.1); }
        coreW.material.opacity = 0.65 * fade * (0.7 + 0.3 * Math.sin(S.time * 26));
        coreW.scale.setScalar(0.8 + 0.35 * Math.sin(S.time * 20));
      };
    } else if (kind === 'ultShield') {
      // [v6.0] 회전 방패 — 시전자 주위를 도는 3D 방패 3장 + 에너지 돔 + 지면 링
      const ring = flatRing(c, 0.9, true); ring.material.__fx = true; ring.position.y = 0.05; g.add(ring);
      const sh = new T.Mesh(new T.CylinderGeometry(1.05, 1.05, 1.9, 24, 1, true), fxMat(c, 0.09, false)); sh.material.__fx = true; sh.position.y = 1.0; g.add(sh);
      const dome = new T.Mesh(new T.SphereGeometry(1.25, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), fxMat(c, 0.07, false)); dome.material.__fx = true; dome.position.y = 0.9; g.add(dome);
      const shields = [];
      const shGeo = new T.CylinderGeometry(0.42, 0.42, 0.08, 18); shGeo.rotateX(Math.PI / 2);
      const rimGeo = new T.TorusGeometry(0.42, 0.05, 6, 22);
      const starGeo = new T.TorusGeometry(0.2, 0.03, 5, 16);
      const nSh = S.quality === 'low' ? 2 : 3;
      for (let i = 0; i < nSh; i++) {
        const sg = new T.Group();
        const body = new T.Mesh(shGeo, fxMat('#dfeeff', 0.9, false)); body.material.__fx = true; sg.add(body);
        const rim = new T.Mesh(rimGeo, fxMat(i === 1 ? '#ffffff' : c, 0.95, true)); rim.material.__fx = true; sg.add(rim);
        const star = new T.Mesh(starGeo, fxMat('#ffd166', 0.95, true)); star.material.__fx = true; star.position.z = 0.055; sg.add(star);
        sg.userData.a = i / nSh * Math.PI * 2;
        g.add(sg); shields.push(sg);
      }
      update = function (p, dt) {
        const e = 1 - Math.pow(1 - p, 2);
        const s = 1.9 + e * 0.9; ring.scale.set(s, s, s); ring.material.opacity = (1 - p) * 0.95;
        sh.material.opacity = (1 - p) * 0.11; sh.scale.set(1 + p * 0.28, 1, 1 + p * 0.28);
        dome.scale.setScalar(0.7 + e * 0.55); dome.rotation.y += (dt || 0.016) * 2.4; dome.material.opacity = (0.09 + 0.05 * Math.sin(S.time * 12)) * (1 - p);
        const R = 1.15 + e * 0.55;
        const fade = Math.min(1, (1 - p) * 1.6);
        for (let i = 0; i < shields.length; i++) {
          const sg = shields[i]; const a = sg.userData.a + p * 7.5 + S.time * 3.2;
          sg.position.set(Math.cos(a) * R, 1.15 + Math.sin(a * 2 + i) * 0.22, Math.sin(a) * R * 0.62);
          sg.rotation.y = -a + Math.PI / 2; sg.rotation.z = 0.2 * Math.sin(a * 2);
          sg.scale.setScalar(0.9 + 0.15 * Math.sin(S.time * 22 + i));
          sg.visible = p < 0.94;
          for (let c2 = 0; c2 < sg.children.length; c2++) { const mm = sg.children[c2].material; if (mm && mm.__fx) mm.opacity = fade * (c2 === 0 ? 0.85 : 0.95); }
        }
        sh.visible = p < 0.97; dome.visible = p < 0.97; ring.visible = p < 0.99;
      };
    } else if (kind === 'muzzle') {
      const sp = glowSphere(c, 0.95); sp.material.__fx = true; sp.position.y = Math.max(0.5, Y); g.add(sp);
      update = function (p) { sp.scale.setScalar(0.4 + p * 0.5); sp.material.opacity = (1 - p) * 0.95; };
    } else if (kind === 'charge') {
      const sp = glowSphere(c, 0.45); sp.material.__fx = true; sp.position.y = 1.1; g.add(sp);
      const r = flatRing(c, 0.85, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      update = function (p) { sp.scale.setScalar(0.4 + p * 1.2); sp.material.opacity = 0.22 + p * 0.3; const s = 2.2 - p * 1.2; r.scale.set(s, s, s); r.material.opacity = 0.45 + p * 0.4; };
    } else if (kind === 'core') {
      const sp = glowSphere(c, 0.45); sp.material.__fx = true; sp.position.y = 1.6; g.add(sp);
      const rk = new T.Mesh(new T.TorusGeometry(0.6, 0.06, 8, 28), fxMat('#c9d6e6', 0.9, true)); rk.material.__fx = true; rk.position.y = 1.6; g.add(rk);
      update = function (p) { const s = 0.8 + p * 1.15; sp.scale.setScalar(s); sp.material.opacity = 0.18 + 0.14 * Math.sin(p * 14); rk.scale.setScalar(1 + p * 1.3); rk.rotation.x = p * 8; rk.rotation.y = p * 6; rk.material.opacity = 0.9; };
    } else if (kind === 'orbit') {
      const s1 = glowSphere(c, 0.6); s1.material.__fx = true; g.add(s1);
      for (let i = 0; i < 4; i++) {
        const o = glowSphere(i % 2 ? '#ffffff' : c, 0.8); o.material.__fx = true; g.add(o);
        o.userData.a = i / 4 * Math.PI * 2;
      }
      update = function (p) {
        const R2 = R * (0.6 + p * 1.4);
        g.children.forEach(function (o, i) {
          if (i === 0) { o.position.y = 1.2; o.scale.setScalar(0.45 + Math.sin(p * 20) * 0.1); o.material.opacity = 0.45 * (1 - p * 0.4); return; }
          const a = o.userData.a + p * 9; o.position.set(Math.cos(a) * R2, 1.2 + Math.sin(a * 2) * 0.4, Math.sin(a) * R2); o.scale.setScalar(0.24); o.material.opacity = 0.75 * (1 - p * 0.5);
        });
      };
    } else if (kind === 'energyCollapse') {
      // 보스 처치: 에너지가 중심으로 수축했다가 백색 섬광으로 소멸
      const core = glowSphere(c, 0.8); core.material.__fx = true; core.position.y = 1.5; g.add(core);
      const sheath = new T.Mesh(fxGeo('cyl'), fxMat(c, 0.52, true)); sheath.material.__fx = true; sheath.position.y = 1.5; g.add(sheath);
      const r1 = flatRing(c, 0.9, true); r1.material.__fx = true; r1.position.y = 0.06; g.add(r1);
      const r2 = flatRing('#ffffff', 0.8, true); r2.material.__fx = true; r2.position.y = 0.09; g.add(r2);
      update = function (p, dt) {
        const suck = Math.min(1, p / 0.62);
        const burst = p > 0.62 ? (p - 0.62) / 0.38 : 0;
        const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
        const s = 1.9 * (1 - suck * 0.85) + 0.1;
        core.scale.setScalar(s * (1.4 + burst * 9));
        core.material.opacity = (0.75 * (1 - suck * 0.2) + burst * 0.6) * fade;
        sheath.scale.set(2.7 * s, 3.1 * s, 2.7 * s);
        sheath.rotation.y += dt * (2.4 + suck * 5);
        sheath.material.opacity = (0.45 * (1 - suck * 0.85) + burst * 0.3) * fade;
        const rs = 2.4 * (1 - suck * 0.72) + burst * 3.6;
        r1.scale.set(rs, rs, rs); r1.rotation.z += dt * 2.2; r1.material.opacity = (0.75 * (1 - burst * 0.3)) * fade;
        r2.scale.set(rs * 0.65, rs * 0.65, rs * 0.65); r2.rotation.z -= dt * 3.2; r2.material.opacity = 0.68 * fade;
      };
    } else if (kind === 'bossDebris') {
      // 보스 처치: 장갑/에너지 파편이 사방으로 튀어 중력 낙하
      const count = S.quality === 'low' ? Math.min(10, fx.count || 12) : (fx.count || 18);
      const mat = fxMat(c, 0.95, true); mat.__fx = true;
      const matDark = fxMat('#1a2233', 0.95, false); matDark.__fx = true;
      const pieces = [];
      for (let i = 0; i < count; i++) {
        const mesh = new T.Mesh(i % 3 === 0 ? fxGeo('octa') : fxGeo('box'), i % 4 === 0 ? matDark : mat);
        const sc = rand(0.14, 0.42);
        mesh.scale.set(sc * rand(0.7, 1.5), sc * rand(0.6, 1.25), sc * rand(0.6, 1.2));
        mesh.position.set(rand(-0.3, 0.3), 0.9 + rand(0, 2.8), rand(-0.3, 0.3));
        mesh.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        mesh.userData = { vx: rand(-4.8, 4.8), vy: rand(2.6, 8.8), vz: rand(-3.2, 3.2), rx: rand(-7, 7), ry: rand(-7, 7), rz: rand(-7, 7) };
        g.add(mesh); pieces.push(mesh);
      }
      const rk = flatRing(c, 0.9, true); rk.material.__fx = true; rk.position.y = 0.05; g.add(rk);
      update = function (p, dt) {
        mat.opacity = Math.max(0, 1 - p * 1.1); matDark.opacity = Math.max(0, 1 - p * 0.9);
        for (let i = 0; i < pieces.length; i++) {
          const m = pieces[i], u = m.userData;
          u.vy -= 11.5 * dt;
          m.position.x += u.vx * dt; m.position.y += u.vy * dt; m.position.z += u.vz * dt;
          if (m.position.y < 0.12) { m.position.y = 0.12; u.vy *= -0.32; u.vx *= 0.62; u.vz *= 0.62; }
          m.rotation.x += u.rx * dt; m.rotation.y += u.ry * dt; m.rotation.z += u.rz * dt;
        }
        const s = 0.7 + p * 2.6; rk.scale.set(s, s, s); rk.material.opacity = Math.max(0, (1 - p) * 0.82);
      };
    } else if (kind === 'shockwave') {
      // [v4.1] 3D 충격파 — 확산 링 2겹 + 지면 디스크 + 상승 충격파 벽(wall)
      const rr = Math.min(7, Math.max(0.45, (fx.r || 300) / UNIT));
      const ring = flatRing(c, 0.95, true); ring.material.__fx = true; ring.position.y = 0.05; g.add(ring);
      const ring2 = flatRing('#ffffff', 0.6, true); ring2.material.__fx = true; ring2.position.y = 0.08; g.add(ring2);
      const disc = flatDisc(c, 0.24, true); disc.material.__fx = true; disc.position.y = 0.03; g.add(disc);
      const wallMat = fxMat(c, 0.34, true); wallMat.__fx = true; wallMat.side = T.DoubleSide;
      const wall = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 36, 1, true), wallMat); wall.position.y = 0.5; g.add(wall);
      S.stats.shockwaves++;
      update = function (p, dt) {
        const e = 1 - Math.pow(1 - p, 3);
        const s = rr * (0.12 + 0.92 * e);
        ring.scale.set(s, s, s); ring.material.opacity = (1 - p) * 0.9;
        ring2.scale.set(s * 0.72, s * 0.72, s * 0.72); ring2.material.opacity = (1 - p) * 0.55;
        disc.scale.set(s * 2, s * 2, 1); disc.material.opacity = (1 - p) * 0.22;
        const hh = Math.max(0.1, (fx.h || 1.8) * (0.4 + 0.8 * e)) * (1 - p * 0.35);
        wall.scale.set(s, hh, s); wall.position.y = hh / 2; wallMat.opacity = (1 - p) * 0.34; wall.rotation.y += (dt || 0.016) * 1.6;
      };
    } else if (kind === 'dust') {
      const r = flatRing(c, 0.52, false); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      const b = flatDisc(c, 0.26, false); b.material.__fx = true; b.position.y = 0.035; g.add(b);
      update = function (p) { const s = 1.3 + p * 1.4; r.scale.set(s, s, s); b.scale.set(s * 1.15, s * 1.15, 1); r.material.opacity = (1 - p) * 0.5; b.material.opacity = (1 - p) * 0.25; };
    }
    if (!update) return null;
    markFxGeo(g);
    S.scene.add(g);
    return { obj: g, update: update };
  }

  /* ---------------- 챕터별 배경 분위기 / 조명 테마 ---------------- */
  function applyTheme(chapterId) {
    if (!S.supported || !S.scene) return;
    try { if (S.gsapState && S.gsapState.lightTl) { S.gsapState.lightTl.kill(); S.gsapState.lightTl = null; } if (S.gsapState) S.gsapState.baseLights = null; } catch (e) {}
    const D = global.GAME_DATA || {};
    const th = (D.CHAPTER_THEMES && (D.CHAPTER_THEMES[chapterId] || D.CHAPTER_THEMES[1])) || null;
    S.themeId = chapterId;
    // [INFINITY WAR] 테마 전환 시 인피니티 전용 배경 오브젝트 정리
    if (S.iwBackdrop) { try { S.scene.remove(S.iwBackdrop); disposeObj(S.iwBackdrop); } catch (e) {} S.iwBackdrop = null; S.iwRings = null; }
    if (!th || !th.d3) return;
    if (th.iwFx && D.CHAPTER_THEMES[chapterId] && D.CHAPTER_THEMES[chapterId] === th && chapterId !== 1) buildIwBackdrop(th);
    const t3 = th.d3;
    S.theme = th;
    try {
      S.scene.background = new T.Color(t3.bg);
      if (S.scene.fog) { S.scene.fog.color.set(t3.fog); if (t3.near != null) S.scene.fog.near = t3.near; if (t3.far != null) S.scene.fog.far = t3.far; }
      if (S.hemi) { S.hemi.color.set(t3.hemiSky); S.hemi.groundColor.set(t3.hemiGround); S.hemi.intensity = t3.hemiInt; }
      if (S.keyLight) { S.keyLight.color.set(t3.key); S.keyLight.intensity = t3.keyInt; }
      if (S.rimLight) { S.rimLight.color.set(t3.rim); S.rimLight.intensity = t3.rimInt; }
      if (S.fillLight) { S.fillLight.color.set(t3.rim || '#73d8ff'); S.fillLight.intensity = 0.62 + Math.min(1, (t3.hemiInt || 1)) * 0.3; }
      if (S.heroRimLight) { S.heroRimLight.color.set(t3.rim || '#ffd28a'); S.heroRimLight.intensity = 3.0 + (t3.rimInt || 1.6) * 0.9; }
      if (S.groundBounce) { S.groundBounce.color.set(t3.hemiGround || '#5f86ff'); S.groundBounce.intensity = 1.9 + (t3.hemiInt || 1) * 0.5; }
      // [2027-01-01] 테마별 따뜻한 역광 + 지평선 글로우 + 대기 먼지 색 정합 · 바닥 알베도 톤 보정
      if (S.backLight) { S.backLight.color.copy(new T.Color(t3.rim || '#ff8a5c')).lerp(new T.Color('#ffb070'), 0.55); S.backLight.intensity = 0.95 + (t3.rimInt || 1) * 0.55; }
      if (S.horizonGlow) { S.horizonGlow.material.color.copy(new T.Color(t3.rim || '#ff8a4a')).lerp(new T.Color('#ffb070'), 0.5); S.horizonGlow.material.opacity = (0.30 + Math.min(0.26, (t3.rimInt || 1) * 0.14)) * (S.quality === 'low' ? 0.7 : 1); }
      if (S.motes) { S.motes.mat.color.copy(new T.Color(t3.key || '#ffe2b8')).lerp(new T.Color('#ffc27a'), 0.5); }
      if (S.floorSheen && S.floorSheen.material) { S.floorSheen.material.color.copy(new T.Color(t3.key || '#ffd9a8')).lerp(new T.Color(t3.rim || '#ff8a5c'), 0.45); S.floorSheen.material.opacity = 0.20 + Math.min(0.16, (t3.keyInt || 2.7) * 0.045); }
      if (S.sparks) { S.sparks.mat.color.copy(new T.Color(t3.key || '#ffe2b8')).lerp(new T.Color(t3.rim || '#ffb070'), 0.6); }
      if (S.gmat && S.gmat.color) { S.gmat.color.set(t3.ground || '#ffffff').multiplyScalar(0.62); }
      if ('environmentIntensity' in S.scene) S.scene.environmentIntensity = 0.42 + Math.min(1.4, (t3.keyInt || 2.7)) * 0.08;
      if (S.moon && S.moon.material) S.moon.material.color.set(t3.moon);
      // (바닥 알베도 톤은 위 applyTheme 상단에서 보정)
      if (S.skyMats) S.skyMats.forEach(function (m, i) { if (m && m.emissive) m.emissive.set(t3.win[i] || t3.win[0]); });
      if (S.renderer) S.renderer.toneMappingExposure = t3.exposure != null ? t3.exposure : 1.12;
      if (S.farSkyMat) { try { S.farSkyMat.color.copy(new T.Color(t3.bg || '#070b18')).lerp(new T.Color(t3.rim || '#5fe6ff'), 0.16); } catch (e2) {} }
      // [v7.4] 도시 빌딩 윤곽·야광 안개·초원경 색을 테마에 맞춰 동기화
      try {
        if (S.cityEdgeMat) S.cityEdgeMat.color.copy(new T.Color(t3.rim || t3.win[2] || '#8fdcff')).lerp(new T.Color('#ffffff'), 0.25);
        if (S.ultraSkyMat) S.ultraSkyMat.color.copy(new T.Color(t3.bg || '#070b18')).lerp(new T.Color(t3.rim || '#5fe6ff'), 0.12);
        if (S.cityHazeMat) S.cityHazeMat.color.copy(new T.Color(t3.bg || '#070b18')).lerp(new T.Color(t3.rim || '#5fe6ff'), 0.35);
      } catch (e3) {}
    } catch (e) {}
    /* [2027-01-02 Meshy] 아레나 석주 색을 테마 강조색에 옅게 동기화 */
    try { if (global.HeroesPillar3D) global.HeroesPillar3D.applyTheme(S, th); } catch (ePt) { }
    buildThemeProps(chapterId, th);
  }

  /* =================================================================
   * [REBORN MAX] 스테이지 3D 환경 강화 — 테마별 입체 구조물을 GPU 인스턴싱으로 생성
   *  · 중경 구조물(뒤쪽 z -8~-11) + 전경 포석(앞쪽 z +7) + 발광 포인트 → 깊이감·원근감
   *  · 테마 전환 시 이전 구조물 그룹은 지오메트리/머티리얼까지 해제(누수 방지)
   * ================================================================= */
  function buildThemeProps(chapterId, th) {
    if (!S.supported || !S.scene || !th) return;
    try {
      if (S.themeProps) { try { S.scene.remove(S.themeProps); } catch (e) {} disposeObj(S.themeProps); S.themeProps = null; }
      S.stats.themeProps = 0; S.stats.themeBatches = 0;
      const t3 = th.d3 || {};
      const accent = new T.Color(th.accent || t3.rim || '#5fe6ff');
      const dark = new T.Color(t3.bg || '#070b18');
      const lowQ = S.quality === 'low';
      const iw = typeof chapterId === 'string';
      const kind = iw ? (th.iwFx === 'ruins' ? 'city' : th.iwFx === 'alien' ? 'lab' : th.iwFx === 'collapse' ? 'shadow' : th.iwFx === 'chrono' ? 'lab' : th.iwFx === 'celestial' ? 'ice' : 'cosmic')
        : ({ 1: 'city', 2: 'lab', 3: 'shadow', 4: 'desert', 5: 'ice', 6: 'cosmic' })[chapterId] || 'cosmic';
      const grp = new T.Group(); grp.name = 'themeProps'; S.themeProps = grp;
      const matBody = new T.MeshStandardMaterial({ color: dark.clone().lerp(accent, 0.22), roughness: 0.72, metalness: 0.32 }); matBody.__fx = true;
      const matTrim = new T.MeshStandardMaterial({ color: accent.clone(), emissive: accent.clone(), emissiveIntensity: 1.35, roughness: 0.35, metalness: 0.4 }); matTrim.__fx = true;
      const boxG = new T.BoxGeometry(1, 1, 1), cylG = new T.CylinderGeometry(0.5, 0.5, 1, 8), coneG = new T.ConeGeometry(0.5, 1, 6), octaG = new T.OctahedronGeometry(0.5, 0), dodeG = new T.DodecahedronGeometry(0.5, 0);
      [boxG, cylG, coneG, octaG, dodeG].forEach(function (g) { g.__fxGeo = true; });
      const dummy = new T.Object3D();
      let batches = 0, count = 0;
      function addInst(geo, mat, n, placer) {
        if (n <= 0) return;
        const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
        for (let i = 0; i < n; i++) { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); placer(dummy, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }
        im.instanceMatrix.needsUpdate = true; grp.add(im); batches++; count += n;
      }
      const nMid = lowQ ? 8 : 18, nFront = lowQ ? 4 : 10, nGlow = lowQ ? 5 : 12;
      const cidLen = String(chapterId).length;
      const spanX = function (i, n, jitter) { return -18 + (i / Math.max(1, n - 1)) * 84 + (rnd(i * 7.3 + jitter + cidLen) - 0.5) * 2.6; };
      if (kind === 'city') {
        addInst(boxG, matBody, nMid, function (d, i) {
          const w = 1.1 + rnd(i * 2.1 + 3) * 1.9, h = 0.7 + rnd(i * 3.3 + 5) * 2.2, dp = 1.0 + rnd(i * 1.7 + 1) * 1.2;
          d.position.set(spanX(i, nMid, 1), h * 0.5, -8.6 - rnd(i * 4.9 + 2) * 2.6); d.scale.set(w, h, dp); d.rotation.y = (rnd(i * 5.1 + 8) - 0.5) * 0.5;
        });
        addInst(cylG, matBody, nGlow, function (d, i) {
          const h = 3.4 + rnd(i * 2.7 + 9) * 1.6; d.position.set(spanX(i, nGlow, 11), h * 0.5, -7.4 - rnd(i * 3.1 + 4) * 1.2); d.scale.set(0.14, h, 0.14);
        });
        addInst(octaG, matTrim, nGlow, function (d, i) {
          const h = 3.4 + rnd(i * 2.7 + 9) * 1.6; d.position.set(spanX(i, nGlow, 11), h + 0.12, -7.4 - rnd(i * 3.1 + 4) * 1.2); d.scale.set(0.5, 0.5, 0.5); d.rotation.y = i * 0.7;
        });
        addInst(boxG, matBody, nFront, function (d, i) {
          d.position.set(spanX(i, nFront, 17), 0.22, 7.4 + rnd(i * 2.3 + 6) * 1.2); d.scale.set(1.6 + rnd(i * 1.3 + 2) * 1.2, 0.44, 0.5); d.rotation.y = (rnd(i * 3.7 + 5) - 0.5) * 0.3;
        });
      } else if (kind === 'lab') {
        addInst(cylG, matBody, nMid, function (d, i) {
          const h = 3.0 + rnd(i * 2.9 + 4) * 2.6; d.position.set(spanX(i, nMid, 2), h * 0.5, -9 - rnd(i * 4.3 + 3) * 2.2); d.scale.set(0.62 + rnd(i * 1.7 + 7) * 0.35, h, 0.62);
        });
        addInst(cylG, matTrim, nGlow, function (d, i) {
          const h = 1.4 + rnd(i * 2.2 + 8) * 1.8; d.position.set(spanX(i, nGlow, 12), h, -8.2 - rnd(i * 2.6 + 5) * 1.4); d.scale.set(0.82, 0.1, 0.82);
        });
        addInst(octaG, matTrim, nFront, function (d, i) {
          d.position.set(spanX(i, nFront, 19), 0.3, 7.5 + rnd(i * 2.8 + 9) * 0.9); d.scale.set(0.55, 0.55, 0.55); d.rotation.y = i * 0.9;
        });
      } else if (kind === 'shadow') {
        addInst(coneG, matBody, nMid, function (d, i) {
          const h = 2.2 + rnd(i * 3.1 + 6) * 3.4; d.position.set(spanX(i, nMid, 3), h * 0.5, -8.8 - rnd(i * 4.1 + 2) * 2.4); d.scale.set(0.9 + rnd(i * 1.9 + 3) * 0.6, h, 0.9); d.rotation.y = rnd(i * 2.3 + 8) * 3;
        });
        addInst(octaG, matTrim, nGlow, function (d, i) {
          d.position.set(spanX(i, nGlow, 13), 2.4 + rnd(i * 2.4 + 7) * 2.4, -7.6 - rnd(i * 3.3 + 1) * 1.6); d.scale.set(0.44, 0.44, 0.44); d.rotation.set(i * 0.5, i * 0.8, 0);
        });
        addInst(coneG, matBody, nFront, function (d, i) {
          d.position.set(spanX(i, nFront, 21), 0.3, 7.5 + rnd(i * 2.1 + 4) * 0.9); d.scale.set(0.5, 0.6, 0.5);
        });
      } else if (kind === 'desert') {
        addInst(dodeG, matBody, nMid, function (d, i) {
          const s = 1.2 + rnd(i * 2.6 + 4) * 1.8; d.position.set(spanX(i, nMid, 4), s * 0.4, -8.8 - rnd(i * 4.4 + 5) * 2.4); d.scale.set(s, s * 0.8, s); d.rotation.set(rnd(i * 1.9 + 1) * 1.2, rnd(i * 3.3 + 2) * 3, rnd(i * 2.7 + 7) * 1.2);
        });
        addInst(boxG, matBody, nGlow, function (d, i) {
          const h = 2.0 + rnd(i * 2.3 + 6) * 2.2; d.position.set(spanX(i, nGlow, 14), h * 0.5, -9.4 - rnd(i * 3.7 + 8) * 1.8); d.scale.set(0.7, h, 0.7); d.rotation.z = (rnd(i * 4.9 + 2) - 0.5) * 0.4;
        });
        addInst(octaG, matTrim, nFront, function (d, i) {
          d.position.set(spanX(i, nFront, 23), 0.34, 7.6 + rnd(i * 2.5 + 3) * 0.8); d.scale.set(0.44, 0.44, 0.44); d.rotation.y = i * 0.8;
        });
      } else if (kind === 'ice') {
        addInst(coneG, matBody, nMid, function (d, i) {
          const h = 2.6 + rnd(i * 3.4 + 7) * 3.2; d.position.set(spanX(i, nMid, 5), h * 0.5, -8.8 - rnd(i * 4.0 + 6) * 2.4); d.scale.set(0.7 + rnd(i * 1.8 + 4) * 0.5, h, 0.7); d.rotation.y = rnd(i * 2.1 + 9) * 3;
        });
        addInst(octaG, matTrim, nGlow, function (d, i) {
          d.position.set(spanX(i, nGlow, 15), 1.3 + rnd(i * 2.9 + 3) * 2.2, -7.7 - rnd(i * 3.5 + 2) * 1.5); d.scale.set(0.4, 0.75, 0.4); d.rotation.y = i;
        });
        addInst(coneG, matBody, nFront, function (d, i) {
          d.position.set(spanX(i, nFront, 25), 0.3, 7.5 + rnd(i * 2.2 + 6) * 0.9); d.scale.set(0.5, 0.62, 0.5);
        });
      } else {
        // cosmic / iw — 부유 플랫폼 + 부유 파편 + 발광 코어
        addInst(boxG, matBody, nMid, function (d, i) {
          const w = 1.4 + rnd(i * 2.4 + 2) * 2.2; d.position.set(spanX(i, nMid, 6), 1.6 + rnd(i * 3.6 + 4) * 4.6, -9 - rnd(i * 4.2 + 7) * 2.4); d.scale.set(w, 0.28, w * 0.72); d.rotation.y = rnd(i * 3.1 + 5) * 0.8;
        });
        addInst(octaG, matTrim, nGlow, function (d, i) {
          d.position.set(spanX(i, nGlow, 16), 2.2 + rnd(i * 2.8 + 9) * 4.2, -7.8 - rnd(i * 3.4 + 3) * 1.8); d.scale.set(0.42, 0.42, 0.42); d.rotation.set(i * 0.7, i * 0.5, i * 0.3);
        });
        addInst(boxG, matBody, nFront, function (d, i) {
          d.position.set(spanX(i, nFront, 27), 0.22, 7.5 + rnd(i * 2.6 + 5) * 0.9); d.scale.set(1.4 + rnd(i * 1.4 + 1) * 1.0, 0.4, 0.5); d.rotation.y = (rnd(i * 3.9 + 6) - 0.5) * 0.4;
        });
      }
      S.scene.add(grp);
      S.themePropKey = chapterId; S.stats.themeProps = count; S.stats.themeBatches = batches;
    } catch (e) {}
  }

  // INFINITY WAR 스테이지별 3D 배경 — 행성·후광·차원 포탈·전함·파편
  function buildIwBackdrop(th) {
    if (!S.supported || !S.scene) return;
    try {
      const t3 = th.d3 || {};
      const g = new T.Group();
      const pcol = t3.planet || th.accent || '#fbbf24';
      const pr = t3.planetR || 4;
      const pos = t3.planetPos || [22, 12, -42];
      const planet = new T.Mesh(new T.SphereGeometry(pr, 24, 16), new T.MeshBasicMaterial({ color: pcol, fog: false }));
      planet.position.set(pos[0], pos[1], pos[2]); g.add(planet);
      const ring = new T.Mesh(new T.TorusGeometry(pr * 1.7, pr * 0.06, 8, 48), new T.MeshBasicMaterial({ color: th.accent || pcol, fog: false, transparent: true, opacity: 0.66 }));
      ring.position.copy(planet.position); ring.rotation.x = 1.1; g.add(ring);
      const halo = new T.Mesh(new T.CircleGeometry(pr * 2.7, 32), new T.MeshBasicMaterial({ color: pcol, fog: false, transparent: true, opacity: 0.14, blending: T.AdditiveBlending, depthWrite: false }));
      halo.position.set(pos[0], pos[1], pos[2] - 1); g.add(halo);
      if (th.iwFx === 'alien') {
        for (let i = 0; i < 3; i++) {
          const r = new T.Mesh(new T.TorusGeometry(4 + i * 1.3, 0.12, 8, 48), new T.MeshBasicMaterial({ color: i % 2 ? '#5cffc0' : '#38bdf8', fog: false, transparent: true, opacity: 0.55 - i * 0.12 }));
          r.position.set(-12 + i * 2, 7 + i * 0.5, -34); r.rotation.x = 0.3; g.add(r);
        }
      } else if (th.iwFx === 'collapse') {
        for (let i = 0; i < 16; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(0.3, 1.1), rand(0.3, 0.9), rand(0.3, 0.9)), new T.MeshBasicMaterial({ color: i % 3 ? '#e879f9' : '#facc15', fog: false, transparent: true, opacity: 0.45 }));
          m.position.set(rand(-14, 40), rand(3, 16), rand(-30, -12)); m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); g.add(m);
        }
      } else if (th.iwFx === 'spacewar') {
        for (let i = 0; i < 5; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(3, 6), 0.5, 1.1), new T.MeshBasicMaterial({ color: '#243050', fog: false }));
          m.position.set(rand(-14, 44), rand(5, 12), rand(-34, -22)); m.rotation.y = rand(-0.2, 0.2); g.add(m);
        }
      } else if (th.iwFx === 'ruins') {
        for (let i = 0; i < 8; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(0.5, 1.6), rand(2, 6), 1.2), new T.MeshBasicMaterial({ color: '#1a1410', fog: false }));
          m.position.set(rand(-16, 40), 1.5, rand(-22, -14)); m.rotation.z = rand(-0.25, 0.25); g.add(m);
        }
      } else if (th.iwFx === 'multiverse') {
        for (let i = 0; i < 10; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(0.3, 0.9), rand(0.3, 1.0), rand(0.2, 0.6)), new T.MeshBasicMaterial({ color: i % 2 ? '#34d399' : '#86efac', fog: false, transparent: true, opacity: 0.5 }));
          m.position.set(rand(-16, 40), rand(3, 16), rand(-30, -14)); m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); g.add(m);
        }
      } else if (th.iwFx === 'chrono') {
        for (let i = 0; i < 3; i++) {
          const r = new T.Mesh(new T.TorusGeometry(5 + i * 1.6, 0.12, 8, 48), new T.MeshBasicMaterial({ color: i % 2 ? '#38bdf8' : '#facc15', fog: false, transparent: true, opacity: 0.5 - i * 0.1 }));
          r.position.set(12 + i, 10 + i * 0.6, -34); r.rotation.x = 0.4; g.add(r);
        }
      } else if (th.iwFx === 'celestial') {
        for (let i = 0; i < 3; i++) {
          const r = new T.Mesh(new T.TorusGeometry(6 + i * 1.8, 0.14, 8, 48), new T.MeshBasicMaterial({ color: i % 2 ? '#fde047' : '#ffe08a', fog: false, transparent: true, opacity: 0.55 - i * 0.1 }));
          r.position.set(10 + i, 11 + i * 0.5, -32); r.rotation.x = 0.9; g.add(r);
        }
      }
      S.scene.add(g); S.iwBackdrop = g;
    } catch (e) {}
  }

  /* =================================================================
   * [v4.1] GSAP CINEMATICS · SHOCKWAVE · HIT DEBRIS · POINT-LIGHT POOL
   *  - playUltCinematic()  : 필살기 클로즈업 → 앵글 컷 → 와이드 복귀 (줌/흔들림/롤)
   *  - playBossCinematic() : 보스 등장·페이즈 전환 카메라 스위프 + 조명 시프트
   *  - playFinalEvent()    : FINAL SNAP / FINAL DOOM 대규모 카메라·광원·파티클 시퀀스
   *  - hitImpact()         : 풀링된 3D 파편 + 동적 PointLight 플래시 + 스파크
   * ================================================================= */
  function addTimedFx(dur, fn, cleanup) {
    if (S.shockwaves.length > 18) { const old = S.shockwaves.shift(); try { old.cleanup && old.cleanup(); } catch (e) {} }
    const rec = { t: 0, dur: Math.max(0.05, dur || 0.8), fn: fn, cleanup: cleanup };
    S.shockwaves.push(rec);
    return rec;
  }
  function swGeo(name) {
    if (S.geo[name]) return S.geo[name];
    let g;
    if (name === 'swRing') g = new T.RingGeometry(0.78, 1, 56);
    else if (name === 'swDisc') g = new T.CircleGeometry(1, 40);
    else if (name === 'swWall') g = new T.CylinderGeometry(1, 1, 1, 40, 1, true);
    else g = new T.BoxGeometry(1, 1, 1);
    S.geo[name] = g; (S._sharedGeo || (S._sharedGeo = new Set())).add(g); return g;
  }
  function spawnShockwave3d(x, z, color, maxR, dur, wallH) {
    if (!S.supported || S.contextLost) return false;
    try {
      const c = color || '#ffffff';
      const grp = new T.Group(); grp.position.set(x, 0.05, z);
      const mRing = fxMat(c, 0.9, true); mRing.__fx = true;
      const mRing2 = fxMat('#ffffff', 0.6, true); mRing2.__fx = true;
      const mDisc = fxMat(c, 0.22, true); mDisc.__fx = true;
      const mWall = fxMat(c, 0.34, true); mWall.__fx = true; mWall.side = T.DoubleSide;
      const ring = new T.Mesh(swGeo('swRing'), mRing); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; grp.add(ring);
      const ring2 = new T.Mesh(swGeo('swRing'), mRing2); ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.05; grp.add(ring2);
      const disc = new T.Mesh(swGeo('swDisc'), mDisc); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.01; grp.add(disc);
      const wall = new T.Mesh(swGeo('swWall'), mWall); wall.position.y = 0.5; grp.add(wall);
      S.scene.add(grp);
      S.stats.shockwaves++;
      const rr = Math.min(16, Math.max(0.5, maxR || 4));
      const wh = wallH || 1.8;
      addTimedFx(dur || 0.8, function (p, dt) {
        const e = 1 - Math.pow(1 - p, 3);
        const s = rr * (0.12 + 0.92 * e);
        ring.scale.set(s, s, s); mRing.opacity = (1 - p) * 0.9;
        ring2.scale.set(s * 0.72, s * 0.72, s * 0.72); mRing2.opacity = (1 - p) * 0.55;
        disc.scale.set(s * 2, s * 2, 1); mDisc.opacity = (1 - p) * 0.22;
        const hh = Math.max(0.08, wh * (0.4 + 0.75 * e)) * (1 - p * 0.35);
        wall.scale.set(s, hh, s); wall.position.y = hh / 2; mWall.opacity = (1 - p) * 0.34;
        wall.rotation.y += (dt || 0.016) * 1.6;
      }, function () {
        S.scene.remove(grp);
        try { mRing.dispose(); mRing2.dispose(); mDisc.dispose(); mWall.dispose(); } catch (e) {}
      });
      return true;
    } catch (e) { return false; }
  }
  function spawnShockwave(x, depth, color, maxR, dur, opts) {
    opts = opts || {};
    return spawnShockwave3d(wx(x), wz(depth), color, maxR, dur, opts.h != null ? opts.h : 1.8);
  }
  function spawnPillar3d(x, z, color, height, dur) {
    if (!S.supported || S.contextLost) return false;
    try {
      const c = color || '#ffffff';
      const grp = new T.Group(); grp.position.set(x, 0, z);
      const m = fxMat(c, 0.6, true); m.__fx = true; m.side = T.DoubleSide;
      const core = new T.Mesh(new T.CylinderGeometry(0.16, 0.44, 1, 16, 1, true), m); core.position.y = 0.5; grp.add(core);
      // [v6.0] 낙뢰 기둥 입체감 — 백색 내부 필라멘트 + 지그재그 분기 3줄
      const mf = fxMat('#ffffff', 0.9, true); mf.__fx = true;
      const fil = new T.Mesh(new T.CylinderGeometry(0.04, 0.10, 1, 6, 1, true), mf); fil.position.y = 0.5; grp.add(fil);
      const jag = [];
      const nJag = S.quality === 'low' ? 2 : 3;
      for (let ji = 0; ji < nJag; ji++) {
        const jm = fxMat(ji % 2 ? '#ffffff' : c, 0.85, true); jm.__fx = true;
        const jg = new T.Mesh(new T.CylinderGeometry(0.025, 0.06, 1, 5, 1, true), jm);
        jg.userData.a = ji * 2.1 + 0.6; grp.add(jg); jag.push(jg);
      }
      const m2 = fxMat('#ffffff', 0.9, true); m2.__fx = true; m2.side = T.DoubleSide;
      const core2 = new T.Mesh(new T.CylinderGeometry(0.05, 0.15, 1, 12, 1, true), m2); core2.position.y = 0.5; grp.add(core2);
      const mh = fxMat(c, 0.8, true); mh.__fx = true;
      const halo = new T.Mesh(swGeo('swRing'), mh); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.06; grp.add(halo);
      S.scene.add(grp);
      const hh0 = height || 3.2;
      addTimedFx(dur || 1.5, function (p, dt) {
        const grow = Math.min(1, p / 0.18);
        const fade = p > 0.55 ? Math.max(0, 1 - (p - 0.55) / 0.45) : 1;
        const hh = hh0 * (0.2 + 0.8 * grow);
        const rr = 1 + p * 1.6;
        core.scale.set(rr, hh, rr); core.position.y = hh / 2; m.opacity = 0.55 * fade * (0.82 + 0.18 * Math.sin(p * 42));
        core2.scale.set(1 + p * 0.6, hh * 1.05, 1 + p * 0.6); core2.position.y = hh / 2; m2.opacity = 0.9 * fade;
        const hs = 1.2 + p * 3.6; halo.scale.set(hs, hs, hs); mh.opacity = 0.8 * fade;
        fil.scale.set(1 + 0.3 * Math.sin(p * 48), hh * 0.96, 1 + 0.3 * Math.sin(p * 48)); fil.position.y = hh / 2; mf.opacity = 0.9 * fade;
        for (let ji = 0; ji < jag.length; ji++) {
          const j = jag[ji], a = j.userData.a + p * 2, jh = hh * 0.42;
          j.scale.set(1, jh, 1);
          j.position.set(Math.cos(a) * (0.5 + p * 0.8), hh * (0.42 + ji * 0.15), Math.sin(a) * (0.5 + p * 0.8) * 0.6);
          j.rotation.z = Math.cos(a) * 0.7; j.rotation.x = Math.sin(a) * 0.5;
          j.material.opacity = 0.85 * fade * (0.6 + 0.4 * Math.abs(Math.sin(p * 40 + ji)));
        }
      }, function () {
        S.scene.remove(grp); try { m.dispose(); m2.dispose(); mh.dispose(); mf.dispose(); for (let ji = 0; ji < jag.length; ji++) jag[ji].material.dispose(); } catch (e) {}
        // [REBORN MAX] 공유 지오메트리(S._sharedGeo · swRing 등)는 해제하지 않고 이 효과 전용 지오메트리만 해제
        try { grp.traverse(function (n) { if (n.geometry && !(S._sharedGeo && S._sharedGeo.has(n.geometry))) n.geometry.dispose(); }); } catch (e) {}
      });
      return true;
    } catch (e) { return false; }
  }
  function spawnBurst3d(x, y, z, color, n, speed, opts) {
    if (!S.supported || S.contextLost || !S.p2 || !S.p2.geo) return;
    opts = opts || {};
    const c = _col(color || '#ffffff');
    const lowQ = S.quality === 'low' ? 0.45 : S.quality === 'medium' ? 0.72 : 1;
    const count = Math.max(2, Math.round((n || 20) * lowQ));
    const life0 = opts.life || 0.6;
    for (let i = 0; i < count; i++) {
      if (S.p2.list.length >= S.p2.max - 4) S.p2.list.shift();
      const a = Math.random() * Math.PI * 2, up = Math.random();
      const sp = (speed || 3) * (0.35 + Math.random() * 0.85);
      S.p2.list.push({ x: x, y: y + rand(-0.1, 0.4), z: z + rand(-0.2, 0.2), vx: Math.cos(a) * sp, vy: (up * 0.9 + 0.2) * sp * (opts.up || 1), vz: Math.sin(a) * sp * 0.7, life: life0 * rand(0.6, 1.1), max: life0, r: c.r, g: c.g, b: c.b });
    }
  }
  /* [REBORN MAX] 잔상 스폰 — 풀링된 가산 발광 실루엣이 흔적을 따라가며 사라진다 */
  function spawnAfterimage(x, y, z, color, scale) {
    if (!S.supported || S.contextLost || !S.ghostPool.length) return;
    let g = null;
    for (let i = 0; i < S.ghostPool.length; i++) { if (!S.ghostPool[i].active) { g = S.ghostPool[i]; break; } }
    if (!g) g = S.ghostPool[S.ghostIdx++ % S.ghostPool.length];
    try {
      g.active = true; g.t = 0; g.dur = 0.26; g.base = scale || 1;
      g.mesh.visible = true; g.mesh.position.set(x, Math.max(0.9, y), z);
      g.mesh.scale.set(g.base, g.base, g.base);
      g.mesh.material.color.set(color || '#9fd0ff'); g.mesh.material.opacity = 0.5;
      S.stats.afterimages++;
    } catch (e) {}
  }
  /* [REBORN MAX] 3D 연기·먼지 퍼프 스폰 */
  function spawnSmoke3d(x, y, z, color, n) {
    if (!S.supported || S.contextLost || !S.smokePool.length) return;
    const lowQ = S.quality === 'low' ? 0.5 : 1;
    const cnt = Math.max(1, Math.round((n || 4) * lowQ));
    for (let k = 0; k < cnt; k++) {
      let p = null;
      for (let i = 0; i < S.smokePool.length; i++) { if (!S.smokePool[i].active) { p = S.smokePool[i]; break; } }
      if (!p) p = S.smokePool[S.smokeIdx++ % S.smokePool.length];
      try {
        p.active = true; p.t = 0; p.dur = rand(0.5, 0.9); p.base = rand(0.5, 1.05);
        p.vy = rand(0.7, 1.8); p.vx = rand(-0.9, 0.9);
        p.mesh.visible = true; p.mesh.position.set(x + rand(-0.3, 0.3), Math.max(0.3, y + rand(-0.1, 0.3)), z + rand(-0.3, 0.3));
        p.mesh.scale.set(p.base, p.base, p.base);
        p.mesh.material.color.set(color || '#8a8f9c'); p.mesh.material.opacity = 0.5;
        S.stats.smoke++;
      } catch (e) {}
    }
  }
  /* [2027-01-01] 아크 검기 트레일 — 공격/스킬/필살기 모션 시작 순간 부채꼴 크레센트 스폰 */
  function spawnSlashArc(h, rig, facing, color, opts) {
    if (!S.arcPool || !S.arcPool.length) return;
    opts = opts || {};
    let a = null;
    for (let i = 0; i < S.arcPool.length; i++) { if (!S.arcPool[i].active) { a = S.arcPool[i]; break; } }
    if (!a) a = S.arcPool[S.arcIdx++ % S.arcPool.length];
    try {
      const big = opts.kind === 'heavy' || opts.kind === 'ult' || opts.kind === 'skill';
      const hx = wx(h.x) + (facing || 1) * (big ? 0.55 : 0.42);
      const hy = (opts.y != null ? opts.y : 1.02) + (rig && rig.isHulk ? 0.5 : 0);
      const hz = wz(h.depth) + 0.25;
      a.active = true; a.t = 0; a.dur = opts.dur || (big ? 0.26 : 0.17);
      a.s0 = opts.scale || (big ? 1.35 : 0.95);
      a.scale = a.s0; a.sweep = (opts.dir || 1) * (1.1 + Math.random() * 0.5);
      a.rot0 = (opts.kind === 'kick' ? -0.5 : 0.25) * (opts.dir || 1) + (Math.random() - 0.5) * 0.4;
      a.tilt = (opts.tilt != null ? opts.tilt : 0.32) * (Math.random() > 0.5 ? 1 : -1);
      a.mesh.position.set(hx, hy, hz);
      a.mesh.material.color.set(color || '#ffd166');
      a.mesh.material.opacity = 0; a.mesh.visible = true;
      a.mesh.rotation.set(a.tilt * 0.55, 0, a.rot0);
      a.mesh.scale.set(a.scale, a.scale, 1);
      S.stats.slashArcs = (S.stats.slashArcs || 0) + 1;
    } catch (e) {}
  }
  /* [2027-01-01] 화염·불꽃 스파크 버스트 — 타격 지점에서 타오르며 피어오른다 */
  function spawnFlameBurst(x, y, z, color, n, opts) {
    if (!S.flamePool || !S.flamePool.length) return;
    opts = opts || {};
    const lowQ = S.quality === 'low' ? 0.5 : 1;
    const cnt = Math.max(1, Math.round((n || 5) * lowQ));
    const warm = [new T.Color('#ffb347'), new T.Color('#ffd166'), new T.Color('#ff7a2e')];
    for (let k = 0; k < cnt; k++) {
      let f = null;
      for (let i = 0; i < S.flamePool.length; i++) { if (!S.flamePool[i].active) { f = S.flamePool[i]; break; } }
      if (!f) f = S.flamePool[S.flameIdx++ % S.flamePool.length];
      try {
        f.active = true; f.t = 0; f.dur = rand(0.28, 0.5);
        f.s0 = rand(0.25, 0.5) * (opts.big ? 1.5 : 1); f.s1 = f.s0 * rand(2.0, 3.2);
        f.vx = rand(-1.6, 1.6); f.vy = rand(0.8, 2.6) * (opts.up || 1); f.vz = rand(-0.8, 0.8);
        const c = color ? new T.Color(color).lerp(warm[k % 3], 0.6) : warm[k % 3];
        f.mesh.material.color.copy(c);
        f.mesh.material.opacity = 0;
        f.mesh.position.set(x + rand(-0.2, 0.2), y + rand(-0.1, 0.25), z + rand(-0.15, 0.25));
        f.mesh.scale.set(f.s0, f.s0 * 1.25, 1);
        f.mesh.visible = true;
        S.stats.flameBursts = (S.stats.flameBursts || 0) + 1;
      } catch (e) {}
    }
  }
  /* [2027-01-01] 검기 아크·화염 버스트 업데이트 */
  function updateSlashFx(B, dt) {
    if (S.fxFreeze) dt = 0;   /* QA 전용: 프레임 고정 캡처 */
    try {
      if (S.arcPool) {
        for (let i = 0; i < S.arcPool.length; i++) {
          const a = S.arcPool[i]; if (!a.active) continue;
          a.t += dt; const p = a.t / a.dur;
          if (p >= 1) { a.active = false; a.mesh.visible = false; continue; }
          const ease = 1 - Math.pow(1 - p, 2.2);
          const sc = a.s0 * (0.72 + ease * 0.62);
          a.mesh.scale.set(sc, sc, 1);
          a.mesh.rotation.z = a.rot0 + a.sweep * ease;
          a.mesh.material.opacity = Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.95;
        }
      }
      if (S.flamePool) {
        for (let i = 0; i < S.flamePool.length; i++) {
          const f = S.flamePool[i]; if (!f.active) continue;
          f.t += dt; const p = f.t / f.dur;
          if (p >= 1) { f.active = false; f.mesh.visible = false; continue; }
          const ease = 1 - Math.pow(1 - p, 2);
          const sc = f.s0 + (f.s1 - f.s0) * ease;
          f.mesh.scale.set(sc, sc * 1.3, 1);
          f.mesh.position.x += f.vx * dt; f.mesh.position.y += f.vy * dt * (1 - p * 0.6); f.mesh.position.z += f.vz * dt;
          f.mesh.material.opacity = Math.sin(Math.min(1, p * 1.3) * Math.PI) * 0.9;
        }
      }
      /* 대기 먼지 — 천천히 떠오르며 일렁인다 */
      if (S.motes) {
        const mo = S.motes, n = S.quality === 'low' ? 90 : mo.n, arr = mo.pos, bs = mo.base, tt = B.time;
        for (let i = 0; i < n; i++) {
          const b = bs[i];
          arr[i * 3] = b.x + Math.sin(tt * b.sp + b.ph) * 0.9 + Math.sin(tt * 0.13 + b.ph) * 1.3;
          arr[i * 3 + 1] = b.y + Math.sin(tt * b.sp * 0.8 + b.ph * 1.7) * 0.3 + ((b.ph + tt * b.sp * 0.16) % 1) * 0.7;
          arr[i * 3 + 2] = b.z + Math.cos(tt * b.sp * 0.9 + b.ph) * 0.8;
        }
        mo.pts.geometry.setDrawRange(0, n);
        mo.pts.geometry.attributes.position.needsUpdate = true;
        mo.mat.opacity = (S.quality === 'low' ? 0.28 : 0.4) + 0.12 * Math.sin(tt * 0.7);
      }
      /* [2027-01-02 FX] 대기 스파크 — High 전용, 위로 떠오르며 일렁이는 미립자 */
      if (S.sparks && S.sparks.pts.visible) {
        const sk = S.sparks, n2 = sk.n, arr2 = sk.pos, bs2 = sk.base, tt2 = B.time;
        for (let i = 0; i < n2; i++) {
          const b = bs2[i];
          arr2[i * 3] = b.x + Math.sin(tt2 * b.sp * 0.7 + b.ph) * 0.7;
          arr2[i * 3 + 1] = 0.25 + ((b.y + tt2 * b.sp * 0.32) % 5.6);
          arr2[i * 3 + 2] = b.z + Math.cos(tt2 * b.sp * 0.6 + b.ph * 1.3) * 0.6;
        }
        sk.pts.geometry.attributes.position.needsUpdate = true;
        sk.mat.opacity = 0.40 + 0.20 * Math.sin(tt2 * 1.3);
      }
    } catch (e) {}
  }
  function flashHitLight(x, y, z, color, intensity) {
    if (!S.hitLights.length) return;
    const h = S.hitLights[S.hitLightIdx % S.hitLights.length]; S.hitLightIdx++;
    try {
      h.light.position.set(x, y, z);
      if (color && color.isColor) h.light.color.copy(color); else h.light.color.set(color || '#ffd166');
      h.base = intensity || 8; h.t = h.dur = 0.16; h.light.intensity = h.base; h.light.visible = true;
      S.stats.hitLights++;
    } catch (e) {}
  }
  function hitImpact(x, depth, z, color, opts) {
    if (!S.supported || S.contextLost || !S.scene) return false;
    opts = opts || {};
    const now = S.time || 0;
    if (!opts.force && S.hitThrottle && now - S.hitThrottle < 0.032) return false;
    S.hitThrottle = now;
    const X = wx(x), Z = wz(depth), Y = Math.max(0.35, wy(z || 60));
    const q = S.quality === 'low' ? 3 : S.quality === 'medium' ? 5 : (opts.crit ? 8 : 6);
    const col = new T.Color(color || '#ffd166');
    let spawned = 0;
    for (let i = 0; i < S.debrisPool.length && spawned < q; i++) {
      const d = S.debrisPool[i]; if (d.active) continue;
      d.active = true; d.life = rand(0.34, 0.62); d.max = d.life;
      const s = (opts.isBoss ? 0.26 : 0.15) * rand(0.7, 1.5) * (opts.crit ? 1.25 : 1);
      d.mesh.visible = true; d.mesh.position.set(X + rand(-0.15, 0.15), Y + rand(-0.2, 0.25), Z + rand(-0.2, 0.2));
      d.mesh.scale.set(s, s * rand(0.7, 1.3), s); d.mesh.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      d.mesh.material.color.copy(col); d.mesh.material.opacity = 1;
      d.vx = rand(-2.6, 2.6); d.vy = rand(1.8, 5.2) * (opts.isBoss ? 0.78 : 1); d.vz = rand(-1.8, 1.8);
      d.rx = rand(-9, 9); d.ry = rand(-9, 9); d.rz = rand(-9, 9); d.base = s;
      spawned++;
    }
    if (spawned) S.stats.hitDebris += spawned;
    flashHitLight(X, Math.max(0.8, Y), Z + 0.45, col, opts.crit ? 16 : (opts.isBoss ? 9.5 : 6.5));
    spawnBurst3d(X, Y, Z, '#' + col.getHexString(), opts.crit ? 10 : 5, opts.isBoss ? 3.2 : 2.4, { up: 1.4, life: 0.32 });
    // [v7.1 IMPACT ENGINE 2.0] 타격 등급별 이중 지연 충격파 링 + 카메라 반동/펀치
    try {
      const big = !!(opts.crit || opts.isBoss || opts.src === 'ult' || opts.src === 'event');
      const mid = !!(opts.src === 'skill' || opts.src === 'air');
      if (big || mid) {
        const hex = '#' + col.getHexString();
        spawnShockwave3d(X, Z, hex, big ? (opts.isBoss ? 3.6 : 3.0) : 2.0, big ? 0.5 : 0.38, big ? 1.3 : 0.9);
        let r2 = false;
        addTimedFx(Math.max(0.05, (big ? 0.055 : 0.04)), function (p) {
          if (p > 0 && !r2) { r2 = true; spawnShockwave3d(X + 0.02, Z, '#ffffff', big ? 4.6 : 2.8, big ? 0.6 : 0.42, big ? 1.55 : 1.0); }
        }, null);
      }
      S.kick = Math.max(S.kick || 0, big ? (opts.crit ? 22 : 17) : (mid ? 9 : 5.5));
      S.stats.impactKicks++;
      /* [2027-01-01] 화염·불꽃 스파크 버스트 + 찰나의 미세 카메라 쉐이크 */
      spawnFlameBurst(X, Y, Z + 0.12, '#' + col.getHexString(), big ? 8 : (mid ? 5 : 3), { big: big });
      S.extraShake = Math.max(S.extraShake || 0, big ? (opts.crit ? 9 : 7) : (mid ? 4.5 : 3));
    } catch (eIK) {}
    // [REBORN MAX] 강타·크리티컬·필살기 타격 시 연기·먼지 퍼프
    if (opts.crit || opts.isBoss || opts.src === 'ult' || opts.src === 'event' || opts.src === 'air') {
      spawnSmoke3d(X, Math.max(0.35, Y * 0.65), Z, opts.crit ? '#c9b27a' : '#7e8798', opts.isBoss ? 4 : 2);
    }
    return true;
  }
  function restoreLights(b) {
    if (!b) return;
    try {
      S.rimLight.intensity = b.rimI; S.rimLight.color.setHex(b.rimCol);
      S.hemi.intensity = b.hemiI; S.keyLight.intensity = b.keyI;
      S.renderer.toneMappingExposure = b.exp;
    } catch (e) {}
    if (S.gsapState.baseLights === b) S.gsapState.baseLights = null;
  }
  function lightShift(color, strength, dur) {
    if (!S.supported) return;
    const G = global.gsap;
    const rim = S.rimLight, hemi = S.hemi, key = S.keyLight, rnd = S.renderer;
    if (!rim || !hemi || !key || !rnd) return;
    const st = S.gsapState;
    try { if (st.lightTl) { st.lightTl.kill(); st.lightTl = null; } } catch (e) {}
    if (st.baseLights) restoreLights(st.baseLights);
    const base = { rimI: rim.intensity, rimCol: rim.color.getHex(), hemiI: hemi.intensity, keyI: key.intensity, exp: rnd.toneMappingExposure };
    st.baseLights = base;
    const col = new T.Color(color || '#ff5c7a');
    const k = 1 + 0.7 * (strength || 1);
    if (!G) {
      rim.color.copy(col); rim.intensity = base.rimI * k; hemi.intensity = base.hemiI * 1.15; rnd.toneMappingExposure = base.exp * 1.15;
      setTimeout(function () { try { if (st.baseLights === base) restoreLights(base); } catch (e) {} }, Math.max(300, (dur || 1.4) * 1000));
      return;
    }
    try {
      S.stats.gsapTweens++;
      const d = Math.max(0.5, dur || 1.4);
      const old = new T.Color(base.rimCol);
      st.lightTl = G.timeline({ onComplete: function () { if (st.baseLights === base) restoreLights(base); } })
        .to(rim.color, { r: col.r, g: col.g, b: col.b, duration: 0.16, ease: 'power2.out' }, 0)
        .to(rim, { intensity: base.rimI * k, duration: 0.16, ease: 'power2.out' }, 0)
        .to(hemi, { intensity: base.hemiI * (1 + 0.25 * (strength || 1)), duration: 0.16 }, 0)
        .to(rnd, { toneMappingExposure: base.exp * (1 + 0.22 * (strength || 1)), duration: 0.16 }, 0)
        .to(rim, { intensity: base.rimI, duration: d * 0.78, ease: 'power2.inOut' }, 0.22)
        .to(hemi, { intensity: base.hemiI, duration: d * 0.78, ease: 'power2.inOut' }, 0.22)
        .to(rnd, { toneMappingExposure: base.exp, duration: d * 0.78, ease: 'power2.inOut' }, 0.22)
        .to(rim.color, { r: old.r, g: old.g, b: old.b, duration: 0.35, ease: 'power2.inOut' }, Math.max(0.4, d * 0.6));
    } catch (e) {}
  }
  /* [REBORN MAX] 필살기별 3D 카메라·연출 프로파일 — 히어로마다 다른 앵글·롤·추가 이펙트 */
  const ULT_PROFILES = {
    hulkman: { key: 'quake', y1: 1.15, z1p: 5.4, z1l: 4.0, fov1: 44, roll: -0.1, extra: 'quake' },
    thing: { key: 'quake', y1: 1.2, z1p: 5.6, z1l: 4.2, fov1: 44, roll: 0.1, extra: 'quake' },
    thor: { key: 'storm', y1: 0.9, z1p: 6.0, z1l: 4.2, fov1: 48, roll: 0.08, extra: 'storm' },
    storm: { key: 'storm', y1: 0.85, z1p: 6.2, z1l: 4.4, fov1: 48, roll: -0.08, extra: 'storm' },
    mymanman: { key: 'beam', y1: 2.1, z1p: 5.2, z1l: 4.8, fov1: 40, roll: -0.05, extra: 'beam' },
    visionx: { key: 'beam', y1: 1.7, z1p: 5.0, z1l: 4.6, fov1: 40, roll: 0.05, extra: 'beam' },
    cyclops: { key: 'beam', y1: 1.6, z1p: 5.0, z1l: 4.6, fov1: 38, roll: -0.04, extra: 'beam' },
    captain: { key: 'shield', y1: 1.8, z1p: 5.2, z1l: 3.8, fov1: 44, roll: 0.12, extra: 'shield' },
    doctorstrange: { key: 'mystic', y1: 2.2, z1p: 5.0, z1l: 3.6, fov1: 46, roll: -0.14, extra: 'mystic' },
    irondoom: { key: 'rune', y1: 2.0, z1p: 5.2, z1l: 3.8, fov1: 44, roll: 0.14, extra: 'rune' },
    jeangrey: { key: 'mystic', y1: 2.3, z1p: 5.6, z1l: 4.0, fov1: 46, roll: -0.12, extra: 'mystic' },
    invwoman: { key: 'nova', y1: 2.0, z1p: 5.4, z1l: 4.0, fov1: 44, roll: 0.1, extra: 'nova' },
    torcho: { key: 'nova', y1: 2.2, z1p: 5.6, z1l: 4.0, fov1: 46, roll: -0.1, extra: 'nova' },
    wolverine: { key: 'slash', y1: 1.5, z1p: 4.8, z1l: 3.6, fov1: 42, roll: 0.16, extra: 'slash' },
    mrfan: { key: 'nova', y1: 1.5, z1p: 5.2, z1l: 4.2, fov1: 42, roll: -0.16, extra: 'nova' },
    spiderman: { key: 'web', y1: 1.25, z1p: 4.6, z1l: 3.6, fov1: 46, roll: 0.18, extra: 'slash' },
    // [v7.12] 퀀텀 앤트 — 거대화 대지 강타(quake) 카메라
    antman: { key: 'quake', y1: 1.3, z1p: 5.6, z1l: 4.2, fov1: 44, roll: -0.12, extra: 'quake' }
  };
  function ultProfileFor(heroId) { return ULT_PROFILES[heroId] || { key: 'nova', y1: 2.0, z1p: 6.0, z1l: 4.4, fov1: 46, roll: -0.06, extra: 'nova' }; }
  /* [v7.13] 필살기 변형별 영웅 3D 도약·부양 높이(유닛) — render()와 카메라(updateCamera·playUltCinematic)가 같은 값을 쓴다.
   *  · 컷인 영상 구간(ultT<0)에는 0으로 고정 → 음수 높이(땅 밑으로 꺼짐)·NaN 없음
   *  · 스카이빔 계열(omega 포함)은 도약(2.8) 후 1.9s부터 0.22s 착지 */
  const SKY_ULT_VARIANTS = { skybeam: 1, skybolt: 1, omega: 1, arcnova: 1, arcnova2: 1 };
  function isSkyUltVariant(v) { return !!SKY_ULT_VARIANTS[v]; }
  function ultHeroLift(heroId, ultV, ultT) {
    const t = Math.max(0, +ultT || 0);
    if (heroId === 'hulkman' && ultV === 'classic') {
      return (t >= 0.34 && t < 0.95) ? Math.sin(((t - 0.34) / 0.61) * Math.PI) * 4.2 : 0;
    }
    if (ultV === 'skyslam' || ultV === 'worldbreaker' || ultV === 'vibranium' || ultV === 'vibranium2') {
      const t0 = 0.34;
      if (t < t0) return Math.pow(t / t0, 0.8) * 4.8;
      return Math.max(0, 1 - (t - t0) / 0.08) * 4.8 + Math.max(0, Math.sin(((t - t0) * 2.6) * Math.PI)) * 0.9 * Math.max(0, 1 - (t - t0) / 1.2);
    }
    if (SKY_ULT_VARIANTS[ultV]) {
      if (t < 0.12) return (t / 0.12) * 2.8;
      if (t < 1.9) return 2.8 + Math.sin((t - 0.12) * 4.2) * 0.32;
      const k = (t - 1.9) / 0.22;                    // 착지(0.22s)
      if (k < 1) return (2.8 + Math.sin((1.9 - 0.12) * 4.2) * 0.32) * (1 - k) * (1 - k);
      return 0;
    }
    if (ultV === 'dash') return t <= 0 ? 0 : 0.55 + Math.sin(t * 22) * 0.08;
    if (ultV === 'domain' || ultV === 'barrage' || ultV === 'sovereign' || ultV === 'doomsday' || ultV === 'doomsday2') {
      if (t < 0.15) return (t / 0.15) * 1.5;
      if (t < 2.1) return 1.5 + Math.sin(t * 3.4) * 0.22;
      const k = (t - 2.1) / 0.2;
      if (k < 1) return (1.5 + Math.sin(2.1 * 3.4) * 0.22) * (1 - k) * (1 - k);
      return 0;
    }
    return 0;
  }
  /* [v6.0] 경쾌한 3D 시네마틱 타이밍 — 필살기 카메라 총 ~0.92초, 보스 등장 팬 ~1.45초 */
  const ULT_CINE_DUR = 0.92;        // 필살기 슬로우 줌인 + 짧은 궤도 회전 → 전투 시점 복귀 (real sec)
  const ULT_CAM_END = 0.56;         // 이 시간 이후 updateCamera 의 'ult' 클로즈업 기준을 끄고 전투 카메라로 복귀 블렌딩
  const BOSS_CINE_INTRO_DUR = 1.45; // 보스 등장/보스 웨이브 팬 카메라 길이
  const BOSS_CINE_PHASE_DUR = 1.15; // 보스 페이즈 전환 팬 카메라 길이

  function playUltCinematic(heroId, color, dir, dur, heroX, heroDepth, variant) {
    const V = variant || 'classic';
    if (!S.supported || S.contextLost) return false;
    S.stats.cinematics++;
    const G = global.gsap;
    const hx = heroX != null ? wx(heroX) : (S.heroRig ? S.heroRig.root.position.x : 0);
    const hz = heroDepth != null ? wz(heroDepth) : (S.heroRig ? S.heroRig.root.position.z : 0);
    const aspect = S.W / Math.max(1, S.H);
    const base = camProfile(aspect, camViewSetting() === 'normal');
    const portrait = aspect < 1;
    const d = clamp(dir || 1, -1, 1);
    const D = dur || 2.2;
    const col = color || '#7fe3ff';
    const prof = ultProfileFor(heroId);
    S.stats.ultProfiles[prof.key] = (S.stats.ultProfiles[prof.key] || 0) + 1;
    S.stats.lastUltProfile = prof.key; S.stats.lastUltHero = heroId || '';
    S.stats.lastUltVariant = V;
    S.stats.ultVariants = S.stats.ultVariants || {};
    S.stats.ultVariants[V] = (S.stats.ultVariants[V] || 0) + 1;
    let shots = [
      { x: hx + d * 0.5, y: prof.y1, z: hz + (portrait ? prof.z1p + 1.2 : prof.z1p), lx: hx + d * 1.0, ly: prof.key === 'storm' ? 2.7 : 1.55, lz: hz, fov: portrait ? prof.fov1 + 4 : prof.fov1, roll: prof.roll * d },
      { x: hx - d * (prof.key === 'beam' ? 0.6 : 1.6), y: prof.key === 'quake' ? 4.4 : 1.35, z: hz + (portrait ? 7.4 : 5.4), lx: hx + d * (prof.key === 'beam' ? 7.2 : 3.2), ly: prof.key === 'storm' ? 3.0 : 1.9, lz: hz, fov: portrait ? 56 : 50, roll: -prof.roll * d * 0.8 },
      { x: hx - d * 1.2, y: base.y * 0.8, z: hz + base.z * 0.8, lx: hx + d * 3.6, ly: 1.45, lz: hz, fov: base.fov, roll: 0 }
    ];
    // [v5.0] 랜덤 필살기 패턴별 3D 카메라 앵글 — 도약·빔·슬램·대시·폭격·도메인
    if (V === 'skybeam' || V === 'skybolt' || V === 'omega' || V === 'arcnova' || V === 'arcnova2') {
      shots = [
        { x: hx + d * 0.3, y: 6.6, z: hz + (portrait ? 8.0 : 6.6), lx: hx + d * 2.2, ly: 0.5, lz: hz, fov: 52, roll: -0.16 * d },
        { x: hx - d * 2.8, y: 1.15, z: hz + (portrait ? 7.0 : 5.0), lx: hx + d * 6.0, ly: 2.8, lz: hz, fov: 58, roll: 0.22 * d },
        { x: hx - d * 1.2, y: base.y * 0.82, z: hz + base.z * 0.8, lx: hx + d * 3.6, ly: 1.6, lz: hz, fov: base.fov, roll: 0 }
      ];
    } else if (V === 'skyslam' || V === 'worldbreaker' || V === 'vibranium' || V === 'vibranium2') {
      shots = [
        { x: hx + d * 0.6, y: 1.0, z: hz + (portrait ? 6.0 : 4.4), lx: hx + d * 0.6, ly: 5.4, lz: hz, fov: 50, roll: 0.18 * d },
        { x: hx + d * 0.4, y: 7.8, z: hz + (portrait ? 8.2 : 6.4), lx: hx + d * 1.0, ly: 0.4, lz: hz, fov: 56, roll: -0.22 * d },
        { x: hx - d * 1.8, y: base.y * 0.72, z: hz + base.z * 0.94, lx: hx + d * 2.4, ly: 1.2, lz: hz, fov: base.fov - 4, roll: 0 }
      ];
    } else if (V === 'dash') {
      shots = [
        { x: hx + d * 0.2, y: 1.05, z: hz + (portrait ? 6.4 : 4.6), lx: hx + d * 2.6, ly: 1.4, lz: hz, fov: 56, roll: -0.24 * d },
        { x: hx - d * 2.8, y: 1.2, z: hz + (portrait ? 8.0 : 6.0), lx: hx + d * 5.0, ly: 1.5, lz: hz, fov: 60, roll: 0.32 * d },
        { x: hx - d * 1.0, y: base.y * 0.88, z: hz + base.z * 0.86, lx: hx + d * 4.0, ly: 1.5, lz: hz, fov: base.fov, roll: 0 }
      ];
    } else if (V === 'barrage') {
      shots = [
        { x: hx + d * 1.0, y: 8.6, z: hz + (portrait ? 9.0 : 7.2), lx: hx + d * 2.4, ly: 0.2, lz: hz, fov: 54, roll: 0.1 * d },
        { x: hx - d * 2.2, y: 3.2, z: hz + (portrait ? 8.2 : 6.2), lx: hx + d * 4.0, ly: 1.0, lz: hz, fov: 56, roll: -0.18 * d },
        { x: hx - d * 1.2, y: base.y * 0.86, z: hz + base.z * 0.84, lx: hx + d * 3.6, ly: 1.5, lz: hz, fov: base.fov, roll: 0 }
      ];
    } else if (V === 'domain' || V === 'sovereign' || V === 'doomsday' || V === 'doomsday2') {
      shots = [
        { x: hx, y: 7.4, z: hz + (portrait ? 7.6 : 6.2), lx: hx, ly: 0.4, lz: hz, fov: 54, roll: 0.28 * d },
        { x: hx - d * 2.0, y: 1.4, z: hz + (portrait ? 7.6 : 5.6), lx: hx, ly: 1.8, lz: hz, fov: 52, roll: -0.26 * d },
        { x: hx - d * 1.2, y: base.y * 0.84, z: hz + base.z * 0.84, lx: hx, ly: 1.5, lz: hz, fov: base.fov, roll: 0 }
      ];
    }
    S.cine.mode = 'ult'; S.cine.v.amt = 0; // [v6.0] 시작 샷은 패턴 FX 계산 뒤 '현재 전투 카메라' 위치에서 부드럽게 출발하도록 지정
    S.extraShake = Math.max(S.extraShake, V === 'classic' ? 16 : 22);
    spawnShockwave3d(hx + d * 0.8, hz, col, prof.key === 'quake' ? 6.4 : 5.2, 0.7, 1.9);
    spawnBurst3d(hx, 1.2, hz, col, prof.key === 'quake' ? 54 : 40, 5.0, { up: 2.0, life: 0.6 });
    // [REBORN MAX] 필살기별 차별화 3D 추가 연출
    try {
      if (prof.extra === 'quake') {
        spawnSmoke3d(hx, 0.3, hz, '#8b8f8a', 6);
        addTimedFx(0.9, function (p) { if (p > 0.45 && !S._q2) { S._q2 = true; spawnShockwave3d(hx + d * 1.4, hz, col, 7.2, 0.8, 2.6); spawnSmoke3d(hx + d, 0.4, hz, '#8b8f8a', 8); spawnBurst3d(hx + d, 0.6, hz, '#c9b27a', 30, 4.4, { up: 1.2, life: 0.5 }); } }, function () { S._q2 = false; });
      } else if (prof.extra === 'storm') {
        spawnPillar3d(hx - 0.9 * d, hz, col, 5.2, 1.1);
        addTimedFx(1.1, function (p) { if (p > 0.25 && !S._p2) { S._p2 = true; spawnPillar3d(hx + 1.6 * d, hz - 0.4, '#ffffff', 4.5, 0.9); spawnPillar3d(hx + 0.4 * d, hz + 0.5, col, 4.0, 0.8); } }, function () { S._p2 = false; });
      } else if (prof.extra === 'beam') {
        spawnShockwave3d(hx + d * 3.4, hz, col, 3.0, 0.55, 1.5);
        addTimedFx(0.55, function (p) { if (p > 0.1 && p < 0.22) spawnBurst3d(hx + d * 4.5, 1.4, hz, col, 26, 5.5, { life: 0.4 }); }, null);
      } else if (prof.extra === 'mystic' || prof.extra === 'rune') {
        spawnShockwave3d(hx, hz, '#ffffff', 4.2, 0.9, 2.2);
        spawnPillar3d(hx, hz, prof.extra === 'rune' ? '#7dffb0' : '#ff9a3d', 4.2, 1.4);
        addTimedFx(1.2, function (p) { if (p > 0.3 && !S._m2) { S._m2 = true; spawnShockwave3d(hx, hz, col, 5.8, 0.8, 2.4); } }, function () { S._m2 = false; });
      } else if (prof.extra === 'shield') {
        addTimedFx(0.9, function (p) { if (p > 0.2 && !S._s2) { S._s2 = true; spawnShockwave3d(hx + d * 1.2, hz, '#ffd166', 5.6, 0.8, 2.0); spawnBurst3d(hx, 1.4, hz, '#ffd166', 30, 5.0, { life: 0.5 }); } }, function () { S._s2 = false; });
      } else if (prof.extra === 'slash') {
        spawnBurst3d(hx + d * 1.5, 1.3, hz, '#ffffff', 24, 6.0, { life: 0.4 });
        spawnShockwave3d(hx, hz, col, 4.0, 0.55, 1.6);
      } else {
        spawnShockwave3d(hx, hz, col, 4.4, 0.6, 1.8);
        spawnSmoke3d(hx, 0.3, hz, col, 4);
      }
    } catch (e) {}
    // [v5.0] 랜덤 필살기 패턴 전용 3D 이펙트 (도약 후 빔 · 번개 폭풍 · 슬램 · 대시 · 폭격 · 도메인)
    try {
      if (V === 'skybeam' || V === 'omega' || V === 'arcnova' || V === 'arcnova2') {
        // [v7.13] 스카이빔 계열 — 9m 기둥·6.8/7.2 대형 충격파를 겹쳐 쏘면 화면이 백색으로 포화돼 정작 유니빔이 묻히던 문제 수정.
        //  → 공중 영웅 발밑에는 가느다란 기둥 + 작은 충격파, 발사 시점에는 착탄 지점 공중 버스트만
        spawnPillar3d(hx + d * 0.1, hz, col, 5.0, 1.0);
        spawnShockwave3d(hx, hz, col, 3.0, 0.65, 1.4);
        addTimedFx(0.9, function (p) { if (p > 0.3 && !S._v2) { S._v2 = true; spawnPillar3d(hx + d * 4.4, hz, col, 4.6, 0.9); spawnBurst3d(hx + d * 4.4, 3.4, hz, col, 34, 5.2, { life: 0.5 }); spawnShockwave3d(hx + d * 4.4, hz, col, 3.6, 0.7, 1.5); } }, function () { S._v2 = false; });
      } else if (V === 'skybolt') {
        for (let i = 0; i < 5; i++) spawnPillar3d(hx + d * (i * 1.4 - 0.6), hz + (i % 2 ? 0.6 : -0.5), i % 2 ? '#ffffff' : col, 7.6, 1.2);
        addTimedFx(0.7, function () { spawnShockwave3d(hx + d * 2.2, hz, col, 7.4, 0.9, 2.6); spawnBurst3d(hx + d * 2.2, 2.4, hz, '#ffffff', 52, 6.5, { life: 0.5 }); }, null);
      } else if (V === 'skyslam' || V === 'worldbreaker' || V === 'vibranium' || V === 'vibranium2') {
        addTimedFx(0.42, function (p) { if (p > 0.2 && !S._v3) { S._v3 = true; spawnShockwave3d(hx + d * 0.6, hz, col, 8.6, 1.1, 3.0); spawnShockwave3d(hx + d * 0.6, hz, '#ffffff', 6.2, 0.9, 2.6); spawnSmoke3d(hx + d * 0.6, 0.3, hz, '#9aa0a6', 10); spawnBurst3d(hx + d * 0.6, 0.6, hz, col, 56, 6.4, { up: 1.6, life: 0.7 }); } }, function () { S._v3 = false; });
      } else if (V === 'dash') {
        spawnBurst3d(hx + d * 1.6, 1.3, hz, '#ffffff', 28, 7.4, { life: 0.4 });
        addTimedFx(0.5, function (p) { if (p > 0.25 && !S._v4) { S._v4 = true; spawnShockwave3d(hx + d * 3.4, hz, col, 5.6, 0.8, 2.2); spawnBurst3d(hx + d * 3.4, 1.2, hz, col, 32, 6.2, { life: 0.45 }); } }, function () { S._v4 = false; });
      } else if (V === 'barrage') {
        for (let i = 0; i < 4; i++) spawnShockwave3d(hx + d * (1.0 + i * 1.8), hz + (i % 2 ? 0.7 : -0.6), i % 2 ? col : '#ffffff', 4.2, 0.7, 2.2);
        addTimedFx(0.8, function () { spawnBurst3d(hx + d * 3.2, 2.2, hz, col, 40, 5.8, { life: 0.6 }); }, null);
      } else if (V === 'domain' || V === 'sovereign' || V === 'doomsday' || V === 'doomsday2') {
        spawnShockwave3d(hx, hz, col, 9.4, 1.0, 2.8);
        spawnShockwave3d(hx, hz, '#ffffff', 6.4, 0.85, 2.4);
        addTimedFx(0.8, function (p) { if (p > 0.3 && !S._v5) { S._v5 = true; spawnShockwave3d(hx, hz, col, 10.6, 1.1, 3.0); spawnPillar3d(hx, hz, col, 8.4, 1.6); } }, function () { S._v5 = false; });
      }
    } catch (e) {}
    // [v6.0] 경쾌한 필살기 3D 카메라 — 현재 전투 시점에서 시전자 쪽으로 슬로우 줌인 + 짧은 궤도 회전 → 타격 직후 원래 전투 시점 복귀 (총 ~0.92초)
    try {
      const camNow = S.camera ? S.camera.position : null;
      const camOk = !!(S.cam && S.cam.init);
      // [v7.5] 출발점 = 현재 카메라(흔들림·킥 제외한 기본 위치) → 시네마틱 진입/재컷마다 뚝 끊기지 않고 현재 위치에서 연속으로 이어간다
      const curX = camOk ? S.cam.x : (camNow ? camNow.x : hx + 2.4), curY = camOk ? S.cam.y : (camNow ? camNow.y : base.y), curZ = camOk ? S.cam.z : (camNow ? camNow.z : hz + base.z);
      const curFov = camOk ? S.cam.fov : (S.camera ? S.camera.fov : base.fov);
      const curLx = camOk ? S.cam.lx : hx + d * 1.2, curLy = camOk ? S.cam.ly : 1.5, curLz = camOk ? S.cam.lz : hz;
      const curRoll = (S.cine.v.amt > 0.001) ? (S.cine.v.roll || 0) : 0;   // 진행 중 시네마틱 롤을 그대로 이어받음 (롤 튐 방지)
      const r0 = Math.max(4.5, Math.hypot(curX - hx, curZ - hz));
      const th0 = Math.atan2(curX - hx, curZ - hz);
      const dTh = (portrait ? 0.30 : 0.38) * d;                       // 짧은 궤도 회전 (~17°~22°)
      // [v7.13] 스카이빔 도약 높이만큼 카메라 프레임·시선도 함께 상승 — 도약한 영웅이 화면 위로 잘리지 않게
      const skyLift = isSkyUltVariant(V) ? 2.8 : 0;
      const r1 = Math.max(4.2, Math.min(r0 * 0.62, base.z * (portrait ? 0.68 : 0.62)) + skyLift * 0.5);
      const y1 = Math.max(1.6, prof.y1 + (portrait ? 0.55 : 0.35) + skyLift * 0.55);
      const lxT = hx + d * (portrait ? 0.30 : 0.55), lyT = (portrait ? 1.72 : 1.52) + skyLift * 0.85, lzT = hz;
      const mkShot = function (th, r, y, fov, roll, amt) {
        return { x: hx + Math.sin(th) * r, y: y, z: hz + Math.cos(th) * r, lx: lxT, ly: lyT, lz: lzT, fov: Math.max(33, fov), roll: roll, amt: amt };
      };
      const s0 = { x: curX, y: curY, z: curZ, lx: curLx, ly: curLy, lz: curLz, fov: curFov, roll: curRoll, amt: 1 };
      const s1 = mkShot(th0 + dTh * 0.45, r0 + (r1 - r0) * 0.5, curY + (y1 - curY) * 0.55, base.fov - (portrait ? 4 : 3), 0.05 * d, 1);
      const s2 = mkShot(th0 + dTh, r1, y1, base.fov - (portrait ? 9 : 7), -0.09 * d, 1);
      const s3 = mkShot(th0 + dTh + 0.05 * d, r1 * 0.93, y1 - 0.12, base.fov - (portrait ? 11 : 8), -0.03 * d, 1);
      const s4 = mkShot(th0 + dTh + 0.05 * d, r1 * 0.93, y1 - 0.12, base.fov, 0, 0);
      shots = [s0, s1, s2, s3, s4];
      S.cine.v.amt = 1; Object.assign(S.cine.v, s0);
      S.stats.lastUltCineDur = ULT_CINE_DUR;
    } catch (eCine) {}
    // [v7.1] Cinematic 2.0 — 5단계 라이트 비트(준비 → 충전 감광 → 임팩트 섬광 → 후폭풍 → 복귀) + 지연 확산 충격파
    try {
      const key = S.keyLight, hemi = S.hemi, heroL = S.heroLight, gmat = S.gmat;
      if (key && hemi && heroL) {
        const k0 = key.intensity, h0 = hemi.intensity, hl0 = heroL.intensity, hc = heroL.color.getHex();
        const gc = new T.Color(col);
        let s2 = false, s3 = false;
        S.stats.ultBeats++;
        addTimedFx(ULT_CINE_DUR, function (p) {
          const t = p * ULT_CINE_DUR;
          if (t < 0.15) return;
          if (t < 0.40) {                       // ①.15~.40 충전: 배경 감광 + 영웅 발광·바닥 문양 발광
            const k = (t - 0.15) / 0.25;
            key.intensity = k0 * (1 - 0.40 * k); hemi.intensity = h0 * (1 - 0.30 * k);
            heroL.intensity = hl0 * (1 + 0.9 * k); heroL.color.copy(gc);
            if (gmat) { gmat.emissive.copy(gc); gmat.emissiveIntensity = 0.22 * k; }
          } else if (t < 0.56) {                // ②.40~.56 임팩트: 섬광 + 2차 확산 충격파 + 쉐이크
            const k = (t - 0.40) / 0.16;
            key.intensity = k0 * 1.10; hemi.intensity = h0;
            heroL.intensity = hl0 * (2.1 - 0.5 * k); heroL.color.copy(gc);
            if (gmat) gmat.emissiveIntensity = 0.30 + 0.12 * Math.sin(k * Math.PI);
            if (!s2) { s2 = true; spawnShockwave3d(hx + d * 1.0, hz, col, prof.key === 'quake' ? 8.4 : 6.8, 0.62, 2.2); spawnShockwave3d(hx + d * 1.0, hz, '#ffffff', prof.key === 'quake' ? 6.0 : 4.8, 0.5, 1.6); }
            if (!s3) { s3 = true; S.extraShake = Math.max(S.extraShake, 18); }
          } else {                              // ③.56~.92 후폭풍→복귀
            const k = Math.min(1, (t - 0.56) / Math.max(0.05, ULT_CINE_DUR - 0.56));
            key.intensity = k0 * (1.10 - 0.10 * k); hemi.intensity = h0;
            heroL.intensity = hl0 * (1.6 - 0.6 * k);
            if (gmat) gmat.emissiveIntensity = 0.30 * (1 - k);
          }
        }, function () {
          try { key.intensity = k0; hemi.intensity = h0; heroL.intensity = hl0; heroL.color.setHex(hc); if (gmat) gmat.emissiveIntensity = 0; } catch (e) {}
        });
      }
    } catch (eBeat) {}
    if (!G) return false;
    try {
      if (S.gsapState.ultTl) S.gsapState.ultTl.kill();
      if (S.gsapState.relTween) { try { S.gsapState.relTween.kill(); } catch (eRT) {} S.gsapState.relTween = null; }   // [v7.5] 진행 중 복귀 페이드 취소
      S.stats.gsapTweens++;
      const tl = G.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: function () { if (S.cine.mode === 'ult') S.cine.mode = ''; } });
      const tw = function (s, dur, ease) { return { x: s.x, y: s.y, z: s.z, lx: s.lx, ly: s.ly, lz: s.lz, fov: s.fov, roll: s.roll, amt: s.amt, duration: dur, ease: ease }; };
      tl.to(S.cine.v, tw(shots[1], 0.20, 'power2.out'), 0)
        .to(S.cine.v, tw(shots[2], 0.22, 'power2.inOut'), 0.20)
        .to(S.cine.v, tw(shots[3], 0.14, 'power2.out'), 0.42)
        .to(S.cine.v, tw(shots[4], Math.max(0.2, ULT_CINE_DUR - 0.56), 'power2.inOut'), 0.56);
      S.gsapState.ultTl = tl;
      return true;
    } catch (e) { return false; }
  }

  /* =================================================================
   * [v7.4] CO-OP CINEMATIC — 2인 협동 필살기 3D 합동 연출
   *  - 파트너 3D 리그(S.coopRig)를 나란히 배치해 둘 다 필살기 포즈로 동시에 카메라 컷을 받는다
   *  - 쌍색 충격파·파티클·기둥으로 합동 타격을 강조 · reset()에서 리그 해제(누수 0)
   * ================================================================= */
  function ensureCoopRig(heroId) {
    if (!heroId || !H3) return null;
    if (S.coopRig && S.coopRig.id === heroId) return S.coopRig;
    if (S.coopRig) { try { S.scene.remove(S.coopRig.rig.root); H3.disposeRig(S.coopRig.rig); } catch (eD) {} S.coopRig = null; }
    try {
      const rig = H3.createRig('hero', heroId);
      rig.root.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
      rig.root.visible = false;
      S.scene.add(rig.root);
      S.coopRig = { id: heroId, rig: rig, root: rig.root };
      S.stats.coopRigs = (S.stats.coopRigs || 0) + 1;
    } catch (e) { S.coopRig = null; }
    return S.coopRig;
  }
  function clearCoopPartner() {
    if (S.coopRig && S.coopRig.root) S.coopRig.root.visible = false;
    return true;
  }
  function playCoopCinematic(heroA, colorA, heroB, colorB, dir, dur, heroX, heroDepth) {
    if (!S.supported || S.contextLost) return false;
    S.stats.coopCinematics = (S.stats.coopCinematics || 0) + 1;
    const d = clamp(dir || 1, -1, 1), D = dur || 1.4;
    const hx = heroX != null ? wx(heroX) : (S.heroRig ? S.heroRig.root.position.x : 0);
    const hz = heroDepth != null ? wz(heroDepth) : (S.heroRig ? S.heroRig.root.position.z : 0);
    const cA = colorA || '#7fe3ff', cB = colorB || '#ffd166';
    // 1) 리드 영웅 3D 필살기 카메라 컷
    playUltCinematic(heroA, cA, d, D, heroX, heroDepth, 'omega');
    // 2) 0.55초 뒤 파트너鏡 컷 + 쌍색 합동 연출
    addTimedFx(Math.max(0.3, D), function (p) {
      if (p > 0.38 && !S._coopCam2) {
        S._coopCam2 = true;
        try { playUltCinematic(heroB, cB, d, D * 0.8, heroX, heroDepth, 'dash'); } catch (e) {}
        spawnShockwave3d(hx + d * 1.0, hz, cB, 7.2, 0.85, 2.4);
        spawnPillar3d(hx + d * 2.4, hz, cB, 5.2, 1.05);
        spawnBurst3d(hx + d * 1.6, 1.5, hz, cB, 40, 6.0, { up: 2.0, life: 0.55 });
      }
    }, function () { S._coopCam2 = false; });
    // 3) 합동 타격 — 쌍색 충격파·파티클·기둥
    spawnShockwave3d(hx + d * 1.4, hz, cA, 7.6, 0.9, 2.6);
    spawnPillar3d(hx + d * 1.6, hz, cA, 5.8, 1.15);
    spawnBurst3d(hx + d * 0.8, 1.4, hz, cA, 44, 6.2, { up: 2.0, life: 0.6 });
    S.extraShake = Math.max(S.extraShake || 0, 20);
    return true;
  }
  /* [v7.5] 시네마틱 조기 종료(협동/필살기 스킵·페이즈 전환·승리 등) — 남은 시네마틱 샷에 머물지 않고
     현재 샷 위치에서 부드럽게 전투 카메라로 복귀(amt → 0 페이드). 하드 컷/스냅 없음. */
  function releaseCinematic(dur) {
    try {
      ['ultTl', 'bossTl', 'finalTl'].forEach(function (k) { if (S.gsapState[k]) { try { S.gsapState[k].kill(); } catch (e) {} S.gsapState[k] = null; } });
      if (!S.cine || !S.cine.v) return false;
      S.stats.cineReleases = (S.stats.cineReleases || 0) + 1;
      const G = global.gsap;
      if (S.cine.v.amt > 0.001) {
        if (G && G.to) {
          S.stats.gsapTweens++;
          S.gsapState.relTween = G.to(S.cine.v, { amt: 0, duration: Math.max(0.12, dur || 0.30), ease: 'power2.out', overwrite: 'auto', onComplete: function () { S.gsapState.relTween = null; if (S.cine.v.amt <= 0.01) { S.cine.v.amt = 0; S.cine.mode = ''; } } });
        } else { S.cine.v.amt = 0; }
      }
      S.cine.mode = S.cine.mode || '';
      return true;
    } catch (e) { return false; }
  }
  function playBossCinematic(kind, opts) {
    if (!S.supported || S.contextLost) return false;
    opts = opts || {};
    const G = global.gsap;
    const bx = opts.x != null ? wx(opts.x) : (S.bossRef ? wx(S.bossRef.x) : 8);
    const bz = opts.depth != null ? wz(opts.depth) : 0;
    const aspect = S.W / Math.max(1, S.H);
    const base = camProfile(aspect, camViewSetting() === 'normal');
    const portrait = aspect < 1;
    const col = opts.color || '#ff5c7a';
    const isPhase = kind === 'phase';
    const dur = isPhase ? BOSS_CINE_PHASE_DUR : BOSS_CINE_INTRO_DUR;
    S.stats.cinematics++;
    if (isPhase) S.stats.phaseCinematic = (S.stats.phaseCinematic || 0) + 1; else S.stats.bossCinematicIntro = (S.stats.bossCinematicIntro || 0) + 1;
    const shots = isPhase ? [
      { t: 0, x: bx + (portrait ? 2.2 : 3.4), y: 1.6, z: bz + base.z * 0.6, lx: bx, ly: 2.4, lz: bz, fov: base.fov - 14, roll: 0.09, amt: 1 },
      { t: 0.40, x: bx - 1.4, y: 3.1, z: bz + base.z * 0.66, lx: bx, ly: 2.8, lz: bz, fov: base.fov - 8, roll: -0.07, amt: 1 },
      { t: 0.78, x: bx - 2.6, y: base.y * 0.96, z: bz + base.z, lx: bx, ly: 2.2, lz: bz, fov: base.fov, roll: 0, amt: 1 },
      { t: dur, x: bx - 2.8, y: base.y, z: bz + base.z, lx: bx, ly: 2.1, lz: bz, fov: base.fov, roll: 0, amt: 0 }
    ] : [
      { t: 0, x: bx + (portrait ? 3.0 : 4.6), y: 1.4, z: bz + base.z * 0.72, lx: bx, ly: 2.4, lz: bz, fov: base.fov - 8, roll: 0.05, amt: 1 },
      { t: 0.50, x: bx - 1.8, y: 2.6, z: bz + base.z * 0.78, lx: bx, ly: 3.0, lz: bz, fov: base.fov - 12, roll: -0.04, amt: 1 },
      { t: 0.98, x: bx - 3.6, y: base.y * 0.92, z: bz + base.z * 1.02, lx: bx, ly: 2.2, lz: bz, fov: base.fov, roll: 0, amt: 1 },
      { t: dur, x: bx - 3.8, y: base.y, z: bz + base.z * 1.05, lx: bx, ly: 2.0, lz: bz, fov: base.fov, roll: 0, amt: 0 }
    ];
    const mode = 'boss_' + kind;
    S.cine.mode = mode; S.cine.v.amt = 1; Object.assign(S.cine.v, shots[0]); S.cine.v.roll = shots[0].roll;
    lightShift(col, isPhase ? 1.4 : 1.5, isPhase ? 1.5 : 2.5);
    spawnShockwave3d(bx, bz, col, isPhase ? 4.4 : 5.0, 0.8, 2.2);
    spawnBurst3d(bx, 1.6, bz, col, isPhase ? 34 : 50, 4.6, { up: 2.2, life: 0.7 });
    S.extraShake = Math.max(S.extraShake, isPhase ? 16 : 12);
    if (!G) return false;
    try {
      if (S.gsapState.bossTl) S.gsapState.bossTl.kill();
      if (S.gsapState.relTween) { try { S.gsapState.relTween.kill(); } catch (eRT2) {} S.gsapState.relTween = null; }
      S.stats.gsapTweens++;
      const tl = G.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: function () { if (S.cine.mode === mode) S.cine.mode = ''; } });
      const s1 = shots[1], s2 = shots[2], s3 = shots[3];
      tl.to(S.cine.v, { x: s1.x, y: s1.y, z: s1.z, lx: s1.lx, ly: s1.ly, lz: s1.lz, fov: s1.fov, roll: s1.roll, duration: s1.t, ease: 'power3.out' }, 0)
        .to(S.cine.v, { x: s2.x, y: s2.y, z: s2.z, lx: s2.lx, ly: s2.ly, lz: s2.lz, fov: s2.fov, roll: s2.roll, duration: Math.max(0.3, s2.t - s1.t), ease: isPhase ? 'expo.out' : 'power2.inOut' }, s1.t)
        .to(S.cine.v, { x: s3.x, y: s3.y, z: s3.z, lx: s3.lx, ly: s3.ly, lz: s3.lz, fov: s3.fov, roll: s3.roll, amt: 0, duration: Math.max(0.3, s3.t - s2.t), ease: 'power2.in' }, s2.t);
      S.gsapState.bossTl = tl;
      return true;
    } catch (e) { return false; }
  }
  function playFinalEvent(type, opts) {
    if (!S.supported || S.contextLost) return false;
    opts = opts || {};
    const G = global.gsap;
    const bx = opts.x != null ? wx(opts.x) : (S.bossRef ? wx(S.bossRef.x) : 6);
    const bz = opts.depth != null ? wz(opts.depth) : 0;
    const aspect = S.W / Math.max(1, S.H);
    const base = camProfile(aspect, camViewSetting() === 'normal');
    const portrait = aspect < 1;
    const isDoom = String(type || '').indexOf('doom') >= 0;
    const colA = opts.color || (isDoom ? '#7dffb0' : '#fbbf24');
    const colB = isDoom ? '#c084fc' : '#f43f5e';
    const dur = 3.4;
    S.stats.finalEvents++; S.stats.cinematics++; S.stats.lastFinalEvent = opts.label || type || 'final';
    const shots = [
      { x: bx + (portrait ? 4.5 : 7.0), y: 1.2, z: bz + base.z * 0.55, lx: bx, ly: 2.6, lz: bz, fov: base.fov - 14, roll: 0.12 },
      { x: bx - 0.5, y: 0.9, z: bz + base.z * 0.42, lx: bx, ly: 3.4, lz: bz, fov: base.fov - 18, roll: -0.1 },
      { x: bx - (portrait ? 4.2 : 6.4), y: 3.4, z: bz + base.z * 0.52, lx: bx, ly: 2.6, lz: bz, fov: base.fov - 8, roll: 0.08 },
      { x: bx - 2.2, y: base.y * 1.15, z: bz + base.z * 1.12, lx: bx, ly: 2.2, lz: bz, fov: base.fov, roll: 0 },
      { x: bx - 2.4, y: base.y, z: bz + base.z * 1.08, lx: bx, ly: 2.0, lz: bz, fov: base.fov, roll: 0, amt: 0 }
    ];
    S.cine.mode = 'final'; S.cine.v.amt = 1; Object.assign(S.cine.v, shots[0]); S.cine.v.roll = shots[0].roll;
    lightShift(colA, 2.2, dur * 0.92);
    spawnShockwave3d(bx, bz, colA, 7.5, 1.1, 3.0);
    spawnShockwave3d(bx, bz, colB, 5.4, 0.95, 2.4);
    spawnPillar3d(bx, bz, colA, 3.0, 1.7);
    spawnPillar3d(bx + 1.5, bz - 0.6, colB, 2.2, 1.5);
    spawnBurst3d(bx, 2.0, bz, colA, 120, 8.0, { up: 4.5, life: 1.1 });
    spawnBurst3d(bx, 3.0, bz, colB, 80, 6.0, { up: 6.0, life: 1.3 });
    S.extraShake = Math.max(S.extraShake, 22);
    if (!G) return false;
    try {
      if (S.gsapState.finalTl) S.gsapState.finalTl.kill();
      if (S.gsapState.relTween) { try { S.gsapState.relTween.kill(); } catch (eRT3) {} S.gsapState.relTween = null; }
      S.stats.gsapTweens++;
      const tl = G.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: function () { if (S.cine.mode === 'final') S.cine.mode = ''; } });
      tl.to(S.cine.v, { x: shots[1].x, y: shots[1].y, z: shots[1].z, lx: shots[1].lx, ly: shots[1].ly, lz: shots[1].lz, fov: shots[1].fov, roll: shots[1].roll, duration: 0.75, ease: 'expo.out' }, 0)
        .to(S.cine.v, { x: shots[2].x, y: shots[2].y, z: shots[2].z, lx: shots[2].lx, ly: shots[2].ly, lz: shots[2].lz, fov: shots[2].fov, roll: shots[2].roll, duration: 0.95, ease: 'power3.inOut' }, 0.8)
        .to(S.cine.v, { x: shots[3].x, y: shots[3].y, z: shots[3].z, lx: shots[3].lx, ly: shots[3].ly, lz: shots[3].lz, fov: shots[3].fov, roll: 0, duration: 0.9, ease: 'power2.inOut' }, 1.8)
        .to(S.cine.v, { x: shots[4].x, y: shots[4].y, z: shots[4].z, lx: shots[4].lx, ly: shots[4].ly, lz: shots[4].lz, fov: shots[4].fov, roll: 0, amt: 0, duration: 0.65, ease: 'power2.in' }, 2.75)
        .call(function () { spawnShockwave3d(bx, bz, colB, 9.0, 1.2, 3.4); spawnBurst3d(bx, 2.4, bz, '#ffffff', 90, 9.0, { up: 5.0, life: 1.0 }); }, null, 1.15)
        .call(function () { spawnShockwave3d(bx, bz, colA, 11.0, 1.4, 3.8); spawnPillar3d(bx, bz, '#ffffff', 4.0, 1.4); }, null, 2.3);
      S.gsapState.finalTl = tl;
      return true;
    } catch (e) { return false; }
  }
  function updateStageFx(B, dt) {
    // shockwaves · pillars · timed FX
    for (let i = S.shockwaves.length - 1; i >= 0; i--) {
      const f = S.shockwaves[i]; f.t += dt;
      const p = clamp(f.t / f.dur, 0, 1);
      try { f.fn(p, dt); } catch (e) {}
      if (p >= 1) { try { f.cleanup && f.cleanup(); } catch (e) {} S.shockwaves.splice(i, 1); }
    }
    // pooled hit debris
    for (let i = 0; i < S.debrisPool.length; i++) {
      const d = S.debrisPool[i]; if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) { d.active = false; d.mesh.visible = false; continue; }
      d.vy -= 13 * dt;
      d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
      if (d.mesh.position.y < 0.06) { d.mesh.position.y = 0.06; d.vy = Math.abs(d.vy) * 0.32; d.vx *= 0.6; d.vz *= 0.6; }
      d.mesh.rotation.x += d.rx * dt; d.mesh.rotation.y += d.ry * dt; d.mesh.rotation.z += d.rz * dt;
      const k = d.life / d.max; d.mesh.material.opacity = Math.min(1, k * 2.2); d.mesh.scale.setScalar(d.base * (0.5 + k * 0.6));
    }
    // pooled dynamic hit point lights
    for (let i = 0; i < S.hitLights.length; i++) {
      const h = S.hitLights[i]; if (!h.light.visible) continue;
      h.t -= dt;
      if (h.t <= 0) { h.light.visible = false; h.light.intensity = 0; continue; }
      const k = h.t / h.dur; h.light.intensity = h.base * k * k;
    }
    // [REBORN MAX] 잔상 업데이트 (확장하며 페이드)
    if (S.ghostPool) {
      for (let i = 0; i < S.ghostPool.length; i++) {
        const g = S.ghostPool[i]; if (!g.active) continue;
        g.t += dt; const k = clamp(g.t / g.dur, 0, 1);
        if (k >= 1) { g.active = false; g.mesh.visible = false; continue; }
        const s = g.base * (1 + k * 0.16); g.mesh.scale.set(s, s, s);
        g.mesh.material.opacity = 0.5 * (1 - k) * (1 - k);
      }
    }
    // [REBORN MAX] 연기·먼지 퍼프 업데이트
    if (S.smokePool) {
      for (let i = 0; i < S.smokePool.length; i++) {
        const p = S.smokePool[i]; if (!p.active) continue;
        p.t += dt; const k = clamp(p.t / p.dur, 0, 1);
        if (k >= 1) { p.active = false; p.mesh.visible = false; continue; }
        p.mesh.position.y += p.vy * dt; p.mesh.position.x += p.vx * dt;
        const s = p.base * (0.7 + k * 1.5); p.mesh.scale.set(s, s * 0.85, s);
        p.mesh.material.opacity = 0.5 * (1 - k) * (1 - k * 0.6);
      }
    }
    // Battle3D-originated burst particles
    const P = S.p2;
    if (P && P.points) {
      const list = P.list;
      for (let i = list.length - 1; i >= 0; i--) {
        const q = list[i]; q.life -= dt;
        if (q.life <= 0) { list[i] = list[list.length - 1]; list.pop(); continue; }
        q.vy -= 5.2 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (q.y < 0.05) { q.y = 0.05; q.vy = Math.abs(q.vy) * 0.3; q.vx *= 0.7; q.vz *= 0.7; }
      }
      const n = Math.min(list.length, P.max);
      for (let i = 0; i < n; i++) {
        const q = list[i]; const k = clamp(q.life / q.max, 0, 1);
        P.pos[i * 3] = q.x; P.pos[i * 3 + 1] = q.y; P.pos[i * 3 + 2] = q.z;
        P.col[i * 3] = q.r * k; P.col[i * 3 + 1] = q.g * k; P.col[i * 3 + 2] = q.b * k;
      }
      P.geo.setDrawRange(0, n);
      P.geo.attributes.position.needsUpdate = true; P.geo.attributes.color.needsUpdate = true;
    }
  }

  /* ---------------- 메인 렌더 ---------------- */
  function render(B, realDt) {
    if (!S.supported) { return false; }
    if (!B || !B.active) return false;
    // [FREEZE GUARD] WebGL 컨텍스트 손실/스톨 감지 → 2D 폴백으로 즉시 넘김
    if (S.contextLost) return false;
    if (S.renderer && S.renderer.getContext) {
      try { const gl = S.renderer.getContext(); if (gl && gl.isContextLost && gl.isContextLost()) { S.contextLost = true; S.supported = false; return false; } } catch (e) {}
    }
    const real = Math.max(0.001, realDt || 0.016);
    const dt = Math.min(0.05, real);
    S.time = B.time;
    S.stats.frames++;
    const V4 = global.HEROES_V4;

    // 챕터별 배경·조명 테마 적용 (챕터 1~5 + INFINITY WAR 스테이지 테마)
    const chap = B.iwTheme ? B.iwTheme : (B.chapter || 1);
    if (S.themeId !== chap) applyTheme(chap);

    /* ---- v4.0 그래픽 품질 자동 조정 (저사양/소프트웨어 WebGL·저FPS) ---- */
    const uq = B.quality || S.userQuality || 'high';
    if (uq !== S.userQuality) { S.userQuality = uq; applyQuality(); }
    S.perf.frames++; S.perf.acc += real;
    if (!S.autoDisabled && S.perf.acc >= 2.2) {
      const fps = S.perf.frames / S.perf.acc;
      S.perf.fps = Math.round(fps * 10) / 10;
      if (S.perf.frames >= 12) {
        if (fps < 26) { S.perf.badStreak++; S.perf.goodStreak = 0; }   // [PERF] 20→26fps: 모바일에서 뚝뚝 끊기는 구간도 자동 품질 강등 대상
        else if (fps > 50) { S.perf.goodStreak++; S.perf.badStreak = 0; }
        else { S.perf.badStreak = 0; S.perf.goodStreak = 0; }
        if (S.perf.badStreak >= 2 && S.autoLevel < 2) {
          S.autoLevel++; S.autoAdjusted = true;
          S.autoReason = (S.autoReason ? S.autoReason + '+' : '') + 'fps-' + Math.round(fps);
          S.perf.badStreak = 0;
          applyQuality();
        }
      }
      S.perf.frames = 0; S.perf.acc = 0;
    }

    const h = B.heroes && B.heroes[B.activeIdx];
    if (!h) return false;
    const rig = ensureHero(h);
    const isUlt = !!B.ultAnim;
    const ultT = isUlt ? B.ultAnim.t : 0;

    /* ---- 영웅 포즈 ---- */
    const facing = h.facing || 1;
    let hY = wy(h.z) + (rig.hover || 0);
    // [v7.13] 필살기 도약·부양 궤적 — 컷인(ultT<0) 구간은 0으로 고정(땅 밑 꺼짐·NaN 방지), omega도 스카이빔 계열로 도약
    if (isUlt && B.ultAnim.heroId === h.id) hY += ultHeroLift(h.id, B.ultAnim.v || 'classic', ultT);
    rig.root.position.set(wx(h.x), hY, wz(h.depth));
    rig.root.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    // [v7.12] 퀀텀 앤트 — 축소/거대화 스케일 변화 연출 (GLB·절차 리그 공통, 부드러운 보간)
    if (h.id === 'antman') {
      const _aBase = rig.sizeScale || 1;
      const _aTgt = _aBase * Math.max(0.2, Math.min(2.4, (h.antScale || 1) * (h.antPulse || 1)));
      const _aCur = rig.root.scale.x;
      const _aNew = _aCur + (_aTgt - _aCur) * Math.min(1, dt * 26);
      rig.root.scale.setScalar(_aNew);
      const _aMode = (h.antScale || 1) < 0.6 ? 'shrink' : (h.antScale || 1) > 1.3 ? 'giant' : 'normal';
      if (S._antMode !== _aMode) {
        S._antMode = _aMode;
        if (_aMode === 'giant') {
          spawnShockwave3d(wx(h.x), wz(h.depth), '#6ee7ff', 5.4, 0.62, 2.0);
          spawnBurst3d(wx(h.x), 0.8, wz(h.depth), '#dffaff', 30, 4.8, { up: 1.8, life: 0.5 });
        } else if (_aMode === 'shrink') {
          spawnBurst3d(wx(h.x), 1.0, wz(h.depth), '#9ff3ff', 18, 3.6, { up: 0.8, life: 0.35 });
          spawnAfterimage(wx(h.x), 0.95, wz(h.depth), '#6ee7ff', 0.9);
        }
      }
    }
    let hAnim = h.anim || 'IDLE';
    if (!h.alive) hAnim = 'DEATH';
    else if (isUlt && B.ultAnim.heroId === h.id) hAnim = 'ULTIMATE';
    else if (h.guardT > 0) hAnim = 'GUARD';
    S.stats.heroAnims = S.stats.heroAnims || {};
    const hst = S._heroAnimSt || (S._heroAnimSt = {});
    hst.anim = hAnim; hst.time = B.time; hst.animT = h.animT || 0; hst.animDur = h.animDur || 0.4;
    hst.runSpeed = (h.stats && h.stats.spd || 240) / 240;
    hst.ultT = ultT; hst.ultDur = isUlt ? B.ultAnim.dur : 2.2;
    hst.rageMode = !!(B.ev && B.ev.rageT > 0); hst.guard = h.guardT > 0; hst.hitFlash = h.hitFlash || 0;
    hst.variant = (!isUlt && hAnim === 'ATTACK') ? (h.strikeKind || 'punch') : '';
    H3.animate(rig, hst);
    const _ak = h.id + ':' + hAnim + (hAnim === 'ATTACK' && h.strikeKind ? ':' + h.strikeKind : ''); S.stats.heroAnims[_ak] = (S.stats.heroAnims[_ak] || 0) + 1;
    S.stats.lastHeroAnim = hAnim; S.stats.lastHeroModel = rig.fromGLB ? 'glb' : 'proc';
    /* [2027-01-01] 아크 검기 트레일 — 기본 공격·스킬·공중 공격 모션 시작 순간 스폰 */
    try {
      const _atk = (hAnim === 'ATTACK' || hAnim === 'SKILL' || hAnim === 'AIR_COMBO' || hAnim === 'JUMP_ATTACK');
      const _at = h.animT || 0;
      const _gcol = (h.cfg && h.cfg.glow) || '#9fd0ff';
      if (_atk && h.alive && (S._arcPrev == null || _at < S._arcPrev - 0.01)) {
        if (hAnim === 'ATTACK') {
          const sk = h.strikeKind || 'punch';
          if (sk === 'heavy') {
            spawnSlashArc(h, rig, facing, '#ffd166', { kind: 'heavy', scale: 2.9, dur: 0.32, y: 1.1 });
            spawnSlashArc(h, rig, facing, _gcol, { kind: 'heavy', dir: -1, scale: 2.4, dur: 0.30, y: 0.98, tilt: -0.4 });
          } else if (sk === 'kick') {
            spawnSlashArc(h, rig, facing, '#ffe08a', { kind: 'kick', scale: 2.2, dur: 0.23, y: 0.78, tilt: 0.5 });
          } else if (sk === 'air' || sk === 'air_finish') {
            spawnSlashArc(h, rig, facing, _gcol, { kind: sk === 'air_finish' ? 'heavy' : 'punch', scale: sk === 'air_finish' ? 2.8 : 2.2, dur: 0.25, y: 1.2 });
          } else {
            spawnSlashArc(h, rig, facing, '#ffd166', { kind: 'punch', scale: 2.0, dur: 0.21, y: 1.06 });
          }
        } else if (hAnim === 'SKILL') {
          spawnSlashArc(h, rig, facing, '#ffd166', { kind: 'skill', scale: 2.8, dur: 0.34, y: 1.1 });
          spawnSlashArc(h, rig, facing, _gcol, { kind: 'skill', dir: -1, scale: 2.4, dur: 0.32, y: 0.95, tilt: -0.35 });
        } else {
          spawnSlashArc(h, rig, facing, _gcol, { kind: 'punch', scale: 2.3, dur: 0.25, y: 1.15 });
        }
      }
      S._arcPrev = _atk ? _at : null;
      /* 필살기 액션 시작 순간 — 큰 시안/골든 아크 2장 */
      if (isUlt && ultT >= 0 && B.ultAnim.heroId === h.id && S._ultArcRef !== B.ultAnim) {
        S._ultArcRef = B.ultAnim;
        spawnSlashArc(h, rig, facing, _gcol, { kind: 'ult', scale: 4.0, dur: 0.5, y: 1.3 });
        spawnSlashArc(h, rig, facing, '#ffd166', { kind: 'ult', dir: -1, scale: 3.3, dur: 0.46, y: 1.05, tilt: -0.45 });
      }
    } catch (eArc2) {}
    // [v7.4] 2인 협동 필살기 — 파트너 3D 리그를 나란히 세우고 동시에 필살기 포즈
    try {
      if (B.coopUlt && B.coopUlt.b) {
        const cr = ensureCoopRig(B.coopUlt.heroB);
        if (cr) {
          const sb = B.coopUlt.b;
          const off = (facing > 0 ? -1.05 : 1.05);
          cr.root.visible = true;
          cr.root.position.set(wx(sb.x) + off, wy(sb.z) + (cr.rig.hover || 0), wz(sb.depth));
          cr.root.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
          const cst = S._coopAnimSt || (S._coopAnimSt = {});
          cst.anim = 'ULTIMATE'; cst.time = B.time; cst.animT = sb.animT || 0; cst.animDur = 0.4; cst.runSpeed = 1; cst.ultT = (B.coopUlt.t || 0) * 0.82; cst.ultDur = 5.0; cst.rageMode = false; cst.guard = false; cst.hitFlash = 0; cst.variant = '';
          H3.animate(cr.rig, cst);
          S.stats.coopRigFrames = (S.stats.coopRigFrames || 0) + 1;
        }
      } else if (S.coopRig && S.coopRig.root && S.coopRig.root.visible) { S.coopRig.root.visible = false; }
    } catch (eCoopR) {}
    // 헐크 달리기 지면 진동 + 먼지
    if (rig.isHulk && hAnim === 'RUN' && h.alive) {
      S.hulkStepT -= dt;
      if (S.hulkStepT <= 0) {
        S.hulkStepT = 0.34;
        S.extraShake = Math.max(S.extraShake, 5.5);
        if (B.cam && (B.cam.shake || 0) < 3.2) B.cam.shake = 3.2;
        for (let i = 0; i < 4; i++) S.hulkDust.push({ x: wx(h.x) - facing * 0.3 + rand(-0.2, 0.2), z: wz(h.depth) + rand(-0.3, 0.3), y: 0.1, t: 0, life: 0.5 });
      }
    }
    if (h.hitFlash > 0) rig.root.position.x -= facing * 0.06 * Math.sin(Math.min(1, h.hitFlash * 6) * Math.PI);
    // 영웅 3점 라이트 (키·림·지면 반사)
    S.heroLight.position.set(wx(h.x), 2.2, wz(h.depth) + 1.6);
    const glowC = (h.cfg && h.cfg.glow) || '#7fe3ff';
    S.heroLight.color.set(glowC);
    // [REBORN MAX] 회피·점프 공격·공중 콤보·필살기 잔상 트레일
    const ghostActive = h.alive && (hAnim === 'DODGE' || hAnim === 'JUMP_ATTACK' || hAnim === 'AIR_COMBO' || (isUlt && ultT < 0.9));
    if (ghostActive) {
      S.ghostT -= dt;
      if (S.ghostT <= 0) {
        S.ghostT = 0.045;
        spawnAfterimage(wx(h.x), 0.95 + hY, wz(h.depth), glowC, rig.isHulk ? 1.42 : (rig.sizeScale || 1));
      }
    } else S.ghostT = 0;
    S.heroLight.intensity = isUlt ? 15 : (B.ev && B.ev.rageT > 0 ? 11 : 7);
    if (S.heroRimLight) {
      S.heroRimLight.position.set(wx(h.x) - facing * 0.4, 2.5, wz(h.depth) - 1.4);
      S.heroRimLight.intensity = isUlt ? 11 : (B.ev && B.ev.rageT > 0 ? 8 : 4.2);
    }
    if (S.groundBounce) { S.groundBounce.position.set(wx(h.x), 0.25, wz(h.depth) + 0.6); }
    S.keyLight.position.set(wx(h.x) - 5, 15, wz(h.depth) + 8);
    S.keyLight.target.position.set(wx(h.x) + 2, 0, wz(h.depth));
    S.keyLight.target.updateMatrixWorld();

    /* ---- 헐크 먼지 파티클(로컬) ---- */
    for (let i = S.hulkDust.length - 1; i >= 0; i--) {
      const d = S.hulkDust[i]; d.t += dt; if (d.t >= d.life) { S.hulkDust.splice(i, 1); continue; }
      d.y += dt * 0.7; d.x -= facing * dt * 0.6;
    }

    /* ---- 적 (오브젝트 풀링 · 7종 모션 · 보스 등장/페이즈/처치 연출) ---- */
    const seen = S._seenE; seen.clear();
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      seen.add(e.id);
      const wantBoss = !!e.isBoss;
      const rigKind = wantBoss ? 'boss' : 'enemy';
      const rigId = wantBoss ? (e.modelId || e.cfg.id || e.type) : e.type;
      const glbReady = !!(global.GLBModels && global.GLBModels.has(rigKind, rigId));
      let r = S.enemyRigs.get(e.id);
      if (r && wantBoss && (!!r.fromGLB !== glbReady)) {
        // GLB 모델이 뒤늦게 도착하면 절차 리그를 GLB 리그로 교체
        try { S.scene.remove(r.root); disposeObj(r.root); } catch (e2) {}
        S.enemyRigs.delete(e.id); r = null;
      }
      if (!r && !glbReady && global.GLBModels) {
        const rk = rigKind + ':' + rigId + (wantBoss ? ':boss' : '');
        if (!S.glbReq[rk]) { S.glbReq[rk] = 1; try { const pr = global.GLBModels.load(rigKind, rigId); if (pr && pr.catch) pr.catch(function () {}); } catch (e2) {} }
      }
      if (!r) {
        if (wantBoss) {
          r = H3.createRig('boss', rigId, { cfg: e.cfg });
          r.isBoss = true; r.kind = 'boss';
          let mc = 0; r.root.traverse(function (o) { if (o.isMesh) { mc++; o.castShadow = true; o.receiveShadow = S.quality !== 'low'; } });
          S.stats.bossMeshes[e.type] = mc;
          S.stats.bossFeatures[e.type] = (r.bossFeatures || []).slice();
          S.stats.bossModel = r.fromGLB ? 'glb' : 'proc';
          r.homeScale = r.root.scale.clone();
        } else {
          const pk = 'enemy:' + e.type + ':' + (e.elite ? 1 : 0) + ':' + (e.strongElite ? 1 : 0) + (glbReady ? ':g' : ':p') + (S.quality === 'low' ? ':L' : ':H');
          const pool = S.enemyRigPool[pk] || [];
          if (pool.length) {
            r = pool.pop(); S.stats.pools.enemyReused++;
            r.root.visible = true; r.root.rotation.set(0, 0, 0); r.root.scale.copy(r.homeScale);
          } else {
            r = H3.createRig('enemy', e.type, { elite: !!e.elite, strongElite: !!e.strongElite, low: S.quality === 'low' });
            r.poolKey = pk; r.kind = 'enemy'; r.isBoss = false; r.homeScale = r.root.scale.clone();
            r.root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = S.quality !== 'low'; } });
          }
        }
        if (r.fromGLB) S.stats.glbRigs++;
        r.baseScale = r.homeScale.x * (wantBoss && e.cfg && e.cfg.scale3d ? e.cfg.scale3d : 1);
        S.enemyRigs.set(e.id, r); S.scene.add(r.root);
      } else if (!wantBoss && r.isBoss === true) {
        r.isBoss = false;
      }
      const eFacing = e.facing || -1;
      const baseScale = r.baseScale || r.homeScale.x || 1;
      let ey = wy(e.z || 0) + (r.hover || 0);
      const eyGround = ey;
      r.root.position.set(wx(e.x), ey, wz(e.depth));
      r.root.rotation.set(0, eFacing > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      const flash = e.hitFlash > 0 ? 1 : 0;
      let scaleMul = (1 + flash * 0.025);
      let animName;
      let animTuse = e.dead ? (e.deadT || 0) : (e.animT || 0);
      let animDurUse = e.windup > 0 ? (e.windupDur || 0.5) : (e.animDur || 0.4);
      let prof = e.profile || null;

      if (wantBoss) {
        // ---- 보스 등장 전용 카메라 컷 + 강림 연출 ----
        if (B.phase === 'intro' && B.isBossIntro && B.introT > 0) {
          const dur = (e.cfg && e.cfg.iw) ? 3.0 : ((prof && (prof.tier === 'final' || prof.tier === 'late')) ? 3.0 : 2.7);
          const k = clamp(1 - B.introT / dur, 0, 1);
          const ease = 1 - Math.pow(1 - k, 3);
          const arch = (prof && prof.archetype) || r.bossArchetype || 'mech';
          S.stats.bossIntro = true;
          if (arch === 'mech' || arch === 'titan' || arch === 'brute') {
            ey += (1 - ease) * 5.6;
            scaleMul *= 0.72 + 0.28 * ease;
            r.root.rotation.y += (1 - ease) * 3.6;
          } else {
            ey = eyGround - (1 - ease) * 1.7 + Math.sin(k * Math.PI) * 0.18;
            scaleMul *= 0.62 + 0.38 * ease;
            r.root.rotation.y += (1 - ease) * (arch === 'cosmic' ? 4.5 : 2.2);
          }
        }
        // ---- 보스 페이즈 외형 변화: 체격·오라 강화 ----
        const ph = e.phase || 1;
        if (e.cfg && e.cfg.dsBoss) scaleMul *= 1 + 0.14 * ((e.dsPhase || 1) - 1) + 0.018 * Math.sin(B.time * 8);
        else scaleMul *= 1 + 0.055 * (ph - 1) + (e.enraged ? 0.015 * Math.sin(B.time * 9) : 0);
        // ---- 보스 처치 슬로모션: 붕괴하며 잦아드는 스케일 ----
        if (e.dead) {
          const dtm = e.deadT || 0;
          scaleMul *= clamp(1 - Math.max(0, dtm - 1.25) * 0.12, 0.68, 1);
          ey = eyGround;
        }
        animName = e.dead ? 'DEATH' : (e.anim || 'IDLE');
        animDurUse = e.dead ? 1.2 : (e.animDur || 0.7);
      } else {
        // 일반 적: v4.0 7종 모션 (Idle/Walk/Attack/Hit/Knockback/Stun/Death) + [REBORN MAX] Guard/Evade/AirHit/Down
        if (e.dead) animName = 'DEATH';
        else if (e.motion7) animName = e.motion7;
        else if (e.launchT > 0 || (e.knockT > 0)) animName = 'Knockback';
        else if (e.stun > 0) animName = 'Stun';
        else if (e.windup > 0) animName = 'Attack';
        else if (e.anim === 'HIT' || e.hitT > 0) animName = 'Hit';
        else if (e.anim === 'RUN') animName = 'Walk';
        else animName = 'Idle';
        // [REBORN MAX] 모션 이름 정규화 — Dodge→EVADE, Down→DOWN, AirHit→AIR_HIT, Guard→GUARD
        if (!e.dead) {
          if (e.guardT > 0 && animName !== 'Down' && animName !== 'AirHit') animName = 'GUARD';
          else if (animName === 'Dodge') animName = 'EVADE';
          else if (animName === 'Down') animName = 'DOWN';
          else if (animName === 'AirHit') animName = 'AIR_HIT';
        }
        const mk = String(animName).toUpperCase();
        if (!e.dead || mk === 'DEATH') S.stats.motions[mk] = (S.stats.motions[mk] || 0) + 1;
        if (e.dead) ey = Math.max(0, eyGround - Math.min(0.3, (e.deadT || 0) * 0.4));
        // 격노한 적은 미세한 붉은 스케일 펄스
        if (e.enrage && !e.dead) scaleMul *= 1.025 + 0.012 * Math.sin(B.time * 12 + e.id);
      }
      r.root.position.set(wx(e.x), ey, wz(e.depth));
      r.root.scale.setScalar(baseScale * scaleMul);
      const phaseCol = (prof && prof.phases && prof.phases[(e.phase || 1) - 1] && prof.phases[(e.phase || 1) - 1].color) || (e.cfg && e.cfg.coreCol) || '#ff5c7a';
      const est = S._enemyAnimSt || (S._enemyAnimSt = {});
      est.anim = animName; est.time = B.time + (e.id % 7) * 0.37; est.animT = animTuse; est.animDur = animDurUse;
      est.hitFlash = flash; est.rageMode = !!(e.enraged || e.enrage); est.bossPhase = e.phase || 1; est.phaseColor = phaseCol; est.enraged = !!e.enraged;
      est.evadeDir = (e.dodgeVec || 1) >= 0 ? 1 : -1;
      est.runSpeed = e.isBoss ? 1 : clamp((e.spd || 120) / 150, 0.6, 1.6);
      H3.animate(r, est);
    }
    S.enemyRigs.forEach(function (r, id) {
      if (!seen.has(id)) {
        S.scene.remove(r.root);
        S.enemyRigs.delete(id);
        if (!r.isBoss && r.poolKey) {
          const pool = S.enemyRigPool[r.poolKey] || (S.enemyRigPool[r.poolKey] = []);
          if (pool.length < 8) { r.root.visible = false; r.root.rotation.set(0, 0, 0); r.root.scale.copy(r.homeScale); pool.push(r); }
          else disposeObj(r.root);
        } else if (r.isBoss) disposeObj(r.root);
      }
    });

    /* ---- 둠 봇 ---- */
    const seenBot = S._seenBot; seenBot.clear();
    for (let i = 0; i < (B.bots || []).length; i++) {
      const b = B.bots[i]; seenBot.add(b.id);
      let r = S.botRigs.get(b.id);
      if (!r) { r = H3.createRig('bot'); S.botRigs.set(b.id, r); S.scene.add(r.root); }
      r.root.position.set(wx(b.x), 0.55 + Math.sin(B.time * 4 + b.id) * 0.12, wz(b.depth));
      r.joints.body.rotation.y = B.time * 2.2;
    }
    S.botRigs.forEach(function (r, id) { if (!seenBot.has(id)) { S.scene.remove(r.root); S.botRigs.delete(id); } });

    /* ---- [v7.1] 접지 그림자(발밑 소프트 섀도) + 대기 미스트 업데이트 ---- */
    if (S.contact) {
      try {
        const c = S.contact, dm = c.dummy; let ci = 0;
        if (h && h.alive !== false) {
          dm.position.set(wx(h.x), 0.022, wz(h.depth)); dm.rotation.set(-Math.PI / 2, 0, 0);
          const hs = rig.isHulk ? 1.0 : 0.68; dm.scale.set(hs * 2.1, hs * 0.95, 1); dm.updateMatrix(); c.mesh.setMatrixAt(ci++, dm.matrix);
        }
        for (let i = 0; i < B.enemies.length && ci < c.count; i++) {
          const e = B.enemies[i]; if (e.dead) continue;
          const es = e.isBoss ? Math.min(2.4, 0.95 * ((e.cfg && e.cfg.scale3d) || 1)) : (e.elite ? 0.82 : 0.62);
          dm.position.set(wx(e.x), 0.022, wz(e.depth)); dm.rotation.set(-Math.PI / 2, 0, 0);
          dm.scale.set(es * 2.1, es * 0.95, 1); dm.updateMatrix(); c.mesh.setMatrixAt(ci++, dm.matrix);
        }
        for (let i = ci; i < c.count; i++) { dm.position.set(0, -60, 0); dm.scale.set(0.0001, 0.0001, 0.0001); dm.updateMatrix(); c.mesh.setMatrixAt(i, dm.matrix); }
        c.mesh.instanceMatrix.needsUpdate = true;
        S.stats.contactShadows = ci;
      } catch (eCS) {}
    }
    if (S.mists) {
      for (let i = 0; i < S.mists.length; i++) {
        const m = S.mists[i];
        m.mesh.position.x = 24 + Math.sin(B.time * m.speed) * 4.5;
        m.mesh.material.opacity = m.base * (0.85 + 0.15 * Math.sin(B.time * 0.7 + i * 1.7));
      }
    }

    /* ---- 투사체 (풀링) ---- */
    const seenP = S._seenP; seenP.clear();
    for (let i = 0; i < B.projectiles.length; i++) {
      const p = B.projectiles[i]; seenP.add(p);
      let m = S.projMeshes.get(p);
      if (!m) {
        const pk = p.kind || 'bolt';
        const pool = S.projPool[pk] || (S.projPool[pk] = []);
        if (pool.length) {
          m = pool.pop(); S.stats.pools.projReused++;
          m.visible = true;
          if (m.userData) { m.userData.px = m.userData.py = m.userData.pz = null; }
        } else { m = makeProjMesh(p); m.userData = m.userData || {}; m.userData.__pool = pk; }
        S.projMeshes.set(p, m); S.scene.add(m);
      }
      const py = wy(p.y != null ? p.y : 55) + (p.kind === 'missile' ? 0.2 : 0);
      m.position.set(wx(p.x), py, wz(p.depth));
      if (p.kind === 'shield' || p.kind === 'hammer') { m.rotation.y = (p.spin || 0); }
      else if (p.kind === 'missile') { updateMissileMesh(p, m, dt, wx(p.x), py, wz(p.depth)); }
      else { m.rotation.y = (p.vx || 1) >= 0 ? 0 : Math.PI; m.rotation.z = clamp(Math.atan2((p.vd || 0) * DEPTH_Z * 100, Math.abs(p.vx || 800)), -1.2, 1.2) * ((p.vx || 1) >= 0 ? 1 : -1); }
    }
    S.projMeshes.forEach(function (m, p) {
      if (!seenP.has(p)) {
        S.scene.remove(m); S.projMeshes.delete(p);
        const pk = m.userData && m.userData.__pool;
        if (pk) {
          const pool = S.projPool[pk] || (S.projPool[pk] = []);
          if (pool.length < 24) { m.visible = false; pool.push(m); }
          else disposeObj(m);
        } else disposeObj(m);
      }
    });

    /* ---- 장판(텔레그래프) — 공유 지오메트리 + 3D 입체 경고 ---- */
    const seenA = S._seenA; seenA.clear();
    for (let i = 0; i < B.areas.length; i++) {
      const a = B.areas[i]; seenA.add(a.id);
      let o = S.areaMeshes.get(a.id);
      if (!o) {
        const col = a.owner === 'player' ? (a.color || '#5fe6ff') : (a.color || '#ff3b5c');
        let mesh, extra = null;
        if (a.shape === 'rect') {
          const mat = fxMat(col, 0.32, false); mat.__fx = true;
          mesh = new T.Mesh(fxGeo('plane'), mat);
          mesh.scale.set((a.w || 300) / UNIT, (a.hd || 0.3) * DEPTH_Z, 1);
          mesh.rotation.x = -Math.PI / 2; mesh.position.set(wx(a.x), 0.03, wz(a.depth));
        } else {
          mesh = flatDisc(col, 0.28, false); mesh.material.__fx = true;
          const rr = (a.r || 100) / UNIT; mesh.scale.set(rr * 2, rr * 2, 1); mesh.position.set(wx(a.x), 0.03, wz(a.depth));
          const ring = flatRing(col, 0.8, false); ring.material.__fx = true; ring.scale.set(rr, rr, rr); ring.position.set(wx(a.x), 0.045, wz(a.depth));
          const grp = new T.Group(); grp.add(mesh); grp.add(ring); mesh = grp; extra = ring;
        }
        o = { mesh: mesh, extra: extra, col: col, mats: [] };
        o.mesh.traverse(function (n) { if (n.material && n.geometry) o.mats.push({ m: n.material, t: n.geometry.type }); });
        S.areaMeshes.set(a.id, o); S.scene.add(mesh);
      }
      const prog = Math.min(1, (a.t || 0) / Math.max(0.05, a.delay || 1));
      const amats = o.mats || [];
      for (let mi = 0; mi < amats.length; mi++) {
        const mm = amats[mi];
        if (mm.t === 'CircleGeometry') mm.m.opacity = 0.12 + prog * 0.34 + (a.triggered ? -0.2 : 0);
        else if (mm.t === 'RingGeometry') mm.m.opacity = 0.55 + 0.35 * Math.abs(Math.sin(B.time * 8));
        else mm.m.opacity = 0.2 + prog * 0.32;
      }
    }
    S.areaMeshes.forEach(function (o, id) { if (!seenA.has(id)) { S.scene.remove(o.mesh); disposeObj(o.mesh); S.areaMeshes.delete(id); } });

    /* ---- v4.0 일반 적 공격 방향/범위 텔레그래프 + 협동 공격 경고 ---- */
    updateEnemyTelegraphs(B);

    /* ---- 이펙트 ---- */
    const seenF = S._seenF; seenF.clear();
    for (let i = 0; i < B.effects.length; i++) {
      const fx = B.effects[i]; seenF.add(fx);
      if (fx._b3dDead) continue;
      let f = S.fxObjs.get(fx);
      if (!f) {
        const built = makeFx(fx, B);
        if (!built) { fx._b3dSkip = true; continue; }
        f = built; f.fx = fx; S.fxObjs.set(fx, f);
        if (!f.preAdded) S.scene.add(f.obj);
      }
      if (f.follow) {
        const tgt = f.follow;
        f.obj.position.set(wx(tgt.x), 0, wz(tgt.depth));
      }
      const p = 1 - Math.max(0, fx.life) / Math.max(0.01, fx.maxLife || fx.life || 0.4);
      try { f.update(clamp(p, 0, 1), dt, fx); } catch (e) {}
    }
    S.fxObjs.forEach(function (f, fx) {
      if (!seenF.has(fx)) { S.scene.remove(f.obj); disposeObj(f.obj); S.fxObjs.delete(fx); }
    });
    if (S.fxObjs.size > S.stats.fxPeak) S.stats.fxPeak = S.fxObjs.size;

    // 영웅 필살기 충전 글로우 (ultAnim 진행 중 && 아직 발사 전)
    if (isUlt) {
      const bt = B.ultAnim.t;
      if (!S.ultChargeFx) {
        const col = (h.cfg && h.cfg.glow) || '#7fe3ff';
        const grp = new T.Group();
        const sp = glowSphere(col, 0.55); sp.material.__fx = true; grp.add(sp);
        const r1 = flatRing(col, 0.95, true); r1.material.__fx = true; r1.position.y = 0.05; grp.add(r1);
        S.scene.add(grp); S.ultChargeFx = { obj: grp, sp: sp, r1: r1 };
      }
      const p = clamp(bt / 0.34, 0, 1);
      S.ultChargeFx.obj.position.set(wx(h.x), 1.1 + hY, wz(h.depth));
      // [v6.0] 충전 글로우가 화면을 하얗게 덮지 않도록 크기·불투명도 완화 (3D 이펙트가 또렷이 보이게)
      S.ultChargeFx.sp.scale.setScalar(0.42 + p * 1.05);
      S.ultChargeFx.sp.material.opacity = 0.14 + p * 0.24 + Math.sin(B.time * 30) * 0.04;
      S.ultChargeFx.r1.scale.setScalar(2.7 - p * 1.25); S.ultChargeFx.r1.material.opacity = 0.5 + p * 0.3;
      // [v7.13] 스카이빔 계열은 첫 발사(0.34s) 직후 충전 글로우를 끈다 — 연사 중 공중의 영웅 주변에 흰 구가 겹쳐 빔이 뮹게 됨
      S.ultChargeFx.obj.visible = bt >= 0 && bt < (isSkyUltVariant(B.ultAnim.v || 'classic') ? 0.36 : 0.62);
    } else if (S.ultChargeFx) { S.scene.remove(S.ultChargeFx.obj); S.ultChargeFx = null; }

    /* ---- 파티클 ---- */
    const parts = B.particles || [];
    let pc = 0;
    for (let i = 0; i < parts.length && pc < S.pMax; i++) {
      const p = parts[i];
      S.pPos[pc * 3] = wx(p.x); S.pPos[pc * 3 + 1] = wy(p.z || 0) + 0.05; S.pPos[pc * 3 + 2] = wz(p.depth);
      const c = _col(p.color || '#ffd166');
      S.pCol[pc * 3] = c.r; S.pCol[pc * 3 + 1] = c.g; S.pCol[pc * 3 + 2] = c.b;
      pc++;
    }
    for (let i = 0; i < S.hulkDust.length && pc < S.pMax; i++) {
      const d = S.hulkDust[i];
      S.pPos[pc * 3] = d.x; S.pPos[pc * 3 + 1] = d.y; S.pPos[pc * 3 + 2] = d.z;
      const k = 1 - d.t / d.life; S.pCol[pc * 3] = 0.45 * k; S.pCol[pc * 3 + 1] = 0.42 * k; S.pCol[pc * 3 + 2] = 0.38 * k;
      pc++;
    }
    S.pGeo.setDrawRange(0, pc);
    S.pGeo.attributes.position.needsUpdate = true;
    S.pGeo.attributes.color.needsUpdate = true;

    /* ---- 카메라 ---- */
    updateCamera(B, h, rig, dt, isUlt, ultT, facing);

    /* ---- [v4.1] 충격파·히트 파편·동적 라이트·시네마틱 파티클 ---- */
    updateStageFx(B, dt);
    /* [2027-01-01] 검기 아크 트레일 · 화염 버스트 · 대기 먼지 업데이트 */
    updateSlashFx(B, dt);

    /* ---- 렌더 ---- */
    if (S.shadowsOn) {
      S._shadowTick = (S._shadowTick || 0) + 1;
      if (S._shadowTick <= 2 || (S._shadowTick & 1) === 0) { try { S.renderer.shadowMap.needsUpdate = true; } catch (e) {} }
    }
    try { S.renderer.render(S.scene, S.camera); } catch (e) { S.contextLost = true; S.supported = false; return false; }

    /* ---- 데미지 숫자 DOM 프로젝션 ---- */
    updateDmgTexts(B, dt);
    S.active = true;
    return true;
  }

  /* ---- v4.0 적 공격 예고(방향 사각/원형 범위) 3D 표시 ---- */
  function updateEnemyTelegraphs(B) {
    const seenT = S._seenT; seenT.clear();
    function acquire(key) {
      let g = S.teleMeshes.get(key);
      if (g) return g;
      const pool = S.telePool || (S.telePool = []);
      if (pool.length) { g = pool.pop(); g.obj.visible = true; }
      else {
        const grp = new T.Group();
        const mr = fxMat('#ff5c5c', 0.3, true); const mc = fxMat('#ff5c5c', 0.22, true); const mg = fxMat('#ffb347', 0.8, true); const mt = fxMat('#ffd166', 0.85, true);
        const rect = new T.Mesh(fxGeo('plane'), mr); rect.rotation.x = -Math.PI / 2; rect.position.y = 0.04; grp.add(rect);
        const circle = new T.Mesh(fxGeo('disc'), mc); circle.rotation.x = -Math.PI / 2; circle.position.y = 0.038; grp.add(circle);
        const ring = new T.Mesh(fxGeo('ring'), mg); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.046; grp.add(ring);
        const tip = new T.Mesh(fxGeo('box'), mt); tip.position.y = 0.05; tip.scale.set(0.12, 0.012, 0.18); grp.add(tip);
        S.scene.add(grp);
        g = { obj: grp, rect: rect, circle: circle, ring: ring, tip: tip, mats: { rect: mr, circle: mc, ring: mg, tip: mt } };
      }
      S.teleMeshes.set(key, g); return g;
    }
    // 개별 적 예고
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.isBoss || e.dead || !e.telegraph) continue;
      const tg = e.telegraph;
      if (!tg || !(tg.t > 0)) continue;
      const key = 'e' + e.id; seenT.add(key);
      const g = acquire(key);
      const col = tg.kind === 'coop' ? '#ff8a3d' : (e.strongElite ? '#ffd166' : (e.elite ? '#ffb347' : '#ff5c5c'));
      const prog = clamp(1 - tg.t / Math.max(0.05, tg.dur || 0.5), 0, 1);
      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(B.time * 14));
      g.mats.rect.color.set(col); g.mats.circle.color.set(col); g.mats.ring.color.set(col); g.mats.tip.color.set(tg.kind === 'coop' ? '#ffd166' : '#ffffff');
      g.rect.visible = tg.shape === 'rect'; g.circle.visible = tg.shape === 'circle'; g.ring.visible = tg.shape === 'circle'; g.tip.visible = tg.shape === 'rect';
      const gx = wx(tg.x), gz = wz(tg.depth);
      if (tg.shape === 'rect') {
        const ww = (tg.w || 120) / UNIT, hh = (tg.hd || 0.25) * DEPTH_Z;
        g.rect.position.set(gx, 0.04, gz); g.rect.scale.set(ww, hh, 1);
        g.mats.rect.opacity = 0.14 + prog * 0.30 + 0.08 * pulse;
        const dir = tg.dir || eFacingSign(e);
        g.tip.position.set(gx + dir * ww / 2, 0.055, gz); g.tip.scale.set(0.12, 0.012, hh * 1.08);
        g.mats.tip.opacity = 0.45 + 0.5 * pulse;
      } else {
        const rr = (tg.r || 90) / UNIT;
        g.circle.position.set(gx, 0.038, gz); g.circle.scale.set(rr * 2, rr * 2, 1);
        g.ring.position.set(gx, 0.046, gz); g.ring.scale.set(rr, rr, rr);
        g.mats.circle.opacity = 0.10 + prog * 0.26; g.mats.ring.opacity = 0.45 + 0.45 * pulse;
      }
    }
    // 협동 공격 경고 링
    if (B.coop && B.coop.t > 0) {
      const c = B.coop; const key = 'coop'; seenT.add(key);
      const g = acquire(key);
      const col = '#ff8a3d'; const prog = clamp(1 - c.t / Math.max(0.1, c.dur || 1.2), 0, 1);
      const pulse = 0.5 + 0.5 * Math.abs(Math.sin(B.time * 15));
      g.mats.rect.color.set(col); g.mats.circle.color.set(col); g.mats.ring.color.set(col); g.mats.tip.color.set('#ffe066');
      g.rect.visible = false; g.tip.visible = false; g.circle.visible = true; g.ring.visible = true;
      const gx = wx(c.x), gz = wz(c.depth); const rr = 1.55 + 0.95 * prog;
      g.circle.position.set(gx, 0.038, gz); g.circle.scale.set(rr * 2, rr * 2, 1);
      g.ring.position.set(gx, 0.047, gz); g.ring.scale.set(rr, rr, rr); g.ring.rotation.z = B.time * 1.4;
      g.mats.circle.opacity = 0.12 + prog * 0.26; g.mats.ring.opacity = 0.5 + 0.45 * pulse;
    }
    S.teleMeshes.forEach(function (g, key) {
      if (!seenT.has(key)) {
        g.obj.visible = false; S.teleMeshes.delete(key);
        const pool = S.telePool || (S.telePool = []);
        if (pool.length < 16) pool.push(g);
      }
    });
  }
  function eFacingSign(e) { return (e.facing || -1) >= 0 ? 1 : -1; }

  const _colCache = {};
  function _col(hex) {
    if (_colCache[hex]) return _colCache[hex];
    let c = String(hex || '#ffffff').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const r = parseInt(c.substring(0, 2), 16) / 255, g = parseInt(c.substring(2, 4), 16) / 255, b = parseInt(c.substring(4, 6), 16) / 255;
    const o = { r: isFinite(r) ? r : 1, g: isFinite(g) ? g : 1, b: isFinite(b) ? b : 1 };
    _colCache[hex] = o; return o;
  }

  /* ---------------- 카메라 연출 ---------------- */
  function camViewSetting() {
    try {
      const sv = global.GameSave || global.Save || (global.__HEROES__ && global.__HEROES__.save);
      const st = sv && sv.state && sv.state.settings;
      if (st && st.battleCam === 'normal') return 'normal';
    } catch (e) {}
    return 'wide';
  }

  // 화면 비율별 카메라 프로파일: 가로(≥1:1) 기준 → 세로 모바일(≈0.46)일수록 뒤로·위로·넓게
  // - 와이드(기본 시야): 초와이드 — 가로 z 12.5 / 세로 모바일(≈0.46) z 22.0 (좌우 전장 약 1,400~1,700 논리px)
  // - 기본(battleCam='normal'): 직전 와이드 수준 — 가로 z 8.6 / 세로 z 14.0
  function camProfile(aspect, basic) {
    const port = clamp((1.0 - aspect) / 0.54, 0, 1);
    // [v7.5] 프레임마다 새 객체를 만들지 않고 캐시 재사용 (aspect 0.01 단위)
    const cache = S._scratch.profCache, ck = (basic ? 'n' : 'w') + Math.round(aspect * 100);
    if (cache[ck]) return cache[ck];
    const o = { port: port };
    if (basic) {
      o.z = 8.6 + port * 5.4;        // 가로 8.6 → 세로 14.0 (약 1.63배)
      o.y = 4.5 + port * 2.1;        // 가로 4.5 → 세로 6.6
      o.fov = 49 + port * 13;        // 49° → 62°
      o.ahead = 2.5 - port * 0.5;    // 진행 방향(적 방향) 선행 2.5 → 2.0 (주인공을 조금 왼쪽으로)
      o.lookY = 1.25 - port * 0.15;
      o.side = 1.25 + port * 0.55;   // 3/4 대각 측면 오프셋
    } else {
      o.z = 12.5 + port * 9.5;       // 가로 12.5 → 세로 22.0 (약 1.76배)
      o.y = 6.2 + port * 3.8;        // 가로 6.2 → 세로 10.0
      o.fov = 54 + port * 14;        // 54° → 68°
      o.ahead = 3.95 - port * 0.85;  // 진행 방향(적 방향) 선행 3.95 → 3.1 (주인공을 조금 왼쪽으로, 전방 시야 확장)
      o.lookY = 1.25 - port * 0.15;
      o.side = 1.3 + port * 0.6;     // 3/4 대각 측면 오프셋
    }
    cache[ck] = o;
    return o;
  }

  // 전장 혼잡도(0..1)와 적 무리 방향 리드: 다수 적·돌진·공격 예고·적 투사체·콤보·보스 돌진
  function battleHeat(B, h) {
    let ahead = 0, runners = 0, windups = 0, ex = 0, en = 0;
    const list = B.enemies || [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead || e.spawnT > 0) continue;
      const dx = e.x - h.x;
      if (dx < -760 || dx > 1400) continue;   // 초와이드 시야 기준으로 혼잡도 감지 범위 확장
      if (dx > -80) { ahead++; ex += e.x; en++; }
      if (e.anim === 'RUN' && dx > -300 && dx < 1100) runners++;
      if (e.windup > 0 && dx > -180 && dx < 1100) windups++;
    }
    let eproj = 0;
    const pl = B.projectiles || [];
    for (let i = 0; i < pl.length; i++) {
      const p = pl[i];
      if (p.owner === 'enemy' && Math.abs(p.x - h.x) < 1300) eproj++;
    }
    const bossCharge = (B.boss && !B.boss.dead && B.boss.charge) ? 1 : 0;
    const combo = clamp((B.combo || 0) / 40, 0, 1);
    const heat = clamp((ahead - 2) * 0.16 + runners * 0.09 + windups * 0.10 + eproj * 0.05 + combo * 0.08 + bossCharge * 0.45, 0, 1);
    const lead = en ? clamp((ex / en - h.x) / 100 * 0.26, 0, 1.6) : 0;
    const out = S._scratch.heat; out.heat = heat; out.lead = lead;   // [v7.5] 재사용 객체 반환 (프레임 할당 0)
    return out;
  }

  function updateCamera(B, h, rig, dt, isUlt, ultT, facing) {
    const cam = S.cam;
    const hx = wx(h.x), hz = wz(h.depth);
    let tx, ty, tz, lx, ly, lz, fov = 48, mode = 'normal', speed = 7;
    const boss = B.boss;
    const aspect = S.W / Math.max(1, S.H);
    const view = camViewSetting();
    cam.view = view;
    const tight = view === 'normal';
    const base = camProfile(aspect, tight);
    const port = base.port;
    const portrait = aspect < 1.0;
    const bz = base.z, by = base.y, bfov = base.fov, bahead = base.ahead;
    // 원거리 카메라에 맞춰 안개 시작·끝 거리도 함께 밀어냄(스카이라인·바닥 원근감 유지)
    if (S.scene && S.scene.fog) {
      const td = S.theme && S.theme.d3;
      const fn = (td && td.near != null) ? td.near : 30, ff = (td && td.far != null) ? td.far : 80;
      const shift = Math.max(0, bz - (tight ? 14.0 : 12.5)) * 0.95;
      S.scene.fog.near = fn + shift; S.scene.fog.far = ff + shift;
    }

    // 전장 혼잡도 스무딩: 넓어질 때는 빠르게, 복귀는 천천히
    const hinfo = battleHeat(B, h);
    cam.dyn += (hinfo.heat - cam.dyn) * Math.min(1, dt * (hinfo.heat > cam.dyn ? 2.4 : 1.0));
    if (cam.dyn < 0.001) cam.dyn = 0;
    const dyn = cam.dyn;
    const t = B.time;
    // [v7.13] 필살기 도약(스카이빔 등) 중에는 카메라도 영웅 높이를 따라간다 — 도약한 영웅이 화면 위로 잘리지 않게
    const ultLift = (isUlt && ultT >= 0) ? ultHeroLift(h.id, B.ultAnim.v || 'classic', ultT) : 0;

    if (B.phase === 'intro' && B.isBossIntro && boss && (B.introT || 0) > 1.35) {
      mode = 'bossIntro';
      const bx = wx(boss.x), bdz = wz(boss.depth);
      const introDur = (boss.cfg && boss.cfg.iw) ? 3.0 : ((boss.profile && (boss.profile.tier === 'final' || boss.profile.tier === 'late')) ? 3.0 : 2.7);
      const k = clamp(1 - (B.introT || 0) / introDur, 0, 1);
      // 초와이드 프로파일에 비례 + 보스 등장 컷인 푸시(PHASE 등급별 웅장한 하이앵글)
      const push = (boss.profile && boss.profile.tier === 'final') ? 1.25 : 1;
      tx = bx - (portrait ? 2.4 : 3.8) - k * 1.2 * push; ty = 1.9 + k * 0.4; tz = bdz + bz * (portrait ? 0.62 : 0.80) - k * 1.05 * push;
      lx = bx; ly = 2.8 + port * 0.3; lz = bdz; fov = bfov - (portrait ? 11 : 6) - k * 2.5; speed = 4;
    } else if (isUlt && ultT >= 0 && ultT < ULT_CAM_END) {
      // [v7.5] 컷인 영상 구간(ultT<0)에는 전투 카메라를 그대로 유지 → 컷인 종료 후 GSAP 시네마틱이 현재 시점에서 슬로우 줌인으로 출발
      // (예전에는 컷인 중에 확대 목표로 speed 14로 뛸어와 모바일에서 첫 프레임 10유닛 점프가 있었다)
      mode = 'ult';
      const dir = B.ultAnim.dir || facing;
      const ut = B.ultAnim.t;
      const k = clamp(ut / Math.max(0.4, B.ultAnim.dur), 0, 1);
      // [v7.5] 컷인 영상 구간(ut<0)에도 close를 0~1로 고정 — 음수 close가 카메라를 땅 밑·줌아웃으로 끌고 가던 튐 제거
      const close = clamp(ut / 0.34, 0, 1);
      // 3D 클로즈업: 와이드 시야에서 영웅 쪽으로 확 당겨진 뒤 빔 방향으로 이동, 종료 후 와이드로 복귀
      tx = hx + dir * (0.2 + close * (portrait ? 0.3 : 0.9)) - dir * k * 0.4;
      ty = (portrait ? 2.8 : 2.0) + close * 0.8 + ultLift * 0.55 - (h.id === 'hulkman' ? Math.min(1, Math.max(0, (ut - 0.34) / 0.6)) * 0.5 : 0);
      // 궁극기 클로즈업 거리도 와이드 프로파일에 비례(와이드 z의 0.60배 세로 / 0.72배 가로) → 종료 후 새 와이드로 복귀
      tz = hz + bz * (portrait ? 0.60 : 0.72) - close * 1.5 + Math.sin(ut * 2.2) * 0.3 + ultLift * 0.25;
      lx = hx + dir * (0.3 + close * (portrait ? 0.25 : 0.8));
      ly = (portrait ? 1.8 : 1.35) + (h.id === 'hulkman' && ut > 0.34 && ut < 1.2 ? 0.5 : 0.1) + ultLift * 0.85;
      lz = hz;
      fov = bfov - close * Math.max(0, bfov - (portrait ? 46 : 44)); speed = 14;
    } else if (B.phase === 'bossDeath' || B.phase === 'victory') {
      mode = 'finish';
      // 승리 연출: 천천히 회전하는 와이드 대각 앵글
      const bx = boss ? wx(boss.x) : hx;
      const bdz = boss ? wz(boss.depth) : hz;
      tx = bx - (2.6 + port * 1.0) + Math.sin(t * 0.45) * 1.2; ty = by * 0.95; tz = bdz + bz * 0.95 + Math.cos(t * 0.4) * 0.8;
      lx = bx; ly = 2.0; lz = bdz; fov = bfov; speed = 3;
    } else if (B.phase === 'defeat') {
      mode = 'defeat';
      tx = hx + 2.4; ty = by * 1.05; tz = hz + bz * 1.0; lx = hx; ly = 0.8; lz = hz; fov = bfov; speed = 3;
    } else if (boss && !boss.dead) {
      // 보스전: 웅장한 대각 앵글 + 느린 궤도 유영 + 돌진 시 다이내믹 줌아웃
      mode = 'boss';
      const bx = wx(boss.x), bdz = wz(boss.depth);
      const mid = (hx + bx) / 2;
      const orbit = Math.sin(t * 0.33);
      // [v4.0] 보스 공격 예고/돌진 시 줌아웃, 강타 순간 줌인 펄스로 타격감 강화
      const atkKick = (boss.anim === 'ATTACK' ? 0.055 : 0) + (boss.charge ? 0.12 : 0);
      const zoomOut = 1 + 0.09 * dyn + atkKick;
      const hitZoom = cam.pulse * 0.9;
      tx = mid + 0.4 - (2.4 + port * 1.4) * (1 - dyn * 0.35) + orbit * (0.9 + port * 0.45) - hitZoom * 0.35;
      tz = (hz + bdz) / 2 + bz * (1.14 + port * 0.06) * zoomOut + Math.cos(t * 0.27) * 0.7 - hitZoom * 0.75;
      ty = by * 1.16 * (1 + 0.10 * dyn) + 0.3 + port * 0.3 + ultLift * 0.3;
      lx = mid + 0.5; ly = 1.65 + port * 0.85 + wy(h.z || 0) * 0.4 + ultLift * 0.62; lz = (hz + bdz) / 2;
      fov = bfov + 2 + dyn * 3 - cam.pulse * 4.5; speed = 4.2;
    } else {
      // 일반 추격: 3/4 대각 와이드 + 느린 유영 + 적 다수·돌진 시 다이내믹 줌아웃
      mode = 'normal';
      const osc = Math.sin(t * 0.21);
      const crane = Math.sin(t * 0.16 + 0.7);
      const zoomOut = 1 + 0.11 * dyn;   // 초와이드 기본 거리 기준 비례 줌아웃
      const lookAhead = bahead + (h.anim === 'RUN' ? facing * (0.35 + port * 0.1) : 0) + hinfo.lead * (0.35 + 0.65 * dyn);
      lx = hx + lookAhead; lz = hz;
      ly = base.lookY + hz * 0.02;
      // 카메라를 전장 왼쪽 위에 두고 오른쪽(적 방향)을 비스듬히 내려다보는 구도
      tx = lx - (base.side + port * 0.25) * (1 - dyn * 0.55) + osc * (0.55 + port * 0.2);
      tz = hz + bz * zoomOut + crane * 0.35 - cam.pulse * 0.55;
      ty = by * (1 + 0.13 * dyn) + crane * 0.25 + hz * -0.05 - cam.pulse * 0.12;
      fov = bfov + 4 * dyn - cam.pulse * 3.5; speed = 6;
      // [REBORN MAX] 점프 공격·공중 콤보 시 카메라가 영웅 높이를 따라 상승, 강타 피니셔 순간 줌 펄스
      const airH = wy(h.z || 0);
      if (airH > 0.01) { ly += airH * 0.5; ty += airH * 0.22; tz += airH * 0.35; }
      // [v7.13] 필살기 스카이 도약 중(공중 유니빔 3~4연사) — 전투 카메라도 도약한 영웅을 프레임 안에 유지
      if (ultLift > 0.01) { ly += ultLift * 0.62; ty += ultLift * 0.35; tz += ultLift * 0.3; }
      const heavyK = (h.anim === 'ATTACK' && h.strikeKind === 'heavy') ? 0.55 : 0;
      if (heavyK > 0) { tz -= heavyK * 0.7; fov -= heavyK * 2.5; ly += heavyK * 0.12; }
      if (rig.isHulk) { ly += 0.55; ty += 0.45; tz += 0.9 + port * 0.9; }
    }

    // [v4.1] GSAP 시네마틱 샷 블렌딩 (필살기·보스 등장·페이즈—·최종 이벤트)
    let cineRoll = 0;
    if (S.cine && S.cine.v.amt > 0.001) {
      const cv = S.cine.v; const a = clamp(cv.amt, 0, 1);
      tx = tx * (1 - a) + cv.x * a; ty = ty * (1 - a) + cv.y * a; tz = tz * (1 - a) + cv.z * a;
      lx = lx * (1 - a) + cv.lx * a; ly = ly * (1 - a) + cv.ly * a; lz = lz * (1 - a) + cv.lz * a;
      fov = fov * (1 - a) + cv.fov * a;
      cineRoll = (cv.roll || 0) * a;
      speed = Math.max(speed, 9 * a + speed * (1 - a));
    }
    if (!cam.init) { cam.x = tx; cam.y = ty; cam.z = tz; cam.lx = lx; cam.ly = ly; cam.lz = lz; cam.fov = fov; cam.init = true; }
    const a = Math.min(1, dt * speed);
    cam.x += (tx - cam.x) * a; cam.y += (ty - cam.y) * a; cam.z += (tz - cam.z) * a;
    cam.lx += (lx - cam.lx) * Math.min(1, dt * speed * 1.2); cam.ly += (ly - cam.ly) * Math.min(1, dt * speed * 1.2); cam.lz += (lz - cam.lz) * Math.min(1, dt * speed * 1.2);
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 6);
    cam.mode = mode;

    // 흔들림 (B.cam.shake + 헐크 스텝 + 이벤트) — v4.0에서 강도·회전 흔들림 강화
    let sh = (B.cam.shake || 0) + S.extraShake;
    /* [Phase 2] 설정 → 카메라 흔들림 OFF (타격·궁극기 연출은 유지, 흔들림만 0) */
    try { const stShk = global.GameSave && GameSave.state && GameSave.state.settings; if (stShk && stShk.shake === false) sh = 0; } catch (eShk) { }
    S.extraShake = Math.max(0, S.extraShake - dt * 30);
    const hitK = clamp(sh / 34, 0, 1.2);
    cam.pulse += (Math.min(1, hitK) - cam.pulse) * Math.min(1, dt * 14);
    if (cam.pulse < 0.001) cam.pulse = 0;
    const sx = sh > 0 ? rand(-1, 1) * sh * 0.014 : 0;
    const sy = sh > 0 ? rand(-1, 1) * sh * 0.012 : 0;
    const sz = sh > 0 ? rand(-1, 1) * sh * 0.008 : 0;
    // 피치/롤 각도 흔들림
    const roll = sh > 0 ? rand(-1, 1) * sh * 0.0032 : 0;

    S.camera.position.set(cam.x + sx, cam.y + sy, cam.z + sz);
    // [v7.1] Impact Engine 2.0 — 타격 반동 카메라 킥(타격 방향 반대로 순간 밀렸다 복귀)
    let kickK = 0;
    if (S.kick > 0.02) {
      kickK = S.kick / 22;
      const sgn = (facing || 1) >= 0 ? 1 : -1;
      S.camera.position.z += kickK * 0.55;
      S.camera.position.x -= sgn * kickK * 0.42;
      S.camera.position.y += kickK * 0.20;
      S.kick = Math.max(0, S.kick - dt * 150);
    }
    S.camera.fov = cam.fov - kickK * 1.8; S.camera.updateProjectionMatrix();
    S.camera.lookAt(cam.lx + sx * 0.5, cam.ly + sy * 0.5, cam.lz);
    S.camera.rotation.z += roll + cineRoll;
  }

  /* ---------------- 데미지 숫자 ---------------- */
  const _v = { x: 0, y: 0, z: 0 };
  function updateDmgTexts(B, dt) {
    if (!S.dmgLayer) return;
    const list = B.dmgTexts || [];
    const W = S.W, H = S.H;
    for (let i = 0; i < S.dmgPool.length; i++) {
      const el = S.dmgPool[i];
      const d = list[i];
      if (!d || i >= 48) { if (el.style.display !== 'none') el.style.display = 'none'; continue; }
      const vec = S._scratch.dmgVec;
      vec.set(wx(d.x), wy(d.z || 60) + 0.55, wz(d.depth));
      vec.project(S.camera);
      if (vec.z > 1 || vec.z < -1) { el.style.display = 'none'; continue; }
      const px = (vec.x * 0.5 + 0.5) * W, py = (-vec.y * 0.5 + 0.5) * H;
      const life = Math.max(0, d.life), maxL = d.maxLife || 0.72;
      const k = life / maxL;
      const scale = (d.crit ? 1.12 : (d.size && d.size >= 16 ? 1.08 : 1)) * (0.74 + 0.26 * Math.min(1, (1 - k) * 5));
      el.style.display = 'block';
      el.textContent = d.text;
      el.style.color = d.color || '#ffffff';
      el.style.opacity = String(Math.min(1, life * 3));
      el.style.transform = 'translate(-50%, -50%) translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) scale(' + scale.toFixed(2) + ')';
      el.className = 'dmg-num' + (d.crit ? ' crit' : '') + (d.size >= 20 ? ' big' : '');
    }
  }

  /* [v7.13] 현재 3D 영웅의 아크 리액터(가슴) 월드 높이(유닛) — battle.js가 유니빔 높이를 맞추는 데 쓴다.
   *  도약 중이면 루트 높이(root.y)가 함께 올라간 값이 나온다. */
  function heroChestWorldY() {
    const r = S.heroRig;
    if (!r || !r.root) return 1.25;
    const sc = r.root.scale ? (Math.abs(r.root.scale.y) || 1) : 1;
    return r.root.position.y + 1.2 * sc;
  }

  function getInfo() {
    let pools = { enemy: 0, proj: 0, tele: 0 };
    try { Object.keys(S.enemyRigPool).forEach(function (k) { pools.enemy += S.enemyRigPool[k].length; }); Object.keys(S.projPool).forEach(function (k) { pools.proj += S.projPool[k].length; }); pools.tele = (S.telePool || []).length; } catch (e) {}
    return {
      supported: S.supported, active: S.active, frames: S.stats.frames,
      heroId: S.heroId, heroMeshes: S.stats.heroMeshes, hulkRendered: S.stats.hulkRendered, hulkHeight: S.stats.hulkHeight || 0,
      enemyRigs: S.enemyRigs.size, fx: S.fxObjs.size, fxPeak: S.stats.fxPeak, camMode: S.cam.mode,
      canvas: { w: S.canvas ? S.canvas.width : 0, h: S.canvas ? S.canvas.height : 0 },
      renderer: S.renderer ? (S.renderer.info && S.renderer.info.render ? { calls: S.renderer.info.render.calls, triangles: S.renderer.info.render.triangles } : null) : null,
      cam: S.camera ? { x: S.camera.position.x, y: S.camera.position.y, z: S.camera.position.z, fov: S.camera.fov, lx: S.cam.lx, ly: S.cam.ly, lz: S.cam.lz, dyn: S.cam.dyn, view: S.cam.view, aspect: S.W / Math.max(1, S.H), pulse: S.cam.pulse || 0 } : null,
      quality: S.quality, userQuality: S.userQuality, qualityEff: S.qualityEff, lowEnd: !!S.lowEnd, autoAdjusted: !!S.autoAdjusted,
      autoReason: S.autoReason || '', autoLevel: S.autoLevel, autoDisabled: !!S.autoDisabled, gpu: S.gpu || '', fps: S.perf.fps || 0,
      mini3d: (global.Mini3D && global.Mini3D.getMetrics ? global.Mini3D.getMetrics() : null), miniQuality: S.miniQuality || S.quality,
      shakeOff: !!(global.GameSave && GameSave.state && GameSave.state.settings && GameSave.state.settings.shake === false),
      shadowMap: !!S.shadowsOn, envMap: !!S.envMap, pMax: S.pMax, dpr: S.dpr, pixelRatio: S.renderer ? S.renderer.getPixelRatio() : 1,
      lights: { key: !!S.keyLight, rim: !!S.rimLight, fill: !!S.fillLight, hero: !!S.heroLight, heroRim: !!S.heroRimLight, bounce: !!S.groundBounce },
      motions: S.stats.motions, pools: S.stats.pools, poolSizes: pools, bossMeshes: S.stats.bossMeshes, bossFeatures: S.stats.bossFeatures, bossIntro: !!S.stats.bossIntro,
      telegraphs: S.teleMeshes.size, memory: S.renderer && S.renderer.info && S.renderer.info.memory ? { geometries: S.renderer.info.memory.geometries, textures: S.renderer.info.memory.textures } : null,
      // [v4.1] GSAP · GLB · 3D 그래픽스 업그레이드 지표
      gsap: { loaded: !!global.gsap, version: (global.gsap && global.gsap.version) || '', tweens: S.stats.gsapTweens || 0, cineMode: S.cine ? S.cine.mode : '', cineAmt: S.cine ? Math.round((S.cine.v.amt || 0) * 100) / 100 : 0, shot: S.cine ? { x: Math.round(S.cine.v.x * 100) / 100, y: Math.round(S.cine.v.y * 100) / 100, z: Math.round(S.cine.v.z * 100) / 100, fov: Math.round(S.cine.v.fov * 10) / 10, roll: Math.round(S.cine.v.roll * 1000) / 1000 } : null },
      glb: global.GLBModels ? global.GLBModels.info() : null,
      hero3d: H3 && H3.info ? H3.info() : null,
      ultCine: { dur: ULT_CINE_DUR, camEnd: ULT_CAM_END, bossIntroDur: BOSS_CINE_INTRO_DUR, bossPhaseDur: BOSS_CINE_PHASE_DUR, lastUltDur: S.stats.lastUltCineDur || 0, active: !!(S.cine && S.cine.v.amt > 0.001) },
      cinematics: S.stats.cinematics || 0, bossCinematicIntro: S.stats.bossCinematicIntro || 0, phaseCinematic: S.stats.phaseCinematic || 0,
      cineReleases: S.stats.cineReleases || 0,
      finalEvents: S.stats.finalEvents || 0, lastFinalEvent: S.stats.lastFinalEvent || '',
      shockwaves: { active: S.shockwaves.length, total: S.stats.shockwaves || 0 },
      hitDebris: { active: S.debrisPool.filter(function (d) { return d.active; }).length, total: S.stats.hitDebris || 0 },
      hitLights: { on: S.hitLights.filter(function (h) { return h.light.visible; }).length, total: S.stats.hitLights || 0 },
      cineParticles: S.p2 && S.p2.list ? S.p2.list.length : 0,
      glbRigs: S.stats.glbRigs || 0, heroAnims: S.stats.heroAnims || {}, lastHeroAnim: S.stats.lastHeroAnim || '', lastHeroModel: S.stats.lastHeroModel || '', bossModel: S.stats.bossModel || '',
      // [REBORN MAX] 3D 고도화 지표
      reborn: {
        version: 'REBORN_MAX', ultProfile: S.stats.lastUltProfile || '', ultHero: S.stats.lastUltHero || '', ultProfiles: S.stats.ultProfiles || {},
        afterimages: S.stats.afterimages || 0, smoke: S.stats.smoke || 0,
        lastUltVariant: S.stats.lastUltVariant || '', ultVariants: S.stats.ultVariants || {},
        themeProps: S.stats.themeProps || 0, themeBatches: S.stats.themeBatches || 0, themeKey: S.themePropKey, skyInstanced: S.stats.skyInstanced || 0
      },
      context: { lost: !!S.contextLost, restored: S.contextRestored || 0, lostCount: S.stats.contextLostCount || 0, restoredCount: S.stats.contextRestoredCount || 0 },
      // [v7.4] 3D 안정성 · 도시 빌딩 지표
      stability: { disposed: S.stats.disposed || 0, coopRigs: S.stats.coopRigs || 0, coopRigActive: !!(S.coopRig && S.coopRig.root && S.coopRig.root.visible), coopRigFrames: S.stats.coopRigFrames || 0, coopCinematics: S.stats.coopCinematics || 0, city: S.stats.city || null, cityVersion: S.stats.cityVersion || '', cityError: S.stats.cityError || '' },
      // [v7.1] IMPACT & CINEMATIC 2.0 지표
      impact: { kick: Math.round((S.kick || 0) * 100) / 100, kicks: S.stats.impactKicks || 0, ultBeats: S.stats.ultBeats || 0, contactShadows: S.stats.contactShadows || 0, mists: S.mists ? S.mists.length : 0 },
      /* [2027-01-02 FX] PC High 전용 바닥 반사 광택·대기 스파크 지표 */
      fxHigh: { sheen: !!(S.floorSheen && S.floorSheen.visible), sparks: !!(S.sparks && S.sparks.pts && S.sparks.pts.visible), dust: !!(S.motes && S.motes.pts && S.motes.pts.visible), sparkCount: S.sparks ? S.sparks.n : 0 }
    };
  }

  // [v3.2] 보스 페이즈 변화(외형/색) 시 3D 리그 재생성 요청
  function refreshEnemy(id) {
    try {
      const r = S.enemyRigs.get(id);
      if (r) { S.scene.remove(r.root); S.enemyRigs.delete(id); if (!r.isBoss && r.poolKey) { const p = S.enemyRigPool[r.poolKey] || (S.enemyRigPool[r.poolKey] = []); if (p.length < 8) p.push(r); } else disposeObj(r.root); }
    } catch (e) {}
  }
  global.Battle3D = {
    init: init, resize: resize, reset: reset, render: render, getInfo: getInfo, refreshEnemy: refreshEnemy,
    setUserQuality: setUserQuality, autoDisable: autoDisable, forceQuality: forceQuality, applyQuality: applyQuality,
    available: function () { return init(); },
    isActive: function () { return S.supported && S.active; },
    // [v4.1] 3D 그래픽스 업그레이드 공개 API (battle.js 연동)
    hitImpact: hitImpact, playUltCinematic: playUltCinematic, playCoopCinematic: playCoopCinematic, clearCoopPartner: clearCoopPartner, releaseCinematic: releaseCinematic, playBossCinematic: playBossCinematic, playFinalEvent: playFinalEvent,
    spawnShockwave: spawnShockwave, spawnShockwave3d: spawnShockwave3d, spawnPillar3d: spawnPillar3d, spawnBurst3d: spawnBurst3d,
    lightShift: lightShift, forceContextLoss: function () { try { const gl = S.renderer && S.renderer.getContext && S.renderer.getContext(); if (!gl) return false; if (!S._loseExt) S._loseExt = gl.getExtension('WEBGL_lose_context'); const ext = S._loseExt; if (ext) { ext.loseContext(); return true; } } catch (e) {} return false; },
    forceContextRestore: function () { try { const gl = S.renderer && S.renderer.getContext && S.renderer.getContext(); const ext = S._loseExt || (gl && gl.getExtension('WEBGL_lose_context')); if (!ext) return false; S._loseExt = ext; ext.restoreContext(); return true; } catch (e) {} return false; },
    _state: S,
    // [v7.13] 유니빔 높이 동기화 · 테스트용 노출
    getHeroChestY: heroChestWorldY,
    getHeroY: function () { return (S.heroRig && S.heroRig.root) ? S.heroRig.root.position.y : 0; },
    ultHeroLift: ultHeroLift
  };
})(window);
