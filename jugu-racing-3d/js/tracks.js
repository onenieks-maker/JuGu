/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — PHASE 4. 트랙 5종 (스플라인 + 시각 모델 + 분리된 충돌 데이터)
   ──────────────────────────────────────────────────────────────────────────
   · 트랙 5종: 도심 서킷 / 산악 와인딩 / 해안 고속도로 / 야간 네온 서킷 / 오프로드 랠리
   · 도로 충돌 판정 = samples[](중심선·접선·법선·반폭·숄더·마찰계수·구배) — 시각 메시와 무관
   · 시각: 도로 리본(캔버스 텍스처)·연석·가드레일·체커 시작선·지형(높이 보간)·
            하늘 돔·구름(InstancedMesh)·트리/건물/네온/바위/건초(InstancedMesh)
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
      sky: { top: '#1a4f8f', horizon: '#8fc3ef', bottom: '#c8d8e4', fog: '#b8d3ea', fogDensity: 0.00045, sun: '#fff4dc', sunI: 2.6, hemiSky: '#bfe0ff', hemiGround: '#6b6257', hemiI: 0.9, sunDir: [0.45, 0.8, 0.35], night: false },
      road: { base: '#3b3e44', line: '#e8e8e8', center: '#f2c230', rough: 0.85 },
      ground: '#565b60', fogNear: 0
    },
    {
      id: 'mountain-winding', name: '산악 와인딩', sub: 'Mountain Winding · 1.5km', env: 'mountain', laps: 2,
      desc: '고저차 20m, 연속 S-커브와 급코너. 가드레일이 좁아 브레이크 포인트가 승부처.',
      waypoints: [[0, 0, 2], [120, -30, 6], [260, 10, 10], [360, -60, 14], [490, -30, 18], [560, 70, 20], [520, 170, 16], [390, 150, 12], [300, 230, 9], [170, 200, 7], [70, 270, 5], [-40, 210, 3], [-30, 90, 2], [50, 40, 2]],
      halfW: 6.5, shoulder: 1.4, mu: 0.96, muSh: 0.48, curb: false, wallH: 1.0, terrain: 'hills',
      sky: { top: '#2a5d8a', horizon: '#a9d0e8', bottom: '#d6e3ea', fog: '#b9d2e2', fogDensity: 0.0007, sun: '#ffeccd', sunI: 2.4, hemiSky: '#cfe6ff', hemiGround: '#4a5a3a', hemiI: 0.85, sunDir: [0.3, 0.75, 0.5], night: false },
      road: { base: '#43454a', line: '#e6e6e6', center: '#e8c02c', rough: 0.82 },
      ground: '#3d6b35'
    },
    {
      id: 'coast-highway', name: '해안 고속도로', sub: 'Coast Highway · 2.2km', env: 'coast', laps: 2,
      desc: '긴 직선과 고속 스위퍼, 바다 옆 해안 교량. 최고속과 다운포스를 시험한다.',
      waypoints: [[0, 0, 2], [220, 0, 4], [460, -30, 7], [660, -10, 8], [820, 70, 6], [850, 220, 5], [760, 330, 3], [560, 350, 2], [380, 300, 2], [200, 350, 3], [60, 300, 4], [-60, 190, 3], [-50, 70, 2]],
      halfW: 9.5, shoulder: 2.0, mu: 1.0, muSh: 0.55, curb: true, wallH: 1.1, terrain: 'coast',
      sky: { top: '#0e3d73', horizon: '#ffb26b', bottom: '#ffd9a0', fog: '#ffcf9a', fogDensity: 0.0004, sun: '#ffd9a8', sunI: 2.5, hemiSky: '#a9d2ff', hemiGround: '#8a7a5a', hemiI: 0.9, sunDir: [0.7, 0.32, 0.4], night: false },
      road: { base: '#3d4046', line: '#f0f0f0', center: '#f5c633', rough: 0.78 },
      ground: '#7fae6a'
    },
    {
      id: 'neon-circuit', name: '야간 네온 서킷', sub: 'Neon Night Circuit · 1.5km', env: 'neon', laps: 3,
      desc: '젖은 노면 같은 야간 반사, 네온 조명과 헤어핀. 미끄러운 밤 코스.',
      waypoints: [[0, 0, 0], [170, -20, 0], [290, 30, 0], [300, 130, 0], [210, 170, 0], [225, 255, 0], [320, 320, 0], [250, 420, 0], [90, 400, 0], [10, 310, 0], [-60, 190, 0], [-40, 70, 0]],
      halfW: 7.0, shoulder: 1.2, mu: 0.86, muSh: 0.46, curb: true, wallH: 1.0, terrain: 'flat',
      sky: { top: '#05030f', horizon: '#22145a', bottom: '#0c0a24', fog: '#140c30', fogDensity: 0.0015, sun: '#a9b8ff', sunI: 2.2, hemiSky: '#7a6bff', hemiGround: '#2a1a3a', hemiI: 1.1, sunDir: [0.3, 0.7, 0.4], night: true },
      road: { base: '#191a22', line: '#9ff6ff', center: '#ff4fd8', rough: 0.22 },
      ground: '#0b0c18'
    },
    {
      id: 'offroad-rally', name: '오프로드 랠리', sub: 'Offroad Rally · 1.5km', env: 'rally', laps: 2,
      desc: '흙·자갈 노면(μ 0.68), 점프 크레스트와 좁은 코너. AWD 랠리카가 유리하다.',
      waypoints: [[0, 0, 1], [150, -30, 2], [310, 10, 3], [400, 95, 4], [390, 205, 5], [270, 250, 4], [190, 195, 3], [115, 270, 2.5], [15, 310, 2], [-95, 235, 1.5], [-115, 120, 1], [-55, 40, 0.6]],
      halfW: 6.5, shoulder: 3.0, mu: 0.68, muSh: 0.55, curb: false, wallH: 0.7, terrain: 'dirt',
      sky: { top: '#7d5a3a', horizon: '#e8c79a', bottom: '#f0d9b5', fog: '#d9bd92', fogDensity: 0.0011, sun: '#ffe2b0', sunI: 2.6, hemiSky: '#ffe9c9', hemiGround: '#6a4e33', hemiI: 0.95, sunDir: [0.5, 0.62, 0.3], night: false },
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

  function makeRoadTexture(THREE, def) {
    var dirt = def.env === 'rally';
    return canvasTex(THREE, 128, 256, function (ctx, w, h) {
      ctx.fillStyle = def.road.base; ctx.fillRect(0, 0, w, h);
      /* 노면 노이즈 */
      var seed = 7;
      function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      for (var i = 0; i < (dirt ? 2600 : 1300); i++) {
        var x = rnd() * w, y = rnd() * h, r = rnd() * (dirt ? 3.2 : 1.8) + 0.4;
        var a = rnd() * (dirt ? 0.22 : 0.12);
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a * 1.4 + ')';
        ctx.fillRect(x, y, r, r);
      }
      if (dirt) {
        /* 타이어 자국(차선) */
        ctx.fillStyle = 'rgba(40,26,14,0.28)';
        ctx.fillRect(w * 0.24, 0, w * 0.09, h); ctx.fillRect(w * 0.67, 0, w * 0.09, h);
        ctx.fillStyle = 'rgba(255,240,210,0.25)';
        ctx.fillRect(w * 0.47, 0, w * 0.06, h);
      } else {
        /* 가장자리 실선 */
        ctx.fillStyle = def.road.line;
        ctx.fillRect(w * 0.035, 0, w * 0.035, h); ctx.fillRect(w * 0.93, 0, w * 0.035, h);
        /* 중앙 점선 */
        ctx.fillStyle = def.road.center;
        ctx.fillRect(w * 0.478, 0, w * 0.044, h * 0.55);
      }
    });
  }
  function makeCurbTexture(THREE) {
    return canvasTex(THREE, 16, 64, function (ctx, w, h) {
      ctx.fillStyle = '#e63329'; ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(0, h / 2, w, h / 2);
    });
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
  function makeSkyTexture(THREE, sky) {
    return canvasTex(THREE, 16, 256, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, sky.top); g.addColorStop(0.55, sky.horizon); g.addColorStop(1, sky.bottom);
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
    var roadTex = makeRoadTexture(THREE, def);
    roadTex.repeat.set(1, 1);
    disposeList.push(roadTex);
    var roadMat = new THREE.MeshStandardMaterial({
      map: roadTex, roughness: def.road.rough, metalness: def.env === 'neon' ? 0.45 : 0.05,
      envMapIntensity: def.env === 'neon' ? 1.6 : 0.7
    });
    disposeList.push(roadMat);
    var road = new THREE.Mesh(ribbon(def.halfW, 0.02, 9.0), roadMat);
    road.receiveShadow = true; road.name = 'road';
    group.add(road);

    /* 5) 연석 */
    if (def.curb) {
      var curbTex = makeCurbTexture(THREE); disposeList.push(curbTex);
      var curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.6, metalness: 0.1 });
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
      var pos = [], idx = [], nrm = [];
      for (var side = 1; side >= -1; side -= 2) {
        var base = pos.length / 3;
        for (var i = 0; i < N; i++) {
          var s = samples[i];
          var wx = s.x + s.nx * side * wallDist, wz = s.z + s.nz * side * wallDist;
          pos.push(wx, s.y, wz, wx, s.y + def.wallH, wz);
          nrm.push(-side * s.nx, 0.25, -side * s.nz, -side * s.nx, 0.25, -side * s.nz);
        }
        for (var j = 0; j < N; j++) {
          var a = base + j * 2, b = a + 1, c2 = base + ((j + 1) % N) * 2, d = c2 + 1;
          idx.push(a, b, c2, b, d, c2);
        }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      geo.setIndex(idx);
      var railMat = new THREE.MeshStandardMaterial({
        color: def.env === 'neon' ? '#181a2e' : (def.env === 'rally' ? '#b07840' : '#c9ccd2'),
        roughness: 0.45, metalness: def.env === 'neon' ? 0.7 : 0.55, side: THREE.DoubleSide,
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
      var COUNT = 150;
      var bMesh = new THREE.InstancedMesh(bGeo, bMat, COUNT);
      bMesh.frustumCulled = false;
      var used = 0;
      for (var bi = 0; bi < N && used < COUNT; bi += 3) {
        for (var sideB = -1; sideB <= 1 && used < COUNT; sideB += 2) {
          if (rand() < 0.18) continue;
          var sp2 = along(bi);
          var off = wallDist + 7 + rand() * 34;
          var bx = sp2.x + sp2.nx * sideB * off + (rand() - 0.5) * 8;
          var bz = sp2.z + sp2.nz * sideB * off + (rand() - 0.5) * 8;
          var bh = (night ? 14 : 10) + rand() * 44;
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
        if (o.isMesh || o.isPoints) {
          if (o.geometry && o.geometry !== undefined) { try { o.geometry.dispose(); } catch (e) {} }
        }
      });
      disposeList.forEach(function (r) { try { r.dispose(); } catch (e) {} });
    }

    return {
      def: def, group: group, samples: samples, length: length, count: N, ds: ds,
      curve: curve, physicsTrack: physicsTrack, racing: racing, grid: grid,
      terrainHeight: terrainHeight, sky: def.sky,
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

  return { DEFS: DEFS, get: get, build: build };
});
