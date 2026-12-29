/* HEROES bundle: gl3d.js + stone3d.js (concatenated, order preserved) */
/* =====================================================================
 * HEROES: RISE OF LEGENDS — HERO 3D PREVIEW (純 WebGL 경량 렌더러)
 * Three.js 없이 프리미티브(박스/구/원통/원뿔/토러스)로 영웅 7종 모델을 구성.
 * 금속/에너지/갑옷/피부 재질 차별화 · 조명 · 회전 드래그 · 장비(무기 등급) 미리보기
 * 저사양(low) 옵션 지원 · WebGL 미지원 시 2D 포스터 폴백
 * ===================================================================== */
(function (global) {
  'use strict';

  /* ---------------- 행렬 유틸 (column-major) ---------------- */
  function m4id() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function m4mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }
  function m4persp(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    const o = new Float32Array(16);
    o[0] = f / aspect; o[5] = f; o[10] = (far + near) * nf; o[11] = -1; o[14] = 2 * far * near * nf;
    return o;
  }
  function m4lookAt(eye, tgt, up) {
    const zx = eye[0] - tgt[0], zy = eye[1] - tgt[1], zz = eye[2] - tgt[2];
    let zl = Math.hypot(zx, zy, zz) || 1; const z0 = zx / zl, z1 = zy / zl, z2 = zz / zl;
    let xx = up[1] * z2 - up[2] * z1, xy = up[2] * z0 - up[0] * z2, xz = up[0] * z1 - up[1] * z0;
    const xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const yx = z1 * xz - z2 * xy, yy = z2 * xx - z0 * xz, yz = z0 * xy - z1 * xx;
    const o = new Float32Array(16);
    o[0] = xx; o[1] = yx; o[2] = z0; o[3] = 0;
    o[4] = xy; o[5] = yy; o[6] = z1; o[7] = 0;
    o[8] = xz; o[9] = yz; o[10] = z2; o[11] = 0;
    o[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    o[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    o[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
    o[15] = 1;
    return o;
  }
  function m4trans(x, y, z) { const o = m4id(); o[12] = x; o[13] = y; o[14] = z; return o; }
  function m4scale(x, y, z) { const o = m4id(); o[0] = x; o[5] = y; o[10] = z; return o; }
  function m4rotX(a) { const c = Math.cos(a), s = Math.sin(a); const o = m4id(); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o; }
  function m4rotY(a) { const c = Math.cos(a), s = Math.sin(a); const o = m4id(); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o; }
  function m4rotZ(a) { const c = Math.cos(a), s = Math.sin(a); const o = m4id(); o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o; }
  function m3normal(m) {
    // 3x3 inverse transpose (upper-left)
    const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    let det = a * A + b * B + c * C;
    if (Math.abs(det) < 1e-8) det = 1e-8;
    const id = 1 / det;
    return new Float32Array([
      A * id, B * id, C * id,
      (b * i - c * h) * -id, (a * i - c * g) * id, (a * h - b * g) * -id,
      (b * f - c * e) * id, (a * f - c * d) * -id, (a * e - b * d) * id
    ]);
  }
  function hexRGB(hex) {
    if (Array.isArray(hex)) return hex;
    let c = String(hex || '#ffffff').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    return [parseInt(c.substring(0, 2), 16) / 255, parseInt(c.substring(2, 4), 16) / 255, parseInt(c.substring(4, 6), 16) / 255];
  }

  /* ---------------- 지오메트리 ---------------- */
  function geoBox() {
    const p = [], n = [], idx = [];
    const faces = [
      [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
      [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
      [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
      [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
      [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
      [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]
    ];
    faces.forEach(function (f) {
      const base = p.length / 3;
      f[1].forEach(function (v) { p.push(v[0] * 0.5, v[1] * 0.5, v[2] * 0.5); n.push(f[0][0], f[0][1], f[0][2]); });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    return { p: new Float32Array(p), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function geoSphere(lat, lon) {
    lat = lat || 12; lon = lon || 18;
    const p = [], n = [], idx = [];
    for (let y = 0; y <= lat; y++) {
      const v = y / lat, th = v * Math.PI;
      for (let x = 0; x <= lon; x++) {
        const u = x / lon, ph = u * Math.PI * 2;
        const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
        p.push(nx, ny, nz); n.push(nx, ny, nz);
      }
    }
    for (let y = 0; y < lat; y++) {
      for (let x = 0; x < lon; x++) {
        const a = y * (lon + 1) + x, b = a + lon + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return { p: new Float32Array(p), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function geoCyl(seg, taper) {
    seg = seg || 16; taper = taper == null ? 1 : taper;
    const p = [], n = [], idx = [];
    // side
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
      p.push(cx, -0.5, cz); n.push(cx, 0.25, cz);
      p.push(cx * taper, 0.5, cz * taper); n.push(cx * taper, 0.25, cz * taper);
    }
    for (let i = 0; i < seg; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    // caps
    const addCap = function (y, r, ny) {
      const c = p.length / 3; p.push(0, y, 0); n.push(0, ny, 0);
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2;
        p.push(Math.cos(a) * r, y, Math.sin(a) * r); n.push(0, ny, 0);
      }
      for (let i = 0; i < seg; i++) {
        if (ny > 0) idx.push(c, c + 1 + i, c + 2 + i); else idx.push(c, c + 2 + i, c + 1 + i);
      }
    };
    addCap(0.5, taper, 1); addCap(-0.5, 1, -1);
    return { p: new Float32Array(p), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function geoTorus(seg, tseg, minor) {
    seg = seg || 24; tseg = tseg || 10; minor = minor == null ? 0.25 : minor;
    const p = [], n = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= tseg; j++) {
        const v = j / tseg * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
        const r = 1 + minor * cv;
        p.push(cu * r, minor * sv, su * r);
        n.push(cu * cv, sv, su * cv);
      }
    }
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j < tseg; j++) {
        const a = i * (tseg + 1) + j, b = a + tseg + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return { p: new Float32Array(p), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function geoDisc(seg) {
    seg = seg || 32;
    const p = [0, 0, 0], n = [0, 1, 0], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2;
      p.push(Math.cos(a), 0, Math.sin(a)); n.push(0, 1, 0);
    }
    for (let i = 1; i <= seg; i++) idx.push(0, i + 1, i);
    return { p: new Float32Array(p), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }

  /* ---------------- 셰이더 ---------------- */
  const VS = [
    'attribute vec3 aPos; attribute vec3 aNormal;',
    'uniform mat4 uMVP; uniform mat4 uModel; uniform mat3 uNormalM;',
    'varying vec3 vN; varying vec3 vW;',
    'void main(){ vec4 w = uModel * vec4(aPos, 1.0); vW = w.xyz; vN = uNormalM * aNormal; gl_Position = uMVP * vec4(aPos, 1.0); }'
  ].join('\n');
  const FS = [
    'precision mediump float;',
    'varying vec3 vN; varying vec3 vW;',
    'uniform vec3 uColor; uniform vec3 uEmissive; uniform float uMetal; uniform float uRough; uniform float uAlpha;',
    'uniform vec3 uL1; uniform vec3 uL1C; uniform vec3 uL2; uniform vec3 uL2C; uniform vec3 uCam; uniform vec3 uTint; uniform float uTime; uniform float uLow;',
    'void main(){',
    '  vec3 N = normalize(vN); vec3 V = normalize(uCam - vW);',
    '  vec3 col = uColor * 0.22;',
    '  vec3 L1 = normalize(uL1 - vW); float d1 = max(dot(N, L1), 0.0);',
    '  col += uColor * d1 * uL1C;',
    '  if (uLow < 0.5) {',
    '    vec3 H1 = normalize(L1 + V); float sh = mix(10.0, 80.0, 1.0 - uRough);',
    '    float s1 = pow(max(dot(N, H1), 0.0), sh) * (0.20 + uMetal * 0.95);',
    '    col += uL1C * s1;',
    '    vec3 L2 = normalize(uL2 - vW); float d2 = max(dot(N, L2), 0.0);',
    '    col += uColor * d2 * uL2C * 0.85;',
    '    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);',
    '    col += uTint * rim * (0.35 + uMetal * 0.4);',
    '  } else {',
    '    vec3 L2 = normalize(uL2 - vW); float d2 = max(dot(N, L2), 0.0);',
    '    col += uColor * d2 * uL2C * 0.6;',
    '  }',
    '  col += uEmissive * (0.82 + 0.18 * sin(uTime * 3.2));',
    '  gl_FragColor = vec4(col, uAlpha);',
    '}'
  ].join('\n');

  /* ---------------- 영웅 3D 모델 구성 ---------------- */
  // part: { m:'box'|'sph'|'cyl'|'cone'|'tor'|'disc', s:[x,y,z], p:[x,y,z], r:[rx,ry,rz], c:color, e:emissive(0..1), em:emissive color, metal:0..1, rough:0..1, a:alpha }
  function P(m, s, p, c, o) {
    o = o || {};
    return { m: m, s: s, p: p, c: c, r: o.r || [0, 0, 0], e: o.e || 0, em: o.em || c, metal: o.metal != null ? o.metal : 0.45, rough: o.rough != null ? o.rough : 0.45, a: o.a != null ? o.a : 1 };
  }

  function humanoidBase(o) {
    // o: { body, accent, dark, skin, glow, scale, bulk, headType, legColor }
    const b = o.bulk || 1, sc = o.scale || 1;
    const parts = [];
    const body = o.body, accent = o.accent, dark = o.dark || '#141a26', skin = o.skin || o.body, glow = o.glow || '#7fe3ff';
    const x = 0.17 * b;
    // 다리
    parts.push(P('cyl', [0.115 * b, 0.42 * b, 0.115 * b], [-x, 0.62, 0], o.legColor || dark, { metal: 0.5 }));
    parts.push(P('cyl', [0.115 * b, 0.42 * b, 0.115 * b], [x, 0.62, 0], o.legColor || dark, { metal: 0.5 }));
    parts.push(P('cyl', [0.10 * b, 0.36 * b, 0.10 * b], [-x, 0.26, 0], o.legColor || dark, { metal: 0.5 }));
    parts.push(P('cyl', [0.10 * b, 0.36 * b, 0.10 * b], [x, 0.26, 0], o.legColor || dark, { metal: 0.5 }));
    parts.push(P('box', [0.19 * b, 0.10, 0.32 * b], [-x, 0.05, 0.05], accent, { metal: 0.55 }));
    parts.push(P('box', [0.19 * b, 0.10, 0.32 * b], [x, 0.05, 0.05], accent, { metal: 0.55 }));
    // 골반/허리
    parts.push(P('box', [0.40 * b, 0.16, 0.24 * b], [0, 0.86, 0], accent, { metal: 0.5 }));
    parts.push(P('box', [0.44 * b, 0.06, 0.27 * b], [0, 0.95, 0], dark, { metal: 0.6 }));
    // 몸통
    parts.push(P('box', [0.46 * b, 0.44 * b, 0.28 * b], [0, 1.22, 0], body, { metal: o.bodyMetal != null ? o.bodyMetal : 0.55, rough: o.bodyRough != null ? o.bodyRough : 0.4 }));
    parts.push(P('box', [0.40 * b, 0.20, 0.31 * b], [0, 1.36, 0.01], accent, { metal: 0.65 }));
    // 어깨
    parts.push(P('sph', [0.16 * b, 0.14 * b, 0.16 * b], [-0.30 * b, 1.46, 0], accent, { metal: 0.7, rough: 0.3 }));
    parts.push(P('sph', [0.16 * b, 0.14 * b, 0.16 * b], [0.30 * b, 1.46, 0], accent, { metal: 0.7, rough: 0.3 }));
    // 팔 (아래로)
    parts.push(P('cyl', [0.095 * b, 0.32, 0.095 * b], [-0.36 * b, 1.26, 0], body, { metal: 0.5, r: [0, 0, -0.08] }));
    parts.push(P('cyl', [0.095 * b, 0.32, 0.095 * b], [0.36 * b, 1.26, 0], body, { metal: 0.5, r: [0, 0, 0.08] }));
    parts.push(P('cyl', [0.085 * b, 0.30, 0.085 * b], [-0.39 * b, 0.95, 0.02], accent, { metal: 0.6, r: [-0.15, 0, -0.05] }));
    parts.push(P('cyl', [0.085 * b, 0.30, 0.085 * b], [0.39 * b, 0.95, 0.02], accent, { metal: 0.6, r: [-0.15, 0, 0.05] }));
    // 손
    parts.push(P('sph', [0.10 * b, 0.10 * b, 0.10 * b], [-0.39 * b, 0.77, 0.06], o.glove || accent, { metal: 0.5 }));
    parts.push(P('sph', [0.10 * b, 0.10 * b, 0.10 * b], [0.39 * b, 0.77, 0.06], o.glove || accent, { metal: 0.5 }));
    // 목/머리
    parts.push(P('cyl', [0.075, 0.10, 0.075], [0, 1.56, 0], dark, { metal: 0.4 }));
    parts.push(P('sph', [0.19, 0.20, 0.19], [0, 1.76, 0], o.head || body, { metal: o.headMetal != null ? o.headMetal : 0.55, rough: 0.35 }));
    // 눈
    parts.push(P('sph', [0.035, 0.028, 0.02], [-0.07, 1.78, 0.165], glow, { e: 1, em: glow, metal: 0.1, rough: 0.2 }));
    parts.push(P('sph', [0.035, 0.028, 0.02], [0.07, 1.78, 0.165], glow, { e: 1, em: glow, metal: 0.1, rough: 0.2 }));
    return parts;
  }

  function buildModel(heroId, tier) {
    tier = tier || 0;
    const parts = [];
    const wpnHot = ['#9fd9ff', '#7fe3ff', '#ffd166', '#ff8a3d'];
    const glowW = wpnHot[Math.min(3, tier)];
    if (heroId === 'mymanman') {
      parts.push.apply(parts, humanoidBase({ body: '#d32f2f', accent: '#f5b942', dark: '#5a1010', glow: '#7ff0ff', bodyMetal: 0.75, bodyRough: 0.25 }));
      // 아크 리액터
      parts.push(P('sph', [0.09, 0.09, 0.05], [0, 1.31, 0.155], '#5fe6ff', { e: 1, em: '#5fe6ff', metal: 0.1 }));
      parts.push(P('tor', [0.10, 0.10, 0.10], [0, 1.31, 0.15], '#f5b942', { r: [Math.PI / 2, 0, 0], metal: 0.9, rough: 0.2 }));
      // 헬멧 마스크
      parts.push(P('box', [0.26, 0.10, 0.08], [0, 1.72, 0.15], '#f5b942', { metal: 0.9, rough: 0.25 }));
      parts.push(P('box', [0.10, 0.03, 0.02], [0, 1.80, 0.185], '#7ff0ff', { e: 1, em: '#7ff0ff' }));
      // 어깨 포드
      parts.push(P('box', [0.14, 0.22, 0.14], [-0.36, 1.40, -0.10], '#7a1616', { metal: 0.7 }));
      parts.push(P('box', [0.14, 0.22, 0.14], [0.36, 1.40, -0.10], '#7a1616', { metal: 0.7 }));
      // 리펄서 글러브
      parts.push(P('sph', [0.075, 0.075, 0.075], [-0.40, 0.76, 0.08], '#5fe6ff', { e: 1, em: '#5fe6ff' }));
      parts.push(P('sph', [0.075, 0.075, 0.075], [0.40, 0.76, 0.08], '#5fe6ff', { e: 1, em: '#5fe6ff' }));
      // 추진 부츠 불꽃
      parts.push(P('cone', [0.07, 0.20, 0.07], [-0.17, -0.05, 0.02], '#7ff0ff', { e: 0.9, em: '#7ff0ff', r: [Math.PI, 0, 0] }));
      parts.push(P('cone', [0.07, 0.20, 0.07], [0.17, -0.05, 0.02], '#7ff0ff', { e: 0.9, em: '#7ff0ff', r: [Math.PI, 0, 0] }));
    } else if (heroId === 'captain') {
      parts.push.apply(parts, humanoidBase({ body: '#1e56d6', accent: '#e53935', dark: '#0f2350', glow: '#dbe9ff', bodyMetal: 0.55 }));
      // 가슴 별(다이아)
      parts.push(P('box', [0.14, 0.14, 0.03], [0, 1.32, 0.16], '#ffffff', { r: [0, 0, Math.PI / 4], metal: 0.6 }));
      // 헬멧 윙
      parts.push(P('cone', [0.06, 0.16, 0.03], [-0.17, 1.86, 0.02], '#dbe9ff', { r: [0, 0, 0.6], metal: 0.6 }));
      parts.push(P('cone', [0.06, 0.16, 0.03], [0.17, 1.86, 0.02], '#dbe9ff', { r: [0, 0, -0.6], metal: 0.6 }));
      // 방패
      parts.push(P('cyl', [0.34, 0.035, 0.34], [-0.46, 0.98, 0.14], '#e53935', { r: [Math.PI / 2, 0, 0], metal: 0.7, rough: 0.3 }));
      parts.push(P('cyl', [0.26, 0.04, 0.26], [-0.46, 0.98, 0.155], '#f5f7fb', { r: [Math.PI / 2, 0, 0], metal: 0.6 }));
      parts.push(P('cyl', [0.17, 0.045, 0.17], [-0.46, 0.98, 0.17], '#1e56d6', { r: [Math.PI / 2, 0, 0], metal: 0.7 }));
      parts.push(P('box', [0.10, 0.10, 0.03], [-0.46, 0.98, 0.19], '#ffffff', { r: [0, 0, Math.PI / 4] }));
    } else if (heroId === 'thor') {
      parts.push.apply(parts, humanoidBase({ body: '#8a97ab', accent: '#c9d6e6', dark: '#2b3446', glow: '#bfefff', bodyMetal: 0.9, bodyRough: 0.22 }));
      // 망토
      parts.push(P('box', [0.52, 0.98, 0.04], [0, 1.02, -0.19], '#b71c1c', { metal: 0.15, rough: 0.8, r: [0.14, 0, 0] }));
      // 헬멧 윙
      parts.push(P('cone', [0.07, 0.20, 0.04], [-0.16, 1.90, 0.02], '#e6eefb', { r: [0, 0, 0.55], metal: 0.8 }));
      parts.push(P('cone', [0.07, 0.20, 0.04], [0.16, 1.90, 0.02], '#e6eefb', { r: [0, 0, -0.55], metal: 0.8 }));
      // 수염
      parts.push(P('cone', [0.11, 0.16, 0.08], [0, 1.62, 0.13], '#e2b24a', { r: [Math.PI, 0, 0], metal: 0.4 }));
      // 묠니르
      parts.push(P('cyl', [0.035, 0.52, 0.035], [0.50, 0.86, 0.10], '#6b4423', { r: [0, 0, 0.55], metal: 0.2, rough: 0.8 }));
      parts.push(P('box', [0.30, 0.18, 0.18], [0.64, 1.08, 0.10], '#cfd9e8', { r: [0, 0, 0.55], metal: 0.95, rough: 0.15 }));
      parts.push(P('box', [0.31, 0.05, 0.19], [0.64, 1.08, 0.10], '#7fdcff', { r: [0, 0, 0.55], e: 0.9, em: '#7fdcff' }));
    } else if (heroId === 'hulkman') {
      const b = humanoidBase({ body: '#2e9e4f', accent: '#5c2e91', dark: '#2f7d3f', head: '#2e9e4f', skin: '#2e9e4f', glow: '#d9ff9c', bulk: 1.32, scale: 1.04, bodyMetal: 0.2, bodyRough: 0.65, glove: '#2e9e4f', legColor: '#5c2e91', headMetal: 0.15 });
      parts.push.apply(parts, b);
      // 거대 흉근/삼각근
      parts.push(P('sph', [0.20, 0.16, 0.16], [-0.16, 1.34, 0.10], '#34b45a', { metal: 0.15, rough: 0.65 }));
      parts.push(P('sph', [0.20, 0.16, 0.16], [0.16, 1.34, 0.10], '#34b45a', { metal: 0.15, rough: 0.65 }));
      parts.push(P('sph', [0.24, 0.22, 0.22], [-0.46, 1.44, 0], '#34b45a', { metal: 0.15, rough: 0.65 }));
      parts.push(P('sph', [0.24, 0.22, 0.22], [0.46, 1.44, 0], '#34b45a', { metal: 0.15, rough: 0.65 }));
      // 거대한 팔뚝/주먹
      parts.push(P('cyl', [0.15, 0.42, 0.15], [-0.56, 1.16, 0], '#2e9e4f', { metal: 0.15, rough: 0.65, r: [0, 0, -0.16] }));
      parts.push(P('cyl', [0.15, 0.42, 0.15], [0.56, 1.16, 0], '#2e9e4f', { metal: 0.15, rough: 0.65, r: [0, 0, 0.16] }));
      parts.push(P('sph', [0.17, 0.17, 0.17], [-0.60, 0.86, 0.08], '#34b45a', { metal: 0.15, rough: 0.65 }));
      parts.push(P('sph', [0.17, 0.17, 0.17], [0.60, 0.86, 0.08], '#34b45a', { metal: 0.15, rough: 0.65 }));
      // 찢어진 바지
      parts.push(P('box', [0.56, 0.24, 0.36], [0, 0.88, 0], '#5c2e91', { metal: 0.15, rough: 0.8 }));
      // 머리카락
      parts.push(P('sph', [0.20, 0.13, 0.20], [0, 1.90, -0.01], '#16181d', { metal: 0.1, rough: 0.9 }));
      // 분노 오라용 눈썹
      parts.push(P('box', [0.22, 0.03, 0.03], [0, 1.82, 0.17], '#16181d', { r: [0, 0, 0] }));
    } else if (heroId === 'doctorstrange') {
      parts.push.apply(parts, humanoidBase({ body: '#1e3a66', accent: '#c9a227', dark: '#101c33', glow: '#ffd166', head: '#1e3a66', bodyMetal: 0.32, bodyRough: 0.55, glove: '#c9a227' }));
      // 붉은 마법 망토 + 높은 깃
      parts.push(P('box', [0.62, 1.06, 0.045], [0, 1.04, -0.19], '#b71c1c', { r: [0.14, 0, 0], metal: 0.2, rough: 0.72 }));
      parts.push(P('box', [0.70, 0.42, 0.05], [0, 0.66, -0.26], '#8f1414', { r: [0.3, 0, 0], metal: 0.2, rough: 0.75 }));
      parts.push(P('cone', [0.14, 0.30, 0.09], [-0.2, 1.80, -0.04], '#b71c1c', { r: [0, 0, 0.38], metal: 0.2, rough: 0.7 }));
      parts.push(P('cone', [0.14, 0.30, 0.09], [0.2, 1.80, -0.04], '#b71c1c', { r: [0, 0, -0.38], metal: 0.2, rough: 0.7 }));
      // 벨트 + 아가모토의 눈
      parts.push(P('box', [0.44, 0.08, 0.06], [0, 1.10, 0.15], '#c9a227', { metal: 0.65 }));
      parts.push(P('tor', [0.2, 0.2, 0.2], [0, 1.34, 0.17], '#ff9a3d', { r: [Math.PI / 2, 0, 0], e: 0.9, em: '#ff9a3d' }));
      parts.push(P('sph', [0.08, 0.08, 0.04], [0, 1.34, 0.19], '#3dff9a', { e: 1, em: '#3dff9a' }));
      // 머리카락 + 백발 관자 + 염소 수염
      parts.push(P('sph', [0.2, 0.13, 0.19], [0, 1.92, -0.01], '#1d1612', { metal: 0.1, rough: 0.9 }));
      parts.push(P('box', [0.04, 0.12, 0.14], [-0.17, 1.76, 0.05], '#c9c9c9', { metal: 0.1, rough: 0.8 }));
      parts.push(P('box', [0.04, 0.12, 0.14], [0.17, 1.76, 0.05], '#c9c9c9', { metal: 0.1, rough: 0.8 }));
      parts.push(P('cone', [0.07, 0.12, 0.05], [0, 1.58, 0.14], '#1d1612', { r: [Math.PI, 0, 0], metal: 0.1, rough: 0.9 }));
      // 양손 오렌지색 회전 마법진 예고 링
      parts.push(P('tor', [0.3, 0.3, 0.3], [-0.42, 1.16, 0.2], '#ff9a3d', { r: [Math.PI / 2, 0, 0], e: 0.9, em: '#ff9a3d' }));
      parts.push(P('tor', [0.3, 0.3, 0.3], [0.42, 1.16, 0.2], '#ff9a3d', { r: [Math.PI / 2, 0, 0], e: 0.9, em: '#ff9a3d' }));
      // 발밑 부양 마법진 링
      parts.push(P('tor', [0.5, 0.5, 0.5], [0, 0.46, 0], '#ff9a3d', { r: [Math.PI / 2, 0, 0], e: 0.7, em: '#ff9a3d', a: 0.75 }));
    } else if (heroId === 'visionx') {
      parts.push.apply(parts, humanoidBase({ body: '#0e8f8f', accent: '#b91c5c', dark: '#0a3b3f', glow: '#eaffff', head: '#10a3a3', bodyMetal: 0.65, bodyRough: 0.3, glove: '#eaffff' }));
      // 망토
      parts.push(P('box', [0.50, 1.02, 0.035], [0, 1.05, -0.18], '#b91c5c', { r: [0.12, 0, 0], metal: 0.2, rough: 0.7 }));
      parts.push(P('box', [0.34, 0.46, 0.04], [0, 1.34, -0.15], '#eab308', { metal: 0.5 }));
      // 가슴 다이아몬드
      parts.push(P('box', [0.14, 0.14, 0.04], [0, 1.34, 0.15], '#7df9ff', { r: [0, 0, Math.PI / 4], e: 1, em: '#7df9ff', metal: 0.2 }));
      // 머리 장식
      parts.push(P('cone', [0.06, 0.16, 0.05], [0, 2.00, 0.04], '#eab308', { metal: 0.7 }));
      // 에너지 손
      parts.push(P('sph', [0.085, 0.085, 0.085], [-0.40, 0.76, 0.10], '#7df9ff', { e: 1, em: '#7df9ff', metal: 0.1 }));
      parts.push(P('sph', [0.085, 0.085, 0.085], [0.40, 0.76, 0.10], '#7df9ff', { e: 1, em: '#7df9ff', metal: 0.1 }));
      // 부양 링
      parts.push(P('tor', [0.44, 0.44, 0.44], [0, 0.52, 0], '#7df9ff', { r: [Math.PI / 2, 0, 0], e: 0.7, em: '#7df9ff', a: 0.75 }));
    } else if (heroId === 'irondoom') {
      parts.push.apply(parts, humanoidBase({ body: '#1f6f4a', accent: '#6d28d9', dark: '#0d2c22', glow: '#b8ffd6', head: '#1a5b3d', bodyMetal: 0.85, bodyRough: 0.22, glove: '#6d28d9' }));
      // 망토
      parts.push(P('box', [0.56, 1.06, 0.04], [0, 1.04, -0.19], '#3b1a7a', { r: [0.13, 0, 0], metal: 0.35, rough: 0.55 }));
      // 두건/후드
      parts.push(P('sph', [0.24, 0.24, 0.23], [0, 1.78, -0.02], '#1a5b3d', { metal: 0.8, rough: 0.25 }));
      // 강철 마스크
      parts.push(P('box', [0.26, 0.20, 0.08], [0, 1.74, 0.15], '#9aa8b8', { metal: 0.95, rough: 0.18 }));
      parts.push(P('box', [0.06, 0.03, 0.02], [-0.07, 1.79, 0.195], '#7dffb0', { e: 1, em: '#7dffb0' }));
      parts.push(P('box', [0.06, 0.03, 0.02], [0.07, 1.79, 0.195], '#7dffb0', { e: 1, em: '#7dffb0' }));
      parts.push(P('box', [0.10, 0.02, 0.02], [0, 1.68, 0.195], '#3a4a3f', { metal: 0.8 }));
      // 왕관 뿔
      parts.push(P('cone', [0.045, 0.16, 0.045], [-0.14, 1.99, 0.02], '#c9d6e6', { r: [0, 0, 0.3], metal: 0.95 }));
      parts.push(P('cone', [0.045, 0.18, 0.045], [0, 2.02, 0.02], '#c9d6e6', { metal: 0.95 }));
      parts.push(P('cone', [0.045, 0.16, 0.045], [0.14, 1.99, 0.02], '#c9d6e6', { r: [0, 0, -0.3], metal: 0.95 }));
      // 거대 어깨 갑판
      parts.push(P('box', [0.24, 0.16, 0.24], [-0.36, 1.50, 0], '#1a5b3d', { metal: 0.9, rough: 0.2 }));
      parts.push(P('box', [0.24, 0.16, 0.24], [0.36, 1.50, 0], '#1a5b3d', { metal: 0.9, rough: 0.2 }));
      parts.push(P('box', [0.05, 0.12, 0.05], [-0.40, 1.62, 0], '#7dffb0', { e: 0.9, em: '#7dffb0' }));
      parts.push(P('box', [0.05, 0.12, 0.05], [0.40, 1.62, 0], '#7dffb0', { e: 0.9, em: '#7dffb0' }));
      // 가슴 코어
      parts.push(P('sph', [0.085, 0.085, 0.05], [0, 1.34, 0.155], '#7dffb0', { e: 1, em: '#7dffb0', metal: 0.1 }));
      // 마력 지팡이
      parts.push(P('cyl', [0.035, 0.96, 0.035], [0.52, 1.00, 0.08], '#2a3344', { metal: 0.85, rough: 0.25 }));
      parts.push(P('sph', [0.11, 0.11, 0.11], [0.52, 1.54, 0.08], '#7dffb0', { e: 1, em: '#7dffb0', metal: 0.2 }));
      parts.push(P('tor', [0.15, 0.15, 0.15], [0.52, 1.54, 0.08], '#c9d6e6', { r: [Math.PI / 2, 0, 0], metal: 0.95 }));
    }

    // 무기 등급 장식 (전설/신화: 후광 링 · 글러브/무기 발광 증폭)
    if (tier >= 1) {
      // 무기 발광 링
      parts.push(P('tor', [0.24 + tier * 0.05, 0.24 + tier * 0.05, 0.24 + tier * 0.05], [0.0, 1.30, 0.0], glowW, { r: [Math.PI / 2, 0, 0], e: 0.9 * (0.4 + tier * 0.2), em: glowW, metal: 0.3, a: 0.85 }));
    }
    if (tier >= 2) {
      parts.push(P('tor', [0.52, 0.10, 0.52], [0, 1.42, 0], glowW, { e: 0.9, em: glowW, a: 0.9 }));
      parts.push(P('sph', [0.07, 0.07, 0.07], [-0.24, 1.66, 0.02], glowW, { e: 1, em: glowW }));
      parts.push(P('sph', [0.07, 0.07, 0.07], [0.24, 1.66, 0.02], glowW, { e: 1, em: glowW }));
    }
    if (tier >= 3) {
      // 신화: 회전 오브
      parts.push(P('sph', [0.09, 0.09, 0.09], [0.0, 2.30, 0.0], '#ffd166', { e: 1, em: '#ffd166' }));
      parts.push(P('tor', [0.30, 0.30, 0.30], [0, 2.30, 0], '#ff8a3d', { r: [0.5, 0, 0.4], e: 0.9, em: '#ff8a3d' }));
    }
    return parts;
  }

  /* ---------------- 렌더러 ---------------- */
  function createRenderer(canvas) {
    let gl = null;
    try { gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (!gl) return null;

    function compile(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { return null; }
      return s;
    }
    const vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    const loc = {
      aPos: gl.getAttribLocation(prog, 'aPos'), aNormal: gl.getAttribLocation(prog, 'aNormal'),
      uMVP: gl.getUniformLocation(prog, 'uMVP'), uModel: gl.getUniformLocation(prog, 'uModel'), uNormalM: gl.getUniformLocation(prog, 'uNormalM'),
      uColor: gl.getUniformLocation(prog, 'uColor'), uEmissive: gl.getUniformLocation(prog, 'uEmissive'), uMetal: gl.getUniformLocation(prog, 'uMetal'),
      uRough: gl.getUniformLocation(prog, 'uRough'), uAlpha: gl.getUniformLocation(prog, 'uAlpha'),
      uL1: gl.getUniformLocation(prog, 'uL1'), uL1C: gl.getUniformLocation(prog, 'uL1C'), uL2: gl.getUniformLocation(prog, 'uL2'), uL2C: gl.getUniformLocation(prog, 'uL2C'),
      uCam: gl.getUniformLocation(prog, 'uCam'), uTint: gl.getUniformLocation(prog, 'uTint'), uTime: gl.getUniformLocation(prog, 'uTime'), uLow: gl.getUniformLocation(prog, 'uLow')
    };

    const meshes = {};
    function mesh(name, geo) {
      const bufs = { p: gl.createBuffer(), n: gl.createBuffer(), i: gl.createBuffer(), count: geo.idx.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs.p); gl.bufferData(gl.ARRAY_BUFFER, geo.p, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs.n); gl.bufferData(gl.ARRAY_BUFFER, geo.n, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
      meshes[name] = bufs;
      return bufs;
    }
    mesh('box', geoBox());
    mesh('sph', geoSphere(12, 18));
    mesh('cyl', geoCyl(16, 1));
    mesh('cone', geoCyl(14, 0.02));
    mesh('tor', geoTorus(26, 10, 0.25));
    mesh('disc', geoDisc(36));

    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.clearColor(0, 0, 0, 0);

    function drawMesh(name, modelMat, mvp, part, tint, t, low) {
      const m = meshes[name];
      if (!m) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.n); gl.enableVertexAttribArray(loc.aNormal); gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      gl.uniformMatrix4fv(loc.uMVP, false, mvp);
      gl.uniformMatrix4fv(loc.uModel, false, modelMat);
      gl.uniformMatrix3fv(loc.uNormalM, false, m3normal(modelMat));
      const c = hexRGB(part.c);
      gl.uniform3f(loc.uColor, c[0], c[1], c[2]);
      const em = hexRGB(part.em || part.c);
      const e = part.e || 0;
      gl.uniform3f(loc.uEmissive, em[0] * e, em[1] * e, em[2] * e);
      gl.uniform1f(loc.uMetal, part.metal != null ? part.metal : 0.4);
      gl.uniform1f(loc.uRough, part.rough != null ? part.rough : 0.5);
      gl.uniform1f(loc.uAlpha, part.a != null ? part.a : 1);
      gl.uniform1f(loc.uTime, t);
      gl.uniform1f(loc.uLow, low ? 1 : 0);
      gl.uniform3f(loc.uTint, tint[0], tint[1], tint[2]);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }

    function drawPart(part, base, viewProj, cam, lights, tint, t, low) {
      const m = part.m;
      const pr = part.r || [0, 0, 0];
      let mm = m4trans(part.p[0], part.p[1], part.p[2]);
      if (pr[0]) mm = m4mul(mm, m4rotX(pr[0]));
      if (pr[1]) mm = m4mul(mm, m4rotY(pr[1]));
      if (pr[2]) mm = m4mul(mm, m4rotZ(pr[2]));
      mm = m4mul(mm, m4scale(part.s[0], part.s[1], part.s[2]));
      const world = m4mul(base, mm);
      const mvp = m4mul(viewProj, world);
      const alpha = part.a != null && part.a < 1;
      if (alpha) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      drawMesh(m, world, mvp, part, tint, t, low);
      if (alpha) { gl.disable(gl.BLEND); gl.depthMask(true); }
    }

    return { gl: gl, prog: prog, loc: loc, drawPart: drawPart, drawMesh: drawMesh };
  }

  /* ---------------- 컨트롤러 ---------------- */
  function mount(canvas, opts) {
    opts = opts || {};
    // v3: Three.js PBR 관절 리그 미리보기(우선) — 실패 시 기존 자체 WebGL 렌더러로 폴백
    if (global.THREE && global.Hero3D && global.Hero3D.mountPreview) {
      try {
        const p3 = global.Hero3D.mountPreview(canvas, opts);
        if (p3) return p3;
      } catch (e) { /* 폴백 */ }
    }
    const ctl = {
      canvas: canvas, heroId: opts.heroId || 'mymanman', tier: opts.tier || 0, quality: opts.quality || 'high',
      spin: -0.35, autoSpin: true, vel: 0, dragging: false, lastX: 0, time: 0, active: false, raf: null, webgl: false,
      dprCap: 2, lastTs: 0
    };
    const R = createRenderer(canvas);
    if (!R) {
      // 2D 포스터 폴백
      ctl.webgl = false;
      ctl.setHero = function (id, tier) { ctl.heroId = id; ctl.tier = tier || 0; const cfg0 = (global.GAME_DATA && global.GAME_DATA.HEROES_DB && global.GAME_DATA.HEROES_DB[id]) || {}; posterLoaded = false; if (cfg0.art) posterImg.src = cfg0.art; drawPoster(); };
      ctl.setQuality = function () {};
      ctl.resetView = function () {};
      ctl.start = function () { drawPoster(); };
      ctl.stop = function () {};
      ctl.resize = function () { drawPoster(); };
      ctl.dispose = function () {};

      // [v3.2] 2D 포스터 폴백 — 초상화(아트) 또는 이니셜 엠블럼 + 상단 캡션(하단 라벨과 겹침 없음)
      const posterImg = new Image();
      let posterLoaded = false;
      posterImg.onload = function () { posterLoaded = true; try { drawPoster(); } catch (e) {} };
      function drawPoster() {
        const ctx = canvas.getContext('2d'); if (!ctx) return;
        const W = Math.max(120, canvas.clientWidth || 320), H = Math.max(120, canvas.clientHeight || 320);
        if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
        ctx.clearRect(0, 0, W, H);
        const cfg = (global.GAME_DATA && global.GAME_DATA.HEROES_DB && global.GAME_DATA.HEROES_DB[ctl.heroId]) || {};
        const col = cfg.color || ({ mymanman: '#e53935', captain: '#1e56d6', thor: '#8fa6c4', hulkman: '#2e9e4f', doctorstrange: '#ff9a3d', visionx: '#0ea5a5', irondoom: '#1f6f4a' })[ctl.heroId] || '#3b82f6';
        const glow = cfg.glow || '#9fe8ff';
        const g = ctx.createRadialGradient(W / 2, H * 0.46, 10, W / 2, H * 0.46, Math.max(W, H) * 0.62);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(5,8,15,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        if (cfg.art && posterLoaded && posterImg.naturalWidth) {
          const sc = Math.max(W / posterImg.naturalWidth, H / posterImg.naturalHeight);
          const dw = posterImg.naturalWidth * sc, dh = posterImg.naturalHeight * sc;
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
          ctx.globalAlpha = 0.92;
          ctx.drawImage(posterImg, (W - dw) / 2, Math.max(-H * 0.06, (H - dh) * 0.2), dw, dh);
          ctx.restore();
          const fade = ctx.createLinearGradient(0, H * 0.55, 0, H);
          fade.addColorStop(0, 'rgba(5,8,18,0)'); fade.addColorStop(1, 'rgba(5,8,18,0.86)');
          ctx.fillStyle = fade; ctx.fillRect(0, H * 0.5, W, H * 0.5);
        } else {
          const r = Math.min(W, H) * 0.2;
          ctx.save();
          ctx.beginPath(); ctx.arc(W / 2, H * 0.46, r * 1.28, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(6,12,24,0.6)'; ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = glow; ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = '900 ' + Math.round(r * 1.12) + 'px "Black Han Sans", Pretendard, sans-serif';
          ctx.shadowColor = glow; ctx.shadowBlur = 26;
          ctx.fillText(String(cfg.name || '?').slice(0, 1), W / 2, H * 0.46 + 4);
          ctx.restore();
          ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
          ctx.font = '700 12px Pretendard, sans-serif';
          const sub2 = (cfg.title || cfg.role || '') + (cfg.element ? ' · ' + cfg.element : '');
          if (sub2) ctx.fillText(sub2, W / 2, H * 0.46 + r * 1.28 + 24);
        }
        // 상단 중앙 캡션 — 하단 라벨(숨김)·네임플레이트와 겹치지 않는다
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.font = '700 12px Pretendard, sans-serif';
        const cap = '2D 미리보기 (WebGL 미지원 기기)';
        const tw = ctx.measureText(cap).width + 20;
        ctx.fillStyle = 'rgba(4,10,22,0.72)';
        const cx0 = Math.max(4, W / 2 - tw / 2), cy0 = 42;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx0, cy0, tw, 22, 11); else ctx.rect(cx0, cy0, tw, 22); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText(cap, W / 2, cy0 + 15);
      }
      return ctl;
    }
    ctl.webgl = true;
    const gl = R.gl;
    let parts = buildModel(ctl.heroId, ctl.tier);
    let tint = [0.5, 0.9, 1.0];

    function refresh() {
      parts = buildModel(ctl.heroId, ctl.tier);
      const cfg = (global.GAME_DATA && global.GAME_DATA.HEROES_DB[ctl.heroId]) || {};
      tint = hexRGB(cfg.glow || '#7fe3ff');
      ctl.spin = -0.35; ctl.vel = 0;
    }

    ctl.resize = function () {
      const W = Math.max(120, canvas.clientWidth || opts.width || 320);
      const H = Math.max(120, canvas.clientHeight || opts.height || 320);
      const q = ctl.quality;
      const dpr = Math.min(global.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      ctl._W = W; ctl._H = H;
    };

    ctl.render = function (ts) {
      if (!ctl._W) ctl.resize();
      const W = ctl._W, H = ctl._H;
      if (!W || !H) return;
      const t = ctl.time;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const aspect = W / H;
      const low = ctl.quality === 'low';
      const dist = aspect < 0.9 ? 4.6 : 3.65;
      const cam = [0, 1.45, dist];
      const proj = m4persp(42 * Math.PI / 180, aspect, 0.1, 60);
      const view = m4lookAt(cam, [0, 1.08, 0], [0, 1, 0]);
      const vp = m4mul(proj, view);

      // 유니폼 공통
      gl.useProgram(R.prog);
      gl.uniform3f(R.loc.uL1, 2.4, 4.2, 3.0);
      gl.uniform3f(R.loc.uL1C, 1.0, 0.96, 0.88);
      gl.uniform3f(R.loc.uL2, -3.2, 2.2, 1.2);
      gl.uniform3f(R.loc.uL2C, 0.35 + tint[0] * 0.5, 0.35 + tint[1] * 0.5, 0.45 + tint[2] * 0.5);
      gl.uniform3f(R.loc.uCam, cam[0], cam[1], cam[2]);

      // 플랫폼
      const plat = m4mul(m4trans(0, 0, 0), m4scale(1.35, 0.06, 1.35));
      R.drawPart({ m: 'disc', s: [1, 1, 1], p: [0, 0, 0], c: '#0c1526', metal: 0.2, rough: 0.8 }, plat, vp, cam, null, tint, t, low);
      R.drawPart({ m: 'disc', s: [1, 1, 1], p: [0, 0, 0], c: '#111f3a', metal: 0.3, rough: 0.7 }, m4mul(m4trans(0, 0.01, 0), m4scale(1.1, 0.05, 1.1)), vp, cam, null, tint, t, low);
      const ring = m4mul(m4trans(0, 0.05, 0), m4scale(1.18, 0.32, 1.18));
      R.drawPart({ m: 'tor', s: [1, 1, 1], p: [0, 0, 0], c: tint, e: 0.85, em: tint, metal: 0.5, a: 0.95 }, ring, vp, cam, null, tint, t, low);
      // 그림자
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      R.drawPart({ m: 'disc', s: [1, 1, 1], p: [0, 0, 0], c: '#000000', metal: 0, rough: 1, a: 0.42 }, m4mul(m4trans(0, 0.085, 0), m4scale(0.55, 0.03, 0.55)), vp, cam, null, tint, t, low);
      gl.disable(gl.BLEND);

      // 영웅 모델
      const floatY = ctl.heroId === 'visionx' ? 0.14 + Math.sin(t * 1.8) * 0.03 : 0.06 + Math.sin(t * 1.6) * 0.015;
      const base = m4mul(m4trans(0, floatY, 0), m4mul(m4rotY(ctl.spin), m4scale(1.02, 1.02, 1.02)));
      for (let i = 0; i < parts.length; i++) R.drawPart(parts[i], base, vp, cam, null, tint, t, low);
    };

    function loop(ts) {
      if (!ctl.active) { ctl.raf = null; return; }
      ctl.raf = requestAnimationFrame(loop);
      if (!ctl.lastTs) ctl.lastTs = ts;
      let dt = (ts - ctl.lastTs) / 1000; ctl.lastTs = ts;
      if (dt > 0.06) dt = 0.06;
      ctl.time += dt;
      if (ctl.dragging) { ctl.spin += ctl.vel; ctl.vel *= 0.8; }
      else {
        if (Math.abs(ctl.vel) > 0.0008) { ctl.spin += ctl.vel; ctl.vel *= 0.94; }
        else if (ctl.autoSpin) ctl.spin += dt * 0.55;
      }
      ctl.render(ts);
    }

    ctl.start = function () {
      if (ctl.active) return;
      ctl.active = true; ctl.lastTs = 0;
      ctl.resize();
      if (!ctl.raf) ctl.raf = requestAnimationFrame(loop);
    };
    ctl.stop = function () { ctl.active = false; if (ctl.raf) { cancelAnimationFrame(ctl.raf); ctl.raf = null; } };
    ctl.setHero = function (id, tier) {
      ctl.heroId = id; ctl.tier = tier || 0; refresh();
      if (ctl.active) ctl.render();
    };
    ctl.setQuality = function (q) { ctl.quality = q || 'high'; ctl.resize(); };
    ctl.resetView = function () { ctl.spin = -0.35; ctl.vel = 0; };

    // 포인터 회전
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', function (ev) {
      if (!ctl.active) ctl.start();
      ctl.dragging = true; ctl.lastX = ev.clientX; ctl.vel = 0;
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      ev.stopPropagation();
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!ctl.dragging) return;
      const dx = ev.clientX - ctl.lastX; ctl.lastX = ev.clientX;
      ctl.vel = dx * 0.012;
      ctl.spin += ctl.vel;
      ev.preventDefault();
    });
    function endDrag() { ctl.dragging = false; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    refresh();
    return ctl;
  }

  global.HeroGL = { mount: mount, buildModel: buildModel };
})(window);

;
/* =====================================================================
 * HEROES 3D — INFINITY STONE 3D ACQUISITION (GLB gem + GSAP choreography)
 *  - Loads assets/models/stone_<id>.glb via GLBModels/GLTFLoader
 *  - rise → absorb → notify phases animated with GSAP (scale / spin / fly-to-hero)
 *  - Graceful fallback: no WebGL / model fail → returns false, CSS orb cutscene stays
 * ===================================================================== */
(function (global) {
  'use strict';
  const T = global.THREE;
  const S = {
    canvas: null, renderer: null, scene: null, camera: null, group: null, core: null, ring: null,
    ready: false, failed: false, active: false, raf: null, lastTs: 0, time: 0,
    currentSid: '', phase: '', tl: null, spinTl: null, colors: { color: '#a855f7', glow: '#e9d5ff' },
    stats: { show: 0, phases: 0, gsapTweens: 0, modelLoaded: 0, fallback: 0, errors: [], lastSid: '' }
  };

  const BASE = 0.62; // 모델 표시 배율 — 늘 260px 스테이지 안에 여유 있게 들어오도록
  function cutEl() { return document.getElementById('stone-cut'); }
  function stoneInfo(sid) {
    try { const D = global.GAME_DATA; return (D && D.INFINITY && D.INFINITY.STONES && D.INFINITY.STONES[sid]) || null; } catch (e) { return null; }
  }

  function init(canvas) {
    if (S.renderer) return true;
    if (S.failed) return false;
    if (!T) { S.failed = true; return false; }
    canvas = canvas || document.getElementById('sc-3d-canvas');
    if (!canvas) { S.failed = true; return false; }
    // probe WebGL before constructing renderer (avoid console errors on unsupported devices)
    try {
      const probe = document.createElement('canvas');
      const g = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
      /* [v7.14] probe 컨텍스트 즉시 반납 */
      if (g) { try { const lx = g.getExtension('WEBGL_lose_context'); if (lx) lx.loseContext(); } catch (e0) {} }
      if (!g) { S.failed = true; S.stats.fallback++; return false; }
    } catch (e) { S.failed = true; S.stats.fallback++; return false; }
    try {
      S.renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
      S.renderer.setClearColor(0x000000, 0);
      if ('outputColorSpace' in S.renderer) S.renderer.outputColorSpace = T.SRGBColorSpace;
      S.renderer.toneMapping = T.ACESFilmicToneMapping;
      S.renderer.toneMappingExposure = 1.25;
      S.canvas = canvas;
      S.scene = new T.Scene();
      S.camera = new T.PerspectiveCamera(38, 1, 0.1, 40);
      S.camera.position.set(0, 0.15, 3.4);
      S.camera.lookAt(0, 0.02, 0);
      S.ambient = new T.AmbientLight(0xffffff, 0.75); S.scene.add(S.ambient);
      S.key = new T.PointLight(0xffffff, 26, 12, 2); S.key.position.set(1.8, 2.0, 3.2); S.scene.add(S.key);
      S.rim = new T.PointLight(0xa855f7, 20, 10, 2); S.rim.position.set(-2.0, -0.8, -1.6); S.scene.add(S.rim);
      S.group = new T.Group(); S.scene.add(S.group);
      S.ready = true;

      // WebGL context loss → hide 3D and let the CSS orb cutscene take over (no freeze)
      canvas.addEventListener('webglcontextlost', function (ev) {
        try { ev.preventDefault(); } catch (e) {}
        S.failed = true; S.ready = false;
        try { if (S.raf) cancelAnimationFrame(S.raf); } catch (e) {}
        S.raf = null; S.active = false;
        const cut = cutEl(); if (cut) cut.classList.remove('use3d');
        S.stats.fallback++;
      }, false);
      canvas.addEventListener('webglcontextrestored', function () { S.failed = false; S.ready = false; }, false);

      onResize();
      window.addEventListener('resize', onResize);
      return true;
    } catch (e) {
      S.failed = true; S.stats.fallback++;
      if (S.stats.errors.length < 8) S.stats.errors.push('init: ' + String(e && e.message || e));
      return false;
    }
  }

  function onResize() {
    if (!S.renderer || !S.canvas) return;
    const W = Math.max(80, S.canvas.clientWidth || 260);
    const H = Math.max(80, S.canvas.clientHeight || 260);
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    try {
      S.renderer.setPixelRatio(dpr);
      S.renderer.setSize(W, H, false);
      S.camera.aspect = W / H; S.camera.updateProjectionMatrix();
      S.cssW = W; S.cssH = H;
    } catch (e) {}
  }

  function setColors(sid) {
    const info = stoneInfo(sid);
    const c = (info && info.color) || '#a855f7';
    const g = (info && info.glow) || '#e9d5ff';
    S.colors = { color: c, glow: g };
    if (S.rim) { try { S.rim.color.set(c); } catch (e) {} }
    if (S.key) { try { S.key.color.set(g); } catch (e) {} }
  }

  function buildStoneModel(sid) {
    if (S.group) {
      while (S.group.children.length) { const c = S.group.children.pop(); S.group.remove(c); }
    }
    S.tl && S.tl.kill(); S.tl = null;
    if (S.spinTl) { S.spinTl.kill(); S.spinTl = null; }
    const cloned = global.GLBModels ? global.GLBModels.clone('stone', sid) : null;
    if (cloned) {
      cloned.scale.setScalar(BASE);
      S.group.add(cloned);
      S.model = cloned;
      S.stats.modelLoaded++;
      return true;
    }
    return false;
  }

  function applyPhase(sid, phase) {
    const cut = cutEl();
    if (!S.ready || !S.model || S.currentSid !== sid) {
      if (cut) cut.classList.remove('use3d');
      return false;
    }
    if (cut) cut.classList.add('use3d');
    S.phase = phase; S.stats.phases++;
    const G = global.gsap;
    const W = S.cssW || 260, H = S.cssH || 260;
    const worldPerPx = (2 * Math.tan((38 * Math.PI / 180) / 2) * 3.4) / Math.max(120, H);
    const m = S.model;
    if (!G) {
      // minimal fallback (GSAP unavailable): set pose directly
      m.position.set(0, 0, 0); m.scale.setScalar(BASE * 1.1); m.rotation.y = 0.6;
      return true;
    }
    S.stats.gsapTweens++;
    if (S.tl) { S.tl.kill(); S.tl = null; }
    try {
      if (phase === 'rise') {
        m.scale.setScalar(BASE * 0.22); m.position.set(0, -0.85, 0); m.rotation.set(0.15, 0, 0.1);
        S.tl = G.timeline();
        S.tl.to(m.scale, { x: BASE * 1.12, y: BASE * 1.12, z: BASE * 1.12, duration: 0.72, ease: 'back.out(1.9)' }, 0)
          .to(m.position, { y: 0.06, duration: 0.8, ease: 'power3.out' }, 0)
          .to(m.rotation, { y: Math.PI * 2.1, x: 0, z: 0, duration: 0.85, ease: 'power2.out' }, 0)
          .to(S.camera.position, { z: 3.0, duration: 0.8, ease: 'power2.out' }, 0)
          .to(S.camera, { fov: 36, duration: 0.8, ease: 'power2.out', onUpdate: function () { S.camera.updateProjectionMatrix(); } }, 0);
      } else if (phase === 'absorb') {
        const cutEl2 = cut;
        let tx = 0, ty = 0;
        try {
          const cs = getComputedStyle(cutEl2);
          tx = parseFloat(cs.getPropertyValue('--tx')) || -180;
          ty = parseFloat(cs.getPropertyValue('--ty')) || 60;
        } catch (e) {}
        const wx = tx * worldPerPx, wy = -ty * worldPerPx;
        S.tl = G.timeline();
        S.tl.to(m.position, { x: wx, y: wy, duration: 0.68, ease: 'power2.in' }, 0)
          .to(m.scale, { x: BASE * 0.12, y: BASE * 0.12, z: BASE * 0.12, duration: 0.68, ease: 'power2.in' }, 0)
          .to(m.rotation, { y: '+=7.2', x: 0.9, z: 0.7, duration: 0.68, ease: 'power1.in' }, 0)
          .to(S.camera.position, { z: 3.4, duration: 0.5, ease: 'power1.out' }, 0);
      } else if (phase === 'notify') {
        m.position.set(0, 0.06, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(BASE * 0.9);
        S.tl = G.timeline();
        S.tl.to(m.scale, { x: BASE * 1.3, y: BASE * 1.3, z: BASE * 1.3, duration: 0.24, ease: 'back.out(2.4)' }, 0)
          .to(m.scale, { x: BASE * 1.14, y: BASE * 1.14, z: BASE * 1.14, duration: 0.5, ease: 'sine.inOut' }, 0.24)
          .to(m.rotation, { y: Math.PI * 4, duration: 1.1, ease: 'power2.out' }, 0)
          .to(S.camera.position, { z: 2.85, duration: 0.4, ease: 'back.out(1.6)' }, 0)
          .to(S.camera.position, { z: 3.2, duration: 0.8, ease: 'sine.out' }, 0.4);
      }
    } catch (e) { if (S.stats.errors.length < 8) S.stats.errors.push('gsap: ' + String(e && e.message || e)); }
    return true;
  }

  function show(sid, phase) {
    S.stats.show++; S.stats.lastSid = sid;
    if (S.failed || !init()) { const cut = cutEl(); if (cut) cut.classList.remove('use3d'); return false; }
    setColors(sid);
    if (S.currentSid !== sid || !S.model) {
      if (S.currentSid !== sid) { S.currentSid = sid; S.model = null; }
      // if model already cached → build immediately; else request and apply when ready
      if (global.GLBModels && global.GLBModels.has('stone', sid)) {
        buildStoneModel(sid);
      } else {
        if (S.group) { while (S.group.children.length) { S.group.remove(S.group.children[0]); } }
        const wantSid = sid;
        if (global.GLBModels) {
          global.GLBModels.load('stone', sid).then(function () {
            if (S.currentSid !== wantSid || S.failed) return;
            if (buildStoneModel(wantSid)) { applyPhase(wantSid, S.phase || 'rise'); if (!S.active) startLoop(); }
          }, function () { const cut = cutEl(); if (cut) cut.classList.remove('use3d'); S.stats.fallback++; });
        }
        return false;
      }
    }
    onResize();
    if (!applyPhase(sid, phase)) return false;
    if (!S.active) startLoop();
    return true;
  }

  function hide() {
    S.currentSid = ''; S.phase = ''; S.model = null;
    if (S.tl) { try { S.tl.kill(); } catch (e) {} S.tl = null; }
    if (S.spinTl) { try { S.spinTl.kill(); } catch (e) {} S.spinTl = null; }
    S.active = false;
    if (S.raf) { try { cancelAnimationFrame(S.raf); } catch (e) {} S.raf = null; }
    const cut = cutEl(); if (cut) cut.classList.remove('use3d');
  }

  function startLoop() {
    S.active = true; S.lastTs = 0;
    function loop(ts) {
      if (!S.active) { S.raf = null; return; }
      S.raf = requestAnimationFrame(loop);
      if (!S.lastTs) S.lastTs = ts;
      let dt = (ts - S.lastTs) / 1000; S.lastTs = ts;
      if (dt > 0.06) dt = 0.06;
      S.time += dt;
      if (!S.ready || S.failed) return;
      try {
        if (S.model && (!S.tl || !S.tl.isActive())) { S.model.rotation.y += dt * 0.55; S.model.scale.setScalar(BASE * (1 + 0.045 * Math.sin(S.time * 4.8))); }
        // pulsing lights
        const p = 0.75 + 0.25 * Math.sin(S.time * 4.2);
        if (S.key) S.key.intensity = 24 * p;
        if (S.rim) S.rim.intensity = 20 * (1.25 - p * 0.4);
        S.renderer.render(S.scene, S.camera);
      } catch (e) {
        S.failed = true; S.ready = false; S.active = false;
        const cut = cutEl(); if (cut) cut.classList.remove('use3d');
        if (S.stats.errors.length < 8) S.stats.errors.push('render: ' + String(e && e.message || e));
      }
    }
    S.raf = requestAnimationFrame(loop);
  }

  function info() {
    return {
      ready: S.ready, failed: S.failed, active: S.active, currentSid: S.currentSid, phase: S.phase,
      gsap: !!(global.gsap), hasModel: !!S.model, stats: JSON.parse(JSON.stringify(S.stats)),
      canvas: S.canvas ? { w: S.canvas.width, h: S.canvas.height } : null
    };
  }

  global.Stone3D = { init: init, show: show, hide: hide, info: info, available: function () { return S.ready && !S.failed; }, _state: S };
})(window);
