/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — PHASE 4. 트랙 5종 (스플라인 + 시각 모델 + 분리된 충돌 데이터)
   ──────────────────────────────────────────────────────────────────────────
   · 트랙 5종: 도심 서킷 / 산악 와인딩 / 해안 고속도로 / 야간 네온 서킷 / 오프로드 랠리
   · 도로 충돌 판정 = samples[](중심선·접선·법선·반폭·숄더·마찰계수·구배) — 시각 메시와 무관
   · 시각: 도로 리본(캔버스 텍스처)·연석·가드레일·체커 시작선·지형(높이 보간)·
            하늘 돔·구름(InstancedMesh)·트리/건물/네온/바위/건초(InstancedMesh)
   · 2026-12-31: 도심·야간 트랙 근경 건물을 CC0 GLB(models/buildings/*.glb) 실제 입면 모델로 교체
     (원경 스카이라인은 기존 InstancedMesh 박스 유지), 도로·연석·하늘 텍스처 고해상도 보강
   · 레이싱 라인·코너 한계속도(레이싱 profile)를 샘플별로 미리 계산 → AI 가 소비
   ══════════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  var api = factory();
  root.JGRTracks = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var DEFS = [
    {
      id: 'city-circuit', name: '서울 도심 서킷', sub: 'City Circuit · 1.2km', env: 'city', laps: 3,
      desc: '빌딩 숲 사이 90° 코너와 시케인. 초보자에게 딱 맞는 마른 아스팔트 서킷.',
      waypoints: [[0, 0, 0], [240, 0, 0], [360, 40, 0], [420, 130, 0], [400, 230, 0], [300, 290, 0], [210, 270, 0], [170, 200, 0], [90, 210, 0], [20, 160, 0], [-20, 70, 0]],
      halfW: 7.5, shoulder: 1.2, mu: 1.0, muSh: 0.5, curb: true, wallH: 1.1, terrain: 'flat',
      /* 2027-01-01 골든아워: 낮은 태양의 따뜻한 역광 + 쿨 블루 하늘 반사 */
      sky: { top: '#1b3f7a', horizon: '#ffb066', bottom: '#ffd6a4', fog: '#e8b487', fogDensity: 0.00052, sun: '#ffc98c', sunI: 3.0, hemiSky: '#9ec4ff', hemiGround: '#7a6350', hemiI: 0.82, sunDir: [0.46, 0.30, 0.38], night: false, rimI: 0.62, rim: '#8fb6ff',
             cloud: { hi: '#ffe7cf', lo: '#ff8f5c', amt: 0.92 }, sunDisc: 1 },
      road: { base: '#3b3d42', line: '#ececec', center: '#f2c230', rough: 0.85 },
      ground: '#5d5b55', fogNear: 0
    },
    {
      id: 'mountain-winding', name: '산악 와인딩', sub: 'Mountain Winding · 1.5km', env: 'mountain', laps: 2,
      desc: '고저차 20m, 연속 S-커브와 급코너. 가드레일이 좁아 브레이크 포인트가 승부처.',
      waypoints: [[0, 0, 2], [120, -30, 6], [260, 10, 10], [360, -60, 14], [490, -30, 18], [560, 70, 20], [520, 170, 16], [390, 150, 12], [300, 230, 9], [170, 200, 7], [70, 270, 5], [-40, 210, 3], [-30, 90, 2], [50, 40, 2]],
      halfW: 6.5, shoulder: 1.4, mu: 0.96, muSh: 0.48, curb: false, wallH: 1.0, terrain: 'hills',
      sky: { top: '#27497f', horizon: '#ffbd7a', bottom: '#ffe2bd', fog: '#e6b98f', fogDensity: 0.00062, sun: '#ffd29a', sunI: 3.1, hemiSky: '#a6c8ff', hemiGround: '#5a4a36', hemiI: 0.78, sunDir: [0.34, 0.27, 0.5], night: false, rimI: 0.66, rim: '#8ab2ff',
             cloud: { hi: '#ffe9d2', lo: '#ff955f', amt: 0.95 }, sunDisc: 1 },
      road: { base: '#414348', line: '#e9e9e9', center: '#e8c02c', rough: 0.82 },
      ground: '#3f6b37'
    },
    {
      id: 'coast-highway', name: '해안 고속도로', sub: 'Coast Highway · 2.2km', env: 'coast', laps: 2,
      desc: '긴 직선과 고속 스위퍼, 바다 옆 해안 교량. 최고속과 다운포스를 시험한다.',
      waypoints: [[0, 0, 2], [220, 0, 4], [460, -30, 7], [660, -10, 8], [820, 70, 6], [850, 220, 5], [760, 330, 3], [560, 350, 2], [380, 300, 2], [200, 350, 3], [60, 300, 4], [-60, 190, 3], [-50, 70, 2]],
      halfW: 9.5, shoulder: 2.0, mu: 1.0, muSh: 0.55, curb: true, wallH: 1.1, terrain: 'coast',
      sky: { top: '#123a6e', horizon: '#ff9e57', bottom: '#ffca90', fog: '#ffbe8a', fogDensity: 0.00042, sun: '#ffcf96', sunI: 3.0, hemiSky: '#9cc4ff', hemiGround: '#8a6a48', hemiI: 0.85, sunDir: [0.72, 0.20, 0.38], night: false, rimI: 0.70, rim: '#86aeff',
             cloud: { hi: '#ffd9b8', lo: '#ff7b45', amt: 1.0 }, sunDisc: 1 },
      road: { base: '#3c3e44', line: '#f0f0f0', center: '#f5c633', rough: 0.76 },
      ground: '#7da868'
    },
    {
      id: 'neon-circuit', name: '야간 네온 서킷', sub: 'Neon Night Circuit · 1.5km', env: 'neon', laps: 3,
      desc: '젖은 노면 같은 야간 반사, 네온 조명과 헤어핀. 미끄러운 밤 코스.',
      waypoints: [[0, 0, 0], [170, -20, 0], [290, 30, 0], [300, 130, 0], [210, 170, 0], [225, 255, 0], [320, 320, 0], [250, 420, 0], [90, 400, 0], [10, 310, 0], [-60, 190, 0], [-40, 70, 0]],
      halfW: 7.0, shoulder: 1.2, mu: 0.86, muSh: 0.46, curb: true, wallH: 1.0, terrain: 'flat',
      sky: { top: '#05030f', horizon: '#22145a', bottom: '#0c0a24', fog: '#140c30', fogDensity: 0.0015, sun: '#a9b8ff', sunI: 2.2, hemiSky: '#7a6bff', hemiGround: '#2a1a3a', hemiI: 1.1, sunDir: [0.3, 0.7, 0.4], night: true, rimI: 0.5, rim: '#8f7bff' },
      road: { base: '#191a22', line: '#9ff6ff', center: '#ff4fd8', rough: 0.22 },
      ground: '#0b0c18'
    },
    {
      id: 'offroad-rally', name: '오프로드 랠리', sub: 'Offroad Rally · 1.5km', env: 'rally', laps: 2,
      desc: '흙·자갈 노면(μ 0.68), 점프 크레스트와 좁은 코너. AWD 랠리카가 유리하다.',
      waypoints: [[0, 0, 1], [150, -30, 2], [310, 10, 3], [400, 95, 4], [390, 205, 5], [270, 250, 4], [190, 195, 3], [115, 270, 2.5], [15, 310, 2], [-95, 235, 1.5], [-115, 120, 1], [-55, 40, 0.6]],
      halfW: 6.5, shoulder: 3.0, mu: 0.68, muSh: 0.55, curb: false, wallH: 0.7, terrain: 'dirt',
      sky: { top: '#6a4b36', horizon: '#ffc07a', bottom: '#f7dcb2', fog: '#e3c49c', fogDensity: 0.0011, sun: '#ffd9a0', sunI: 3.0, hemiSky: '#ffe2bb', hemiGround: '#6a4e33', hemiI: 0.85, sunDir: [0.5, 0.42, 0.3], night: false, rimI: 0.55, rim: '#9fc0ff',
             cloud: { hi: '#ffe6c8', lo: '#ff9d63', amt: 0.7 }, sunDisc: 1 },
      road: { base: '#6b5236', line: '#e6d4b0', center: '#d9c08d', rough: 0.95 },
      ground: '#6b5537'
    }
  ];

  function get(id) {
    for (var i = 0; i < DEFS.length; i++) if (DEFS[i].id === id) return DEFS[i];
    return DEFS[0];
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ── 캔버스 텍스처 헬퍼 ──────────────────────────────────────────────── */
  function canvasTex(THREE, w, h, draw, opts) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var ctx = c.getContext('2d'); draw(ctx, w, h);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = (opts && opts.aniso) || 4;
    if (opts && opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* ── 2027-01-01 골든아워 PBR 트랙 텍스처 ──────────────────────────────────
     알베도(아스팔트 골재 + 타이어 스키드 마크 + 패치) · 러프니스(젖은/기름진 패치) · 범프(마이크로 그레인)
     전부 100% 절차적 Canvas — 파일 추가 0.                                       */
  function hexRgb(hex) {
    var s = String(hex || '#ffffff').replace('#', '');
    if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    return [parseInt(s.substr(0, 2), 16) || 255, parseInt(s.substr(2, 2), 16) || 255, parseInt(s.substr(4, 2), 16) || 255];
  }
  function softEllipse(ctx, cx, cy, rx, ry, c, a) {
    if (!(rx > 0) || !(ry > 0) || !(a > 0)) return;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(rx, ry);
    var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    rg.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')');
    rg.addColorStop(0.5, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a * 0.5).toFixed(3) + ')');
    rg.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function makeRoadTextures(THREE, def) {
    var dirt = def.env === 'rally';
    var wet = def.env === 'neon';
    var warm = !!def.sky.sunDisc;             /* 골든아워 트랙 — 아스팔트에 옅은 노을 틴트 */
    var W = 512, H = 1024;
    function mkRnd(s0) { var s = s0; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
    var rnd = mkRnd(7);

    /* 1) 알베도 ------------------------------------------------------------------ */
    var map = canvasTex(THREE, W, H, function (ctx, w, h) {
      ctx.fillStyle = def.road.base; ctx.fillRect(0, 0, w, h);
      if (warm) { ctx.fillStyle = 'rgba(255,168,96,0.055)'; ctx.fillRect(0, 0, w, h); }
      /* 큰 얼룩(보수 패치·오일 자국) */
      for (var b = 0; b < 12; b++) {
        var bx = rnd() * w, by = rnd() * h, brx = 30 + rnd() * 90, bry = 40 + rnd() * 150;
        var dark = rnd() > 0.42;
        softEllipse(ctx, bx, by, brx, bry, dark ? [0, 0, 0] : [255, 235, 210], dark ? 0.10 + rnd() * 0.10 : 0.045 + rnd() * 0.04);
      }
      /* 아스팔트 골재(다중 스케일 마이크로 그레인) */
      var n = dirt ? 22000 : 26000;
      for (var i = 0; i < n; i++) {
        var x = rnd() * w, y = rnd() * h, r = rnd() * (dirt ? 2.6 : 1.9) + 0.5;
        var a = rnd() * (dirt ? 0.20 : 0.13);
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,246,232,' + a.toFixed(3) + ')' : 'rgba(0,0,0,' + (a * 1.6).toFixed(3) + ')';
        ctx.fillRect(x, y, r, r * (dirt ? 1 : 1.35));
      }
      /* 미세 균열(저대비) */
      for (var p = 0; p < 12; p++) {
        ctx.strokeStyle = 'rgba(0,0,0,' + (0.07 + rnd() * 0.08) + ')'; ctx.lineWidth = 0.6 + rnd() * 1.3;
        ctx.beginPath(); var px = rnd() * w, py = rnd() * h; ctx.moveTo(px, py);
        for (var q = 0; q < 4; q++) { px += (rnd() - 0.5) * 44; py += 18 + rnd() * 30; ctx.lineTo(px, py); }
        ctx.stroke();
      }
      /* 종방향 타이어 라인(차로별 마모·광택 차이) */
      var g1 = ctx.createLinearGradient(0, 0, w, 0);
      var dk = dirt ? 0.12 : (wet ? 0.24 : 0.13);
      g1.addColorStop(0.00, 'rgba(0,0,0,0)'); g1.addColorStop(0.20, 'rgba(0,0,0,' + dk + ')'); g1.addColorStop(0.32, 'rgba(0,0,0,0)');
      g1.addColorStop(0.50, 'rgba(255,255,255,' + (dk * 0.45).toFixed(3) + ')'); g1.addColorStop(0.66, 'rgba(0,0,0,0)');
      g1.addColorStop(0.80, 'rgba(0,0,0,' + dk + ')'); g1.addColorStop(0.92, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1; ctx.fillRect(0, 0, w, h);
      /* 타이어 스키드 마크 — 곡선으로 길게 긁힌 검은 자국(차선 위주) */
      var skN = dirt ? 8 : (wet ? 14 : 26);
      for (var sk = 0; sk < skN; sk++) {
        var lane = rnd(); var sx = w * (lane < 0.5 ? 0.18 + rnd() * 0.20 : 0.62 + rnd() * 0.20);
        var wd = 1.6 + rnd() * 5.2, len = 90 + rnd() * Math.min(360, h - 140), sy0 = 8 + rnd() * (h - len - 16);
        var drift = (rnd() - 0.5) * 46, a0 = 0.10 + rnd() * 0.20;
        ctx.save(); ctx.translate(sx, sy0);
        var sg = ctx.createLinearGradient(0, 0, 0, len);
        sg.addColorStop(0, 'rgba(8,8,10,0)'); sg.addColorStop(0.14, 'rgba(8,8,10,' + a0.toFixed(3) + ')');
        sg.addColorStop(0.82, 'rgba(8,8,10,' + (a0 * 0.85).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(8,8,10,0)');
        ctx.strokeStyle = sg; ctx.lineWidth = wd; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(drift, len * 0.33, -drift * 0.8, len * 0.66, drift * 0.45, len); ctx.stroke();
        if (rnd() > 0.55) {   /* 타이어 두 줄기 */
          ctx.strokeStyle = sg; ctx.lineWidth = wd * 0.62;
          ctx.beginPath(); ctx.moveTo(wd * 1.5, 0); ctx.bezierCurveTo(drift + wd * 1.5, len * 0.33, -drift * 0.8 + wd * 1.5, len * 0.66, drift * 0.45 + wd * 1.5, len); ctx.stroke();
        }
        ctx.restore();
      }
      if (wet) {
        /* 젖은 노면 하이라이트 스트릭 */
        for (var ws = 0; ws < 60; ws++) {
          var wx2 = rnd() * w, wy2 = rnd() * h, wl2 = 30 + rnd() * 140;
          var gg = ctx.createLinearGradient(0, wy2, 0, wy2 + wl2);
          gg.addColorStop(0, 'rgba(160,200,255,0)'); gg.addColorStop(0.5, 'rgba(175,214,255,' + (0.05 + rnd() * 0.09).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(160,200,255,0)');
          ctx.fillStyle = gg; ctx.fillRect(wx2, wy2, 1.5 + rnd() * 2.5, wl2);
        }
      }
      if (dirt) {
        /* 타이어 자국(차선) + 자갈 하이라이트 */
        ctx.fillStyle = 'rgba(40,26,14,0.30)';
        ctx.fillRect(w * 0.24, 0, w * 0.10, h); ctx.fillRect(w * 0.66, 0, w * 0.10, h);
        ctx.fillStyle = 'rgba(255,240,210,0.22)';
        ctx.fillRect(w * 0.475, 0, w * 0.05, h);
        for (var pe = 0; pe < 520; pe++) {
          var qx = rnd() * w, qy = rnd() * h, qr = 1 + rnd() * 2.4;
          ctx.fillStyle = 'rgba(210,190,160,' + (0.12 + rnd() * 0.22).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(qx, qy, qr, 0, 6.3); ctx.fill();
        }
      } else {
        /* 가장자리 실선(페인트 마모) */
        ctx.fillStyle = def.road.line;
        ctx.fillRect(w * 0.035, 0, w * 0.035, h); ctx.fillRect(w * 0.93, 0, w * 0.035, h);
        for (var m = 0; m < 520; m++) {
          ctx.fillStyle = 'rgba(0,0,0,' + (0.10 + rnd() * 0.2) + ')';
          var mx = (rnd() < 0.5 ? w * 0.035 : w * 0.93) + rnd() * w * 0.035;
          ctx.fillRect(mx, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 3);
        }
        /* 중앙 점선(2개 — 9m 주기) */
        ctx.fillStyle = def.road.center;
        ctx.fillRect(w * 0.478, h * 0.05, w * 0.044, h * 0.30);
        ctx.fillRect(w * 0.478, h * 0.55, w * 0.044, h * 0.30);
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(w * 0.49, h * 0.05, w * 0.02, h * 0.30); ctx.fillRect(w * 0.49, h * 0.55, w * 0.02, h * 0.30);
        /* 차선 페인트 미세 마모 */
        for (var pm = 0; pm < 260; pm++) {
          ctx.fillStyle = 'rgba(0,0,0,' + (0.10 + rnd() * 0.22) + ')';
          ctx.fillRect(w * 0.478 + rnd() * w * 0.044, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 4);
        }
      }
    }, { aniso: 8 });

    /* 2) 러프니스 — 타이어 라인·오일 패치·스키드가 더 매끈(어두운 값) ------------------ */
    var rnd2 = mkRnd(41);
    var rough = canvasTex(THREE, 256, 512, function (ctx, w, h) {
      ctx.fillStyle = wet ? '#9a9a9a' : (dirt ? '#f2f2f2' : '#d6d6d6'); ctx.fillRect(0, 0, w, h);
      for (var b = 0; b < 14; b++) {
        var bx = rnd2() * w, by = rnd2() * h;
        softEllipse(ctx, bx, by, 18 + rnd2() * 46, 24 + rnd2() * 70, [40, 40, 40], 0.28 + rnd2() * 0.30);
      }
      var g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0.0, 'rgba(0,0,0,0)'); g.addColorStop(0.2, 'rgba(0,0,0,0.34)'); g.addColorStop(0.32, 'rgba(0,0,0,0)');
      g.addColorStop(0.66, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(0,0,0,0.34)'); g.addColorStop(0.92, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (var s = 0; s < 22; s++) {
        var sx = rnd2() * w, sy = rnd2() * h, sl = 30 + rnd2() * 130;
        ctx.strokeStyle = 'rgba(0,0,0,' + (0.14 + rnd2() * 0.26).toFixed(3) + ')'; ctx.lineWidth = 1 + rnd2() * 3;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + (rnd2() - 0.5) * 20, sy + sl * 0.5, sx + (rnd2() - 0.5) * 10, sy + sl); ctx.stroke();
      }
      /* 미세 그레인(거칠기 변화) */
      for (var i = 0; i < 9000; i++) {
        var v = rnd2(); ctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(rnd2() * w, rnd2() * h, 1.4, 1.4);
      }
    }, { srgb: false });

    /* 3) 범프 — 아스팔트 마이크로 그레인 ---------------------------------------------- */
    var rnd3 = mkRnd(73);
    var bump = canvasTex(THREE, 256, 256, function (ctx, w, h) {
      ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 16000; i++) {
        var v = rnd3(); ctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,' + (0.05 + rnd3() * 0.16).toFixed(3) + ')' : 'rgba(0,0,0,' + (0.05 + rnd3() * 0.16).toFixed(3) + ')';
        ctx.fillRect(rnd3() * w, rnd3() * h, 1 + rnd3() * 2.2, 1 + rnd3() * 2.2);
      }
      for (var e = 0; e < 26; e++) softEllipse(ctx, rnd3() * w, rnd3() * h, 10 + rnd3() * 26, 10 + rnd3() * 26, [255, 255, 255], 0.10 + rnd3() * 0.10);
    }, { srgb: false });

    return { map: map, rough: rough, bump: bump };
  }
  function makeCurbTexture(THREE) {
    return canvasTex(THREE, 64, 256, function (ctx, w, h) {
      /* 레드/화이트 연석 — 입체 베벨 + 마모 + 타이어 스크럽 */
      var g0 = ctx.createLinearGradient(0, 0, w, 0);
      g0.addColorStop(0, 'rgba(0,0,0,0.42)'); g0.addColorStop(0.18, 'rgba(255,255,255,0.20)');
      g0.addColorStop(0.55, 'rgba(255,255,255,0.05)'); g0.addColorStop(1, 'rgba(0,0,0,0.46)');
      /* 레드 블록 */
      var gr = ctx.createLinearGradient(0, 0, 0, h / 2);
      gr.addColorStop(0, '#ff5a3c'); gr.addColorStop(0.16, '#e03127'); gr.addColorStop(0.82, '#c9231d'); gr.addColorStop(1, '#8f1512');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h / 2);
      /* 화이트 블록 */
      var gw = ctx.createLinearGradient(0, h / 2, 0, h);
      gw.addColorStop(0, '#ffffff'); gw.addColorStop(0.16, '#f4f1ea'); gw.addColorStop(0.82, '#dcd7cc'); gw.addColorStop(1, '#9f9a8e');
      ctx.fillStyle = gw; ctx.fillRect(0, h / 2, w, h / 2);
      ctx.fillStyle = g0; ctx.fillRect(0, 0, w, h);
      /* 블록 경계 홈 */
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, h / 2 - 2, w, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(0, h / 2 + 1, w, 2);
      var seed = 3; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      /* 페인트 칩·오염 */
      for (var i = 0; i < 520; i++) {
        ctx.fillStyle = rnd() > 0.4 ? 'rgba(30,30,30,' + (rnd() * 0.22).toFixed(3) + ')' : 'rgba(255,255,255,' + (rnd() * 0.10).toFixed(3) + ')';
        ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
      }
      /* 타이어 스크럽(안쪽 가장자리 — 블랙 러버 자국) */
      for (var k = 0; k < 16; k++) {
        var sy = rnd() * h, sl = 10 + rnd() * 34;
        var sg = ctx.createLinearGradient(0, sy, 0, sy + sl);
        sg.addColorStop(0, 'rgba(10,10,12,0)'); sg.addColorStop(0.5, 'rgba(10,10,12,' + (0.12 + rnd() * 0.22).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(10,10,12,0)');
        ctx.fillStyle = sg; ctx.fillRect(0, sy, w * (0.35 + rnd() * 0.55), sl);
      }
    }, { aniso: 8 });
  }
  /* W-빔 가드레일(아연 도금 요철 + 볼트) — 금속 반사용 */
  function makeRailTexture(THREE) {
    return canvasTex(THREE, 64, 64, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.00, '#8b9199'); g.addColorStop(0.12, '#e8ebf0'); g.addColorStop(0.30, '#7e858e');
      g.addColorStop(0.50, '#b9bfc8'); g.addColorStop(0.68, '#737a83'); g.addColorStop(0.86, '#e2e5ea'); g.addColorStop(1.00, '#868c94');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      var seed = 11; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      for (var i = 0; i < 60; i++) {   /* 스크래치·오염 */
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + (rnd() * 0.16).toFixed(3) + ')' : 'rgba(30,34,40,' + (rnd() * 0.18).toFixed(3) + ')';
        ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 6, 1);
      }
      /* 볼트 + 이음매 */
      ctx.fillStyle = 'rgba(28,32,38,0.75)'; ctx.fillRect(w * 0.42, h * 0.42, 6, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(w * 0.42, h * 0.42, 6, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, 2, h);
    }, { aniso: 4 });
  }
  function makeCheckerTexture(THREE) {
    return canvasTex(THREE, 128, 32, function (ctx, w, h) {
      var n = 8;
      for (var y = 0; y < 2; y++) for (var x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#111' : '#f5f5f5';
        ctx.fillRect(x * w / n, y * h / 2, w / n, h / 2);
      }
    });
  }
  /* 하늘 돔 — 그라데이션 + 지평선 대기 글로우 + 구름 밴드(위 밝음·아래 노을빛) */
  function makeSkyTexture(THREE, sky) {
    return canvasTex(THREE, 512, 512, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.00, sky.top); g.addColorStop(0.24, sky.top);
      g.addColorStop(0.42, sky.horizon); g.addColorStop(0.50, sky.night ? '#2a1f5e' : sky.horizon);
      g.addColorStop(0.58, sky.bottom); g.addColorStop(1.00, sky.night ? '#04040a' : sky.bottom);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      /* 지평선 대기 글로우 밴드 */
      var hg = ctx.createLinearGradient(0, h * 0.32, 0, h * 0.58);
      hg.addColorStop(0, 'rgba(255,255,255,0)');
      hg.addColorStop(0.6, sky.night ? 'rgba(120,90,255,0.24)' : 'rgba(255,206,150,0.46)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hg; ctx.fillRect(0, h * 0.32, w, h * 0.26);
      var cl = sky.cloud;
      if (cl) {
        var seed = 1337; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
        var hi = hexRgb(cl.hi), lo = hexRgb(cl.lo);
        var n = Math.round(78 * (cl.amt || 0.9));
        function wrapBlob(cx, cy, rx, ry, c, a) {
          softEllipse(ctx, cx, cy, rx, ry, c, a);
          softEllipse(ctx, cx - w, cy, rx, ry, c, a);
          softEllipse(ctx, cx + w, cy, rx, ry, c, a);
        }
        for (var i = 0; i < n; i++) {
          var band = rnd();                                    /* 0=상층 1=지평선 근처 */
          var cx = rnd() * w, cy = h * (0.14 + band * 0.31);
          var rx = (22 + rnd() * 88) * (0.6 + band * 0.85), ry = 2.6 + rnd() * 5.5 + band * 3.6;
          var a = (0.10 + rnd() * 0.22) * (0.55 + band * 0.6);
          wrapBlob(cx, cy + ry * 0.6, rx, ry, lo, a * 0.9);
          wrapBlob(cx - rx * 0.12, cy - ry * 0.5, rx * 0.82, ry * 0.72, hi, a);
        }
        /* 상층운 옅은 줄무늬 */
        for (var j = 0; j < 16; j++) {
          var sy = h * (0.08 + rnd() * 0.26), sx = rnd() * w, sl = 50 + rnd() * 150;
          wrapBlob(sx, sy, sl, 1.4 + rnd() * 2.0, hi, 0.08 + rnd() * 0.12);
        }
      }
    }, { srgb: true });
  }
  /* 태양 디스크 + 글로우 스프라이트 텍스처 */
  function makeSunTexture(THREE) {
    return canvasTex(THREE, 256, 256, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0.00, 'rgba(255,252,242,1)');
      g.addColorStop(0.085, 'rgba(255,247,226,0.98)');
      g.addColorStop(0.14, 'rgba(255,224,168,0.72)');
      g.addColorStop(0.30, 'rgba(255,178,110,0.26)');
      g.addColorStop(0.60, 'rgba(255,140,80,0.07)');
      g.addColorStop(1.00, 'rgba(255,120,60,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, { srgb: true });
  }
  /* 건물 창문 텍스처(야간 발광 포함) */
  function makeWindowTexture(THREE, night) {
    return canvasTex(THREE, 64, 128, function (ctx, w, h) {
      ctx.fillStyle = night ? '#0b0d18' : '#5c6470'; ctx.fillRect(0, 0, w, h);
      for (var y = 6; y < h - 4; y += 10) {
        for (var x = 5; x < w - 4; x += 9) {
          var lit = night ? (Math.random() < 0.55) : (Math.random() < 0.2);
          ctx.fillStyle = lit ? (night ? (Math.random() < 0.5 ? '#ffe08a' : '#7fe8ff') : '#cfe6ff') : 'rgba(20,24,34,0.85)';
          ctx.fillRect(x, y, 5, 6);
        }
      }
    });
  }

  /* ── 지오메트리 병합 헬퍼 ───────────────────────────────────────────── */
  function mergeGeos(THREE, geos) {
    var pos = [], norm = [], uv = [], idx = [], off = 0;
    geos.forEach(function (g) {
      var p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (var i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        norm.push(n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0);
        uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      }
      if (g.index) { var ia = g.index.array; for (var k = 0; k < ia.length; k++) idx.push(ia[k] + off); }
      else { for (var k2 = 0; k2 < p.count; k2++) idx.push(k2 + off); }
      off += p.count;
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setIndex(idx);
    return out;
  }

  /* ── CC0 GLB 건물 템플릿 (models/buildings/*.glb) ─────────────────────── */
  var BLDG_NAMES = ['apartment-tower-block', 'glass-office-building', 'mid-rise-office-building', 'modern-commercial-building', 'cyberpunk-city-building', 'brick-apartment-building'];
  var BLDG = {}; var BLDG_STATE = { loading: false, done: false, total: 0, settled: 0, ok: 0, fail: 0 };
  function loadBuildings(THREE, basePath, onSettled) {
    if (BLDG_STATE.loading || BLDG_STATE.done) return;
    if (!THREE || !THREE.GLTFLoader) { BLDG_STATE.done = true; return; }
    /* 2026-12-31: Pickle 미니앱처럼 fetch가 막힌 격리 환경용 — 페이지에 base64로 내장된 GLB 데이터(window.__JGR_MODEL_DATA__) 우선 사용 */
    var gwin = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
    var inline = gwin && gwin.__JGR_MODEL_DATA__ ? gwin.__JGR_MODEL_DATA__ : null;
    if (!inline && typeof location !== 'undefined' && location.protocol === 'file:') { BLDG_STATE.done = true; return; }
    function b64ToBuffer(uri) {
      var i = uri.indexOf(','); var b64 = i >= 0 ? uri.slice(i + 1) : uri;
      var bin = atob(b64); var n = bin.length; var u8 = new Uint8Array(n);
      for (var k = 0; k < n; k++) u8[k] = bin.charCodeAt(k);
      return u8.buffer;
    }
    function finishOne() {
      BLDG_STATE.settled++;
      if (BLDG_STATE.settled >= BLDG_STATE.total) { BLDG_STATE.done = true; BLDG_STATE.loading = false; try { if (onSettled) onSettled(BLDG_STATE); } catch (e) {} }
    }
    BLDG_STATE.loading = true; BLDG_STATE.total = BLDG_NAMES.length;
    BLDG_NAMES.forEach(function (nm) {
      var loader = new THREE.GLTFLoader();
      function onOk(gltf) {
        try {
          var root = gltf.scene || gltf.scenes[0];
          root.updateMatrixWorld(true);
          var box = new THREE.Box3().setFromObject(root);
          var size = new THREE.Vector3(); box.getSize(size);
          var map = null, nrm = null;
          root.traverse(function (o) { if (o.isMesh && o.material) { if (o.material.map) map = o.material.map; if (o.material.normalMap) nrm = o.material.normalMap; } });
          var dayMat = new THREE.MeshStandardMaterial({ map: map, normalMap: nrm, color: new THREE.Color(1.18, 1.18, 1.20), roughness: 0.58, metalness: 0.05, envMapIntensity: 0.8 });
          dayMat.name = 'building';
          var nightMat = dayMat.clone(); nightMat.color = new THREE.Color(0.14, 0.15, 0.24); nightMat.envMapIntensity = 0.9; nightMat.emissive = new THREE.Color(0xbcd2ff); nightMat.emissiveMap = map; nightMat.emissiveIntensity = 0.16; nightMat.name = 'building-night';
          root.traverse(function (o) { if (o.isMesh) { try { o.material.dispose(); } catch (e) {} o.material = dayMat; o.castShadow = false; o.receiveShadow = false; o.userData.sharedGeo = true; } });
          BLDG[nm] = { scene: root, h: size.y, w: size.x, d: size.z, minY: box.min.y, dayMat: dayMat, nightMat: nightMat };
          BLDG_STATE.ok++;
        } catch (e) { BLDG_STATE.fail++; }
        finishOne();
      }
      function onFail() { BLDG_STATE.fail++; finishOne(); }
      var ikey = 'models/buildings/' + nm + '.glb';
      if (inline && inline[ikey]) {
        try { loader.parse(b64ToBuffer(inline[ikey]), '', onOk, onFail); } catch (e) { onFail(); }
      } else {
        loader.load(basePath + nm + '.glb', onOk, undefined, onFail);
      }
    });
  }
  function buildingsInfo() { return { ok: BLDG_STATE.ok, fail: BLDG_STATE.fail, total: BLDG_STATE.total, done: BLDG_STATE.done, names: Object.keys(BLDG) }; }

  /* ── 트랙 빌드 ───────────────────────────────────────────────────────── */
  function build(THREE, def) {
    var group = new THREE.Group(); group.name = 'track-' + def.id;
    var disposeList = [];

    /* 1) 스플라인 */
    var pts3 = def.waypoints.map(function (p) { return new THREE.Vector3(p[0], p[2], p[1]); });
    var curve = new THREE.CatmullRomCurve3(pts3, true, 'catmullrom', 0.5);
    curve.arcLengthDivisions = 1200;
    var length = curve.getLength();
    var N = clamp(Math.round(length / 4.2), 160, 620);
    var spaced = curve.getSpacedPoints(N);           /* N+1개(마지막=처음) */
    spaced.pop();
    var ds = length / N;

    /* 2) 충돌·물리 샘플 (시각 모델과 분리) */
    var samples = [];
    for (var i = 0; i < N; i++) {
      var p = spaced[i], pn = spaced[(i + 1) % N], pp = spaced[(i - 1 + N) % N];
      var tx = pn.x - pp.x, tz = pn.z - pp.z;
      var tl = Math.sqrt(tx * tx + tz * tz) || 1;
      tx /= tl; tz /= tl;
      var dy = pn.y - pp.y;
      var slope = Math.atan2(dy, tl);
      samples.push({
        x: p.x, y: p.y, z: p.z, tx: tx, tz: tz, nx: tz, nz: -tx,
        s: ds * i, halfW: def.halfW, shoulder: def.shoulder,
        mu: def.mu, muSh: def.muSh, curb: !!def.curb, slope: slope
      });
    }
    var physicsTrack = { samples: samples, length: length, closed: true, def: def };

    /* 3) 레이싱 라인 + 코너 한계 속도 */
    var kappa = new Float32Array(N);
    for (var c = 0; c < N; c++) {
      var a = samples[(c - 2 + N) % N], b = samples[(c + 2) % N];
      var cross = a.tx * b.tz - a.tz * b.tx;        /* + = 좌회전 */
      var dot = a.tx * b.tx + a.tz * b.tz;
      var ang = Math.atan2(cross, dot);
      kappa[c] = ang / (4 * ds);
    }
    var line = new Float32Array(N), tmp = new Float32Array(N);
    for (var l = 0; l < N; l++) line[l] = clamp(kappa[l] * 420, -(def.halfW - 1.6), def.halfW - 1.6);
    for (var pass = 0; pass < 14; pass++) {
      for (var l2 = 0; l2 < N; l2++) tmp[l2] = (line[(l2 - 1 + N) % N] + line[l2] * 2 + line[(l2 + 1) % N]) / 4;
      var sw = line; line = tmp; tmp = sw;
    }
    /* 속도 프로파일: v = sqrt(μg/|κ|), 후진 패스로 제동거리 반영 */
    var vmax = new Float32Array(N);
    var g = 9.81, aLat = def.mu * g * 0.92, aBrake = 7.2;
    for (var v = 0; v < N; v++) {
      var k = Math.max(Math.abs(kappa[v]), 1e-4);
      vmax[v] = Math.min(96, Math.sqrt(aLat / k));
    }
    for (var rep = 0; rep < 3; rep++) {
      for (var v2 = N - 1; v2 >= 0; v2--) {
        var nxt = vmax[(v2 + 1) % N];
        vmax[v2] = Math.min(vmax[v2], Math.sqrt(nxt * nxt + 2 * aBrake * ds));
      }
    }
    var lapIdeal = 0;
    for (var lv = 0; lv < N; lv++) lapIdeal += ds / Math.max(6, vmax[lv]);
    var racing = { line: line, vmax: vmax, kappa: kappa, avgLap: lapIdeal };

    /* 4) 도로 리본 메시 */
    function ribbon(halfW, yOff, uvScale, texRepeatV) {
      var pos = [], uv = [], idx = [];
      for (var i = 0; i < N; i++) {
        var s = samples[i];
        pos.push(s.x + s.nx * halfW, s.y + yOff, s.z + s.nz * halfW);
        pos.push(s.x - s.nx * halfW, s.y + yOff, s.z - s.nz * halfW);
        var vv = s.s / uvScale;
        uv.push(0, vv); uv.push(1, vv);
      }
      for (var j = 0; j < N; j++) {
        var a = j * 2, b = a + 1, c2 = ((j + 1) % N) * 2, d = c2 + 1;
        idx.push(a, b, c2, b, d, c2);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    }
    var roadTexs = makeRoadTextures(THREE, def);
    var roadTex = roadTexs.map;
    roadTex.repeat.set(1, 1);
    disposeList.push(roadTex, roadTexs.rough, roadTexs.bump);
    var roadMat = new THREE.MeshStandardMaterial({
      map: roadTex, roughnessMap: roadTexs.rough, bumpMap: roadTexs.bump,
      bumpScale: def.env === 'rally' ? 0.045 : 0.022,
      roughness: def.env === 'neon' ? 0.62 : (def.road.rough + 0.10), metalness: def.env === 'neon' ? 0.45 : 0.06,
      envMapIntensity: def.env === 'neon' ? 1.6 : 0.85
    });
    disposeList.push(roadMat);
    var road = new THREE.Mesh(ribbon(def.halfW, 0.02, 9.0), roadMat);
    road.receiveShadow = true; road.name = 'road';
    group.add(road);

    /* 5) 연석 */
    if (def.curb) {
      var curbTex = makeCurbTexture(THREE); disposeList.push(curbTex);
      var curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.52, metalness: 0.12, envMapIntensity: 1.0 });
      disposeList.push(curbMat);
      var curbInner = def.halfW, curbOuter = def.halfW + 0.95;
      var cgeo = (function () {
        var pos = [], uv = [], idx = [], vcount = 0;
        for (var side = 1; side >= -1; side -= 2) {
          for (var i = 0; i < N; i++) {
            var s = samples[i];
            var ni = side * curbInner, no = side * curbOuter;
            pos.push(s.x + s.nx * ni, s.y + 0.035, s.z + s.nz * ni);
            pos.push(s.x + s.nx * no, s.y + 0.05, s.z + s.nz * no);
            var vv = s.s / 3.0;
            uv.push(0, vv); uv.push(1, vv);
          }
          for (var j = 0; j < N; j++) {
            var a = vcount + j * 2, b = a + 1, c2 = vcount + ((j + 1) % N) * 2, d = c2 + 1;
            if (side > 0) idx.push(a, c2, b, b, c2, d); else idx.push(a, b, c2, b, d, c2);
          }
          vcount += N * 2;
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx); geo.computeVertexNormals();
        return geo;
      })();
      var curb = new THREE.Mesh(cgeo, curbMat); curb.receiveShadow = true; group.add(curb);
    }

    /* 6) 가드레일 (양쪽 벽면 리본) */
    var wallDist = def.halfW + def.shoulder;
    (function () {
      var pos = [], idx = [], nrm = [], uvs = [];
      for (var side = 1; side >= -1; side -= 2) {
        var base = pos.length / 3;
        for (var i = 0; i < N; i++) {
          var s = samples[i];
          var wx = s.x + s.nx * side * wallDist, wz = s.z + s.nz * side * wallDist;
          pos.push(wx, s.y, wz, wx, s.y + def.wallH, wz);
          nrm.push(-side * s.nx, 0.25, -side * s.nz, -side * s.nx, 0.25, -side * s.nz);
          var u = s.s / 2.4;   /* W-빔 볼트 2.4m 주기 */
          uvs.push(u, 0, u, 1);
        }
        for (var j = 0; j < N; j++) {
          var a = base + j * 2, b = a + 1, c2 = base + ((j + 1) % N) * 2, d = c2 + 1;
          idx.push(a, b, c2, b, d, c2);
        }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      var railTex = def.env === 'rally' ? null : makeRailTexture(THREE);
      if (railTex) disposeList.push(railTex);
      var railMat = new THREE.MeshStandardMaterial({
        map: railTex, color: def.env === 'neon' ? '#181a2e' : (def.env === 'rally' ? '#b07840' : '#e2e6ec'),
        roughness: def.env === 'rally' ? 0.62 : 0.30,
        metalness: def.env === 'rally' ? 0.25 : (def.env === 'neon' ? 0.7 : 0.82), side: THREE.DoubleSide,
        envMapIntensity: def.env === 'neon' ? 1.2 : 1.45,
        emissive: def.env === 'neon' ? '#2b1bff' : '#000000', emissiveIntensity: def.env === 'neon' ? 0.9 : 0
      });
      disposeList.push(railMat);
      var rail = new THREE.Mesh(geo, railMat); rail.name = 'rail';
      group.add(rail);
    })();

    /* 7) 체커 시작선 */
    (function () {
      var s = samples[0];
      var chk = makeCheckerTexture(THREE); disposeList.push(chk);
      var mat = new THREE.MeshBasicMaterial({ map: chk });
      disposeList.push(mat);
      var g2 = new THREE.PlaneGeometry(def.halfW * 2, 1.6);
      g2.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(g2, mat);
      m.position.set(s.x, s.y + 0.05, s.z);
      m.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(m);
    })();

    /* 8) 지형 + 높이 질의 */
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (var q = 0; q < N; q++) {
      minX = Math.min(minX, samples[q].x); maxX = Math.max(maxX, samples[q].x);
      minZ = Math.min(minZ, samples[q].z); maxZ = Math.max(maxZ, samples[q].z);
    }
    var terrainBase;
    if (def.terrain === 'hills') {
      terrainBase = function (x, z) { return 6 + 15 * Math.sin(x * 0.0062 + 1.3) * Math.cos(z * 0.0058 + 0.4) + 8 * Math.sin((x + z) * 0.0083) - 4 * Math.cos(x * 0.013); };
    } else if (def.terrain === 'coast') {
      terrainBase = function () { return -2.4; };
    } else if (def.terrain === 'dirt') {
      terrainBase = function (x, z) { return 0.4 * Math.sin(x * 0.02) * Math.cos(z * 0.018) - 0.3; };
    } else {
      terrainBase = function () { return -0.18; };
    }
    var corridor = def.terrain === 'coast' ? 46 : (def.terrain === 'hills' ? 24 : 16);
    function terrainHeight(x, z) {
      /* 가장 가까운 도로 샘플(굵은 탐색 → 국소 탐색) */
      var best = 0, bd = 1e18, step = Math.max(1, Math.round(N / 90));
      for (var i2 = 0; i2 < N; i2 += step) {
        var dx = x - samples[i2].x, dz = z - samples[i2].z, d2 = dx * dx + dz * dz;
        if (d2 < bd) { bd = d2; best = i2; }
      }
      var c0 = best;
      for (var j2 = -step; j2 <= step; j2++) {
        var id = (c0 + j2 + N * 2) % N;
        var dx2 = x - samples[id].x, dz2 = z - samples[id].z, d22 = dx2 * dx2 + dz2 * dz2;
        if (d22 < bd) { bd = d22; best = id; }
      }
      var sp = samples[best];
      var dist = Math.sqrt(bd);
      var edge = wallDist;
      if (dist < edge + 1.5) return sp.y - 0.1;
      var wob = dist - edge - 1.5;
      var t = smooth(wob / corridor);
      var baseH = terrainBase(x, z);
      var near = sp.y - 0.1 + Math.min(wob, 6) * 0.04 * (def.terrain === 'coast' ? 0.2 : 1);
      return lerp(near, baseH, t);
    }
    var terrainGroup = new THREE.Group();
    if (def.terrain === 'flat') {
      /* 평지: 큰 평면 1장 */
      var pg = new THREE.PlaneGeometry(2600, 2600, 1, 1);
      pg.rotateX(-Math.PI / 2);
      var pm = new THREE.MeshStandardMaterial({ color: def.ground, roughness: 0.95, metalness: 0.0 });
      disposeList.push(pm); disposeList.push(pg);
      var plane = new THREE.Mesh(pg, pm);
      plane.position.set((minX + maxX) / 2, -0.18, (minZ + maxZ) / 2);
      plane.receiveShadow = false;
      terrainGroup.add(plane);
    } else {
      var margin = def.terrain === 'coast' ? 220 : 150;
      var x0 = minX - margin, x1 = maxX + margin, z0 = minZ - margin, z1 = maxZ + margin;
      var RES = def.terrain === 'coast' ? 46 : 40;
      var geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, RES, RES);
      geo.rotateX(-Math.PI / 2);
      var posAttr = geo.attributes.position;
      var cols = [];
      var cA = new THREE.Color(def.ground), cB = new THREE.Color(def.ground).multiplyScalar(0.72), cC = new THREE.Color(def.ground).multiplyScalar(1.25);
      var tmpC = new THREE.Color();
      for (var vi = 0; vi < posAttr.count; vi++) {
        var vx = posAttr.getX(vi) + (x0 + x1) / 2, vz = posAttr.getZ(vi) + (z0 + z1) / 2;
        var hy = terrainHeight(vx, vz);
        posAttr.setY(vi, hy);
        var nz = Math.sin(vx * 0.03) * Math.cos(vz * 0.027);
        tmpC.copy(nz > 0.3 ? cC : (nz < -0.3 ? cB : cA));
        if (def.terrain === 'coast' && hy < -1.0) tmpC.set('#c9b27a');
        cols.push(tmpC.r, tmpC.g, tmpC.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.0 });
      disposeList.push(geo); disposeList.push(mat);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      mesh.receiveShadow = true;
      terrainGroup.add(mesh);
      /* 해안: 바다 평면 */
      if (def.terrain === 'coast') {
        var og = new THREE.PlaneGeometry(3200, 3200, 1, 1); og.rotateX(-Math.PI / 2);
        var om = new THREE.MeshStandardMaterial({ color: '#1b6fa8', roughness: 0.12, metalness: 0.55, envMapIntensity: 1.5, transparent: true, opacity: 0.93 });
        disposeList.push(og); disposeList.push(om);
        var ocean = new THREE.Mesh(og, om);
        ocean.position.set((minX + maxX) / 2, -0.95, (minZ + maxZ) / 2);
        terrainGroup.add(ocean);
      }
    }
    group.add(terrainGroup);

    /* 9) 하늘 돔 */
    var skyTex = makeSkyTexture(THREE, def.sky); disposeList.push(skyTex);
    var skyGeo = new THREE.SphereGeometry(1500, 16, 10); disposeList.push(skyGeo);
    var skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
    disposeList.push(skyMat);
    var skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    skyDome.renderOrder = -10;
    group.add(skyDome);
    if (def.sky.night) {
      /* 별 */
      var starGeo = new THREE.BufferGeometry();
      var sp = [];
      for (var st = 0; st < 420; st++) {
        var th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.42;
        var rr = 1300;
        sp.push(Math.cos(th) * Math.cos(ph) * rr, Math.sin(ph) * rr + 120, Math.sin(th) * Math.cos(ph) * rr);
      }
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      var starMat = new THREE.PointsMaterial({ color: 0xcfe0ff, size: 3.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 });
      disposeList.push(starGeo); disposeList.push(starMat);
      group.add(new THREE.Points(starGeo, starMat));
    }

    /* 9-b) 골든아워 태양 디스크 + 대기 산란 헤일로 (가산 스프라이트 2장) */
    var _cx0 = (minX + maxX) / 2, _cz0 = (minZ + maxZ) / 2;
    (function () {
      var skyS = def.sky;
      if (skyS.night || skyS.sunDisc === 0) return;
      var sd = skyS.sunDir || [0.4, 0.3, 0.4];
      var dl = Math.sqrt(sd[0] * sd[0] + sd[1] * sd[1] + sd[2] * sd[2]) || 1;
      var ux = sd[0] / dl, uy = sd[1] / dl, uz = sd[2] / dl;
      var sunTex = makeSunTexture(THREE); disposeList.push(sunTex);
      function addSun(scale, opacity, color, dist) {
        var mat = new THREE.SpriteMaterial({ map: sunTex, color: new THREE.Color(color || skyS.sun || '#ffe0b0'), transparent: true, opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
        disposeList.push(mat);
        var sp = new THREE.Sprite(mat);
        sp.scale.set(scale, scale, 1);
        sp.position.set(_cx0 + ux * dist, Math.max(30, uy * dist), _cz0 + uz * dist);
        sp.renderOrder = -9;
        group.add(sp);
      }
      addSun(780, 0.50, skyS.horizon || skyS.sun, 1320);   /* 넓은 대기 헤일로 */
      addSun(250, 0.95, '#fff3d8', 1320);                  /* 태양 코어 */
    })();

    /* 9-c) 원경 산맥 실루엣 — 비도심 트랙 깊이감(1드로우콜 InstancedMesh) — 트랙 코리도를 절대 침범하지 않게 배치 */
    if (def.env === 'mountain' || def.env === 'coast' || def.env === 'rally') {
      (function () {
        var rndm = (function () { var s = 4242; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
        var RIDGE = def.env === 'mountain' ? 34 : 24;
        var coneG = new THREE.ConeGeometry(1, 1, 5, 1); coneG.__fxGeo = true; disposeList.push(coneG);
        var hz = new THREE.Color(def.sky.horizon), gcol = new THREE.Color(def.ground).lerp(hz, 0.40);
        var ridgeMat = new THREE.MeshStandardMaterial({ color: gcol, roughness: 1.0, metalness: 0.0, flatShading: true, fog: false });
        disposeList.push(ridgeMat);
        var ridge = new THREE.InstancedMesh(coneG, ridgeMat, RIDGE);
        ridge.frustumCulled = false;
        var dmy = new THREE.Object3D();
        var spanXm = maxX - minX, spanZm = maxZ - minZ, spanMax = Math.max(spanXm, spanZm);
        function distToTrack(px, pz) {
          var bd = 1e18, st = Math.max(1, Math.round(N / 70));
          for (var ii = 0; ii < N; ii += st) { var dx = px - samples[ii].x, dz = pz - samples[ii].z, d2 = dx * dx + dz * dz; if (d2 < bd) bd = d2; }
          return Math.sqrt(bd);
        }
        var placed = 0;
        for (var k = 0; k < RIDGE; k++) {
          var okPos = false, px = 0, pz = 0, hgt = 0, wid = 0;
          for (var att = 0; att < 8 && !okPos; att++) {
            var ang = (k / RIDGE) * Math.PI * 2 + rndm() * 0.5;
            var rad = spanMax * (0.62 + rndm() * 0.22) + att * 90;
            hgt = 60 + rndm() * 105; wid = 120 + rndm() * 170;
            px = _cx0 + Math.cos(ang) * rad; pz = _cz0 + Math.sin(ang) * rad;
            if (distToTrack(px, pz) > wid * 0.55 + 60) okPos = true;
          }
          if (!okPos) continue;
          dmy.position.set(px, hgt * 0.5 - 6, pz);
          dmy.rotation.set(0, rndm() * 6.28, 0);
          dmy.scale.set(wid, hgt, wid);
          dmy.updateMatrix(); ridge.setMatrixAt(placed++, dmy.matrix);
        }
        ridge.count = placed;
        ridge.instanceMatrix.needsUpdate = true;
        ridge.name = 'ridge';
        if (placed > 0) group.add(ridge);
      })();
    }

    /* 10) 환경 소품 (InstancedMesh) */
    var dummy = new THREE.Object3D();
    var sceneryGroup = new THREE.Group(); sceneryGroup.name = 'scenery';
    var rand = (function () { var s = 12345; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    function along(i) { return samples[i % N]; }
    function placeInst(mesh, idx, x, y, z, sy, ry, sx, sz) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry || 0, 0);
      dummy.scale.set(sx || 1, sy || 1, sz || 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    }

    if (def.env === 'city' || def.env === 'neon') {
      var night = def.env === 'neon';
      /* 건물 */
      var bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);
      var winTex = makeWindowTexture(THREE, night); disposeList.push(winTex);
      var bMat = new THREE.MeshStandardMaterial({
        map: winTex, roughness: 0.7, metalness: 0.2,
        emissive: night ? 0xffffff : 0x000000, emissiveMap: night ? winTex : null, emissiveIntensity: night ? 0.9 : 0
      });
      disposeList.push(bMat);
      /* 근경: CC0 GLB 실제 건물(입면·창문·옥상 디테일), 원경: InstancedMesh 스카이라인 박스 */
      var bNames = Object.keys(BLDG);
      /* [v3.0.0 · Low TRI 예산] Low 품질은 근경 GLB 건물(개당 0.9~1.2만 TRI)을 생략하고 창문 텍스처 스카이라인 InstancedMesh 로 통일한다 */
      try { if (window.__JUGU_RACING__ && window.__JUGU_RACING__.quality === 'low') bNames = []; } catch (eQL) { }
      var glbUsed = 0;
      if (bNames.length) {
        var pick = night ? ['cyberpunk-city-building', 'cyberpunk-city-building', 'glass-office-building', 'apartment-tower-block', 'mid-rise-office-building', 'modern-commercial-building']
                         : ['glass-office-building', 'apartment-tower-block', 'mid-rise-office-building', 'modern-commercial-building', 'brick-apartment-building', 'apartment-tower-block'];
        pick = pick.filter(function (nm) { return !!BLDG[nm]; });
        var GCOUNT = night ? 16 : 20;
        var stepB = Math.max(2, Math.floor(N / 46));
        for (var gi2 = 0; gi2 < N && glbUsed < GCOUNT; gi2 += stepB) {
          for (var sideG = -1; sideG <= 1 && glbUsed < GCOUNT; sideG += 2) {
            if (rand() < 0.12) continue;
            var sg = along(gi2);
            var tplB = BLDG[pick[(glbUsed * 3 + (sideG > 0 ? 0 : 1)) % pick.length]];
            if (!tplB) continue;
            var hTarget = (night ? 20 : 14) + rand() * (night ? 34 : 26);
            var scB = hTarget / tplB.h;
            var wRad = Math.max(tplB.w, tplB.d) * scB * 0.5;
            var offB = wallDist + 5.0 + rand() * 8 + wRad;
            var bxB = sg.x + sg.nx * sideG * offB, bzB = sg.z + sg.nz * sideG * offB;
            var instB = tplB.scene.clone(true);
            instB.traverse(function (o) { if (o.isMesh) { o.material = night ? tplB.nightMat : tplB.dayMat; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = true; o.userData.sharedGeo = true; } });
            instB.scale.setScalar(scB);
            instB.position.set(bxB, -0.18, bzB);
            instB.rotation.y = Math.atan2(sg.tx, sg.tz) + (rand() - 0.5) * 0.5;
            sceneryGroup.add(instB);
            glbUsed++;
          }
        }
      }
      var COUNT = bNames.length ? 90 : 150;
      var bMesh = new THREE.InstancedMesh(bGeo, bMat, COUNT);
      bMesh.frustumCulled = false;
      var used = 0;
      var farBase = bNames.length ? wallDist + 48 : wallDist + 7;
      for (var bi = 0; bi < N && used < COUNT; bi += 3) {
        for (var sideB = -1; sideB <= 1 && used < COUNT; sideB += 2) {
          if (rand() < 0.18) continue;
          var sp2 = along(bi);
          var off = farBase + rand() * (bNames.length ? 85 : 34);
          var bx = sp2.x + sp2.nx * sideB * off + (rand() - 0.5) * 8;
          var bz = sp2.z + sp2.nz * sideB * off + (rand() - 0.5) * 8;
          var bh = (night ? 16 : 12) + rand() * 46 + (bNames.length ? rand() * 26 : 0);
          var bw = 9 + rand() * 12;
          placeInst(bMesh, used++, bx, -0.18, bz, bh, Math.atan2(sp2.tx, sp2.tz) + (rand() - 0.5) * 0.3, bw, 9 + rand() * 10);
        }
      }
      bMesh.count = used;
      bMesh.instanceMatrix.needsUpdate = true;
      if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
      sceneryGroup.add(bMesh);

      if (night) {
        /* 네온 기둥 (가로등) — 발광 */
        var nGeo = new THREE.BoxGeometry(0.22, 1, 0.22); nGeo.translate(0, 0.5, 0);
        var nMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
        disposeList.push(nGeo); disposeList.push(nMat);
        var NC = 130;
        var nMesh = new THREE.InstancedMesh(nGeo, nMat, NC);
        nMesh.frustumCulled = false;
        var palette = [new THREE.Color('#00e5ff'), new THREE.Color('#ff2bd6'), new THREE.Color('#ffe600'), new THREE.Color('#7c4dff')];
        var un = 0;
        for (var ni = 0; ni < N && un < NC; ni += 3) {
          for (var sideN = -1; sideN <= 1 && un < NC; sideN += 2) {
            var sn = along(ni);
            var ox = sn.x + sn.nx * sideN * (wallDist + 0.8), oz = sn.z + sn.nz * sideN * (wallDist + 0.8);
            placeInst(nMesh, un, ox, sn.y, oz, 4.2 + (un % 3), 0, 1, 1);
            nMesh.setColorAt(un, palette[un % palette.length]);
            un++;
          }
        }
        nMesh.count = un; nMesh.instanceMatrix.needsUpdate = true;
        if (nMesh.instanceColor) nMesh.instanceColor.needsUpdate = true;
        sceneryGroup.add(nMesh);
        /* 네온 가산 글로우 (Points) */
        var gp = [], gc = [];
        for (var gi = 0; gi < un; gi++) {
          var gm = new THREE.Matrix4(); nMesh.getMatrixAt(gi, gm);
          var gx = gm.elements[12], gy = gm.elements[13] + 4.4, gz = gm.elements[14];
          gp.push(gx, gy, gz);
          var col = palette[gi % palette.length];
          gc.push(col.r, col.g, col.b);
        }
        var glowGeo = new THREE.BufferGeometry();
        glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
        glowGeo.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
        var glowMat = new THREE.PointsMaterial({ size: 6.5, map: makeGlowTexture(THREE, disposeList), vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
        disposeList.push(glowGeo); disposeList.push(glowMat);
        sceneryGroup.add(new THREE.Points(glowGeo, glowMat));
      }
    } else if (def.env === 'mountain' || def.env === 'rally' || def.env === 'coast') {
      /* 공용 지오: 소나무(원뿔+기둥) / 바위 / 건초 */
      var trunkG = new THREE.CylinderGeometry(0.22, 0.34, 2.6, 5); trunkG.translate(0, 1.3, 0);
      var leafG = new THREE.ConeGeometry(1.9, 5.2, 6); leafG.translate(0, 4.6, 0);
      var rockG = new THREE.DodecahedronGeometry(1.1, 0);
      var trunkM = new THREE.MeshStandardMaterial({ color: '#5a4028', roughness: 0.9 });
      var leafM = new THREE.MeshStandardMaterial({ color: def.env === 'coast' ? '#3f7a3a' : '#2d6b35', roughness: 0.85 });
      var rockM = new THREE.MeshStandardMaterial({ color: '#8a8578', roughness: 0.92 });
      disposeList.push(trunkG, leafG, rockG, trunkM, leafM, rockM);
      var TREE = def.env === 'coast' ? 70 : (def.env === 'rally' ? 110 : 240);
      var ROCK = def.env === 'coast' ? 50 : (def.env === 'rally' ? 70 : 40);
      var trunkMesh = new THREE.InstancedMesh(trunkG, trunkM, TREE);
      var leafMesh = new THREE.InstancedMesh(leafG, leafM, TREE);
      var rockMesh = new THREE.InstancedMesh(rockG, rockM, ROCK);
      trunkMesh.frustumCulled = false; leafMesh.frustumCulled = false; rockMesh.frustumCulled = false;
      var ti = 0, ri = 0;
      for (var si = 0; si < N && ti < TREE; si += 2) {
        for (var sideT = -1; sideT <= 1 && ti < TREE; sideT += 2) {
          if (rand() < 0.32) continue;
          var st2 = along(si);
          var offT = wallDist + 3 + rand() * (def.env === 'coast' ? 12 : 36);
          var tx2 = st2.x + st2.nx * sideT * offT + (rand() - 0.5) * 5;
          var tz2 = st2.z + st2.nz * sideT * offT + (rand() - 0.5) * 5;
          var ty2 = terrainHeight(tx2, tz2);
          if (def.terrain === 'coast' && ty2 < -0.6) continue;
          var sc = 0.75 + rand() * 0.9;
          placeInst(trunkMesh, ti, tx2, ty2, tz2, sc, rand() * 6.28, sc, sc);
          placeInst(leafMesh, ti, tx2, ty2, tz2, sc, rand() * 6.28, sc, sc);
          ti++;
        }
      }
      trunkMesh.count = ti; leafMesh.count = ti;
      trunkMesh.instanceMatrix.needsUpdate = true; leafMesh.instanceMatrix.needsUpdate = true;
      sceneryGroup.add(trunkMesh); sceneryGroup.add(leafMesh);
      for (var si2 = 0; si2 < N && ri < ROCK; si2 += 4) {
        var st3 = along(si2);
        var sideR = rand() > 0.5 ? 1 : -1;
        var offR = wallDist + 1.5 + rand() * 14;
        var rx = st3.x + st3.nx * sideR * offR, rz = st3.z + st3.nz * sideR * offR;
        var ry2 = terrainHeight(rx, rz);
        if (def.terrain === 'coast' && ry2 < -0.7) continue;
        var rs = 0.5 + rand() * 1.6;
        placeInst(rockMesh, ri, rx, ry2 + rs * 0.3, rz, rs, rand() * 6.28, rs, rs);
        ri++;
      }
      rockMesh.count = ri; rockMesh.instanceMatrix.needsUpdate = true;
      sceneryGroup.add(rockMesh);
      if (def.env === 'rally') {
        /* 건초 더미(원통) */
        var hayG = new THREE.CylinderGeometry(0.8, 0.8, 1.4, 8); hayG.rotateZ(Math.PI / 2);
        var hayM = new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.95 });
        disposeList.push(hayG, hayM);
        var HAY = 56, hayMesh = new THREE.InstancedMesh(hayG, hayM, HAY), hi = 0;
        hayMesh.frustumCulled = false;
        for (var hj = 0; hj < N && hi < HAY; hj += 9) {
          var sh = along(hj);
          var sideH = (hi % 2) ? 1 : -1;
          var offH = wallDist + 0.9;
          placeInst(hayMesh, hi, sh.x + sh.nx * sideH * offH, sh.y + 0.8, sh.z + sh.nz * sideH * offH, 1, Math.atan2(sh.tx, sh.tz), 1, 1);
          hi++;
        }
        hayMesh.count = hi; hayMesh.instanceMatrix.needsUpdate = true;
        sceneryGroup.add(hayMesh);
      }
    }
    group.add(sceneryGroup);

    /* 11) 시작 그리드 (최대 6대) */
    var grid = [];
    for (var gk = 0; gk < 6; gk++) {
      var sPos = (length - 10 - gk * 8.5 + length) % length;
      var idx = Math.floor(sPos / ds) % N;
      var sm = samples[idx];
      var lat = (gk % 2 === 0 ? 1 : -1) * Math.min(def.halfW * 0.42, 3.2);
      grid.push({
        x: sm.x + sm.nx * lat, z: sm.z + sm.nz * lat, y: sm.y,
        yaw: Math.atan2(sm.tx, sm.tz), s: sm.s, idx: idx, d: lat
      });
    }

    /* 12) 리소스 해제 */
    function dispose() {
      group.traverse(function (o) {
        if ((o.isMesh || o.isPoints) && !(o.userData && o.userData.sharedGeo)) {
          if (o.geometry && o.geometry !== undefined) { try { o.geometry.dispose(); } catch (e) {} }
        }
      });
      disposeList.forEach(function (r) { try { r.dispose(); } catch (e) {} });
    }

    return {
      def: def, group: group, samples: samples, length: length, count: N, ds: ds,
      curve: curve, physicsTrack: physicsTrack, racing: racing, grid: grid,
      terrainHeight: terrainHeight, sky: def.sky,
      /* [2027-01-02 JGRFX] High 전용 반사 셰이더·대기 산란 스카이 교체용 참조 */
      road: road, roadMat: roadMat, skyDome: skyDome, skyMat: skyMat,
      dispose: dispose
    };
  }

  function makeGlowTexture(THREE, disposeList) {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var ctx = c.getContext('2d');
    var gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
    var t = new THREE.CanvasTexture(c);
    disposeList.push(t);
    return t;
  }

  return { DEFS: DEFS, get: get, build: build, loadBuildings: loadBuildings, buildingsInfo: buildingsInfo, makeSkyTexture: makeSkyTexture };
});
