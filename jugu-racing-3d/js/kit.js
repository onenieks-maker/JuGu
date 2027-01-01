/*! ══════════════════════════════════════════════════════════════════════════
   JuGu Kit v1.0 — 하이퍼카 비주얼 업그레이드 키트 (2027-01-01)
   ──────────────────────────────────────────────────────────────────────────
   · 레퍼런스: 이리데센트 블루-퍼플 메탈릭 + 카본 파이버 + 오렌지 에어로 핀스트라이프
     + LED 라이트 바 + 대형 GT 윙 + 시안 네온 림 + 브레이크 디스크/캘리퍼
   · 외부 CDN/텍스처 없음 — 100% 절차적 CanvasTexture (카본 트윌·브레이크 디스크·글로우)
   · 적용 대상: 하이퍼 X(hyper-x) 히어로 차량. GLB 차체의 실제 삼각형을 잘라
     카본 후드/사이드 인테이크/윙 엔드플레이트를 정밀 오버레이하고,
     에어로 파츠(스플리터·스커트·디퓨저·LED·휠 링·캘리퍼)를 절차적으로 부착한다.
   · 비파괴: 물리 스펙·휠 회전·조향 노드·세이브에는 손대지 않는다.
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  if (root.JGRKit && root.JGRKit.__jgrkit) return;

  var VERSION = '1.0.0';
  var CACHE = null;
  var GEO_CACHE = {};

  function cvs(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ── 절차적 카본 파이버 2×2 트윌 (color / bump / rough) ─────────────── */
  function carbonCanvases() {
    var N = 256, C = cvs(N, N), B = cvs(N, N), R = cvs(N, N);
    var gc = C.getContext('2d'), gb = B.getContext('2d'), gr = R.getContext('2d');
    gc.fillStyle = '#101318'; gc.fillRect(0, 0, N, N);
    gb.fillStyle = '#7a7a7a'; gb.fillRect(0, 0, N, N);
    gr.fillStyle = '#8f8f8f'; gr.fillRect(0, 0, N, N);
    var cells = 16, cell = N / cells;
    for (var i = 0; i < cells; i++) {
      for (var j = 0; j < cells; j++) {
        var horiz = ((i + j) % 4) < 2;        /* 2×2 트윌: 가로/세로 번갈아 */
        var x = i * cell, y = j * cell;
        var g1 = horiz ? gc.createLinearGradient(x, y, x + cell, y) : gc.createLinearGradient(x, y, x, y + cell);
        var g2 = horiz ? gb.createLinearGradient(x, y, x + cell, y) : gb.createLinearGradient(x, y, x, y + cell);
        if (horiz) {
          g1.addColorStop(0, '#14171d'); g1.addColorStop(0.42, '#3b434f'); g1.addColorStop(0.58, '#333b46'); g1.addColorStop(1, '#12151a');
          g2.addColorStop(0, '#5a5a5a'); g2.addColorStop(0.45, '#e2e2e2'); g2.addColorStop(0.6, '#cfcfcf'); g2.addColorStop(1, '#555');
        } else {
          g1.addColorStop(0, '#0f1216'); g1.addColorStop(0.42, '#252c35'); g1.addColorStop(0.58, '#20262e'); g1.addColorStop(1, '#0c0f13');
          g2.addColorStop(0, '#3a3a3a'); g2.addColorStop(0.45, '#a9a9a9'); g2.addColorStop(0.6, '#989898'); g2.addColorStop(1, '#383838');
        }
        gc.fillStyle = g1; gc.fillRect(x, y, cell, cell);
        gb.fillStyle = g2; gb.fillRect(x, y, cell, cell);
        /* 파이버 가닥 미세선 */
        gc.strokeStyle = horiz ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.05)'; gc.lineWidth = 1;
        for (var k = 2; k < cell; k += 4) {
          gc.beginPath();
          if (horiz) { gc.moveTo(x, y + k); gc.lineTo(x + cell, y + k); } else { gc.moveTo(x + k, y); gc.lineTo(x + k, y + cell); }
          gc.stroke();
        }
        gc.strokeStyle = 'rgba(0,0,0,0.32)'; gc.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        var rv = 132 + Math.floor(((i * 7 + j * 13) % 9) * 4); gr.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')'; gr.fillRect(x, y, cell, cell);
      }
    }
    return { color: C, bump: B, rough: R };
  }

  /* ── 브레이크 디스크(드릴드 로터) 텍스처 ─────────────────────────────── */
  function discCanvas() {
    var N = 128, c = cvs(N, N), g = c.getContext('2d'), cx = N / 2;
    g.fillStyle = '#20242a'; g.fillRect(0, 0, N, N);
    var rg = g.createRadialGradient(cx, cx, 8, cx, cx, cx);
    rg.addColorStop(0, '#0f1114'); rg.addColorStop(0.32, '#2a2e35'); rg.addColorStop(0.42, '#5a6068'); rg.addColorStop(0.72, '#8b9199'); rg.addColorStop(0.9, '#4b5058'); rg.addColorStop(1, '#191c20');
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cx, cx, 0, 6.3); g.fill();
    /* 동심 브러시 링 */
    for (var r = 14; r < 58; r += 3) { g.strokeStyle = 'rgba(255,255,255,' + (0.04 + (r % 4) * 0.015) + ')'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cx, r, 0, 6.3); g.stroke(); }
    /* 드릴 홀 */
    for (var k = 0; k < 12; k++) {
      var a = k / 12 * Math.PI * 2;
      for (var rr = 30; rr <= 50; rr += 8) {
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(cx + Math.cos(a + rr * 0.02) * rr, cx + Math.sin(a + rr * 0.02) * rr, 1.7, 0, 6.3); g.fill();
      }
    }
    return c;
  }

  /* ── 부드러운 원형 글로우(라이트 블룸·접지 광) ──────────────────────── */
  function glowCanvas() {
    var N = 128, c = cvs(N, N), g = c.getContext('2d');
    var rg = g.createRadialGradient(N / 2, N / 2, 1, N / 2, N / 2, N / 2);
    rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.42)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, N, N);
    return c;
  }

  function tex(THREE, kind) {
    CACHE = CACHE || {};
    if (CACHE[kind]) return CACHE[kind];
    var t = null;
    if (kind === 'carbon.color' || kind === 'carbon.bump' || kind === 'carbon.rough') {
      var cc = CACHE.__cc || (CACHE.__cc = carbonCanvases());
      var cv = kind === 'carbon.color' ? cc.color : kind === 'carbon.bump' ? cc.bump : cc.rough;
      t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (kind === 'carbon.color' && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
    } else if (kind === 'disc') {
      t = new THREE.CanvasTexture(discCanvas());
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    } else if (kind === 'glow') {
      t = new THREE.CanvasTexture(glowCanvas());
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    }
    CACHE[kind] = t;
    return t;
  }

  /* ── 공용 재질(캐시) ─────────────────────────────────────────────────── */
  function mats(THREE) {
    CACHE = CACHE || {};
    if (CACHE.mats) return CACHE.mats;
    var carbon = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: tex(THREE, 'carbon.color'),
      bumpMap: tex(THREE, 'carbon.bump'), bumpScale: 0.012,
      roughnessMap: tex(THREE, 'carbon.rough'), roughness: 0.5, metalness: 0.45,
      clearcoat: 0.85, clearcoatRoughness: 0.16, envMapIntensity: 1.15, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    carbon.name = 'jgr-carbon'; carbon.userData.__jgrhSkip = true;
    var orange = new THREE.MeshStandardMaterial({ color: 0x2a1206, emissive: 0xff6a12, emissiveIntensity: 1.15, roughness: 0.38, metalness: 0.25 });
    orange.name = 'jgr-orange';
    var cyan = new THREE.MeshStandardMaterial({ color: 0x052028, emissive: 0x36f2ff, emissiveIntensity: 1.9, roughness: 0.3, metalness: 0.1 });
    cyan.name = 'jgr-cyan';
    var led = new THREE.MeshBasicMaterial({ color: 0xdff7ff, toneMapped: false });
    led.name = 'jgr-led';
    var ledBlue = new THREE.MeshBasicMaterial({ color: 0x9fe9ff, toneMapped: false });
    ledBlue.name = 'jgr-led-blue';
    var disc = new THREE.MeshStandardMaterial({ map: tex(THREE, 'disc'), color: 0xcfd4da, metalness: 0.85, roughness: 0.34, envMapIntensity: 0.9 });
    disc.name = 'jgr-disc';
    var caliper = new THREE.MeshPhysicalMaterial({ color: 0xff6a12, metalness: 0.45, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.2, emissive: 0x2a0d00, emissiveIntensity: 0.4, envMapIntensity: 1.0 });
    caliper.name = 'jgr-caliper';
    var dark = new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.48, metalness: 0.55, envMapIntensity: 0.85 });
    dark.name = 'jgr-dark';
    CACHE.mats = { carbon: carbon, orange: orange, cyan: cyan, led: led, ledBlue: ledBlue, disc: disc, caliper: caliper, dark: dark };
    return CACHE.mats;
  }

  /* ── GLB 차체 삼각형 영역 추출(정밀 카본 오버레이) ───────────────────── */
  function extractRegion(THREE, geo, pred, normalOffset) {
    var pos = geo.attributes.position, nrm = geo.attributes.normal, idx = geo.index;
    if (!pos) return null;
    geo.computeBoundingBox();
    var bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cy0 = bb.min.y, cz = (bb.min.z + bb.max.z) / 2;
    var hx = (bb.max.x - bb.min.x) / 2 || 1, hy = (bb.max.y - bb.min.y) || 1, hz = (bb.max.z - bb.min.z) / 2 || 1;
    var count = idx ? idx.count : pos.count;
    var P = [], N = [], U = [];
    var cen = new THREE.Vector3(), tn = new THREE.Vector3();
    var off = normalOffset == null ? 0.006 : normalOffset;
    var va = new THREE.Vector3();
    for (var t = 0; t < count; t += 3) {
      var ia = idx ? idx.getX(t) : t, ib = idx ? idx.getX(t + 1) : t + 1, ic = idx ? idx.getX(t + 2) : t + 2;
      var ax = pos.getX(ia), ay = pos.getY(ia), az = pos.getZ(ia);
      var bx = pos.getX(ib), by = pos.getY(ib), bz = pos.getZ(ib);
      var cxx = pos.getX(ic), cyy = pos.getY(ic), czz = pos.getZ(ic);
      cen.set((ax + bx + cxx) / 3, (ay + by + cyy) / 3, (az + bz + czz) / 3);
      var tnx = 0, tny = 0, tnz = 0;
      if (nrm) { tnx = (nrm.getX(ia) + nrm.getX(ib) + nrm.getX(ic)) / 3; tny = (nrm.getY(ia) + nrm.getY(ib) + nrm.getY(ic)) / 3; tnz = (nrm.getZ(ia) + nrm.getZ(ib) + nrm.getZ(ic)) / 3; }
      tn.set(tnx, tny, tnz);
      if (tn.lengthSq() < 1e-9) continue;
      tn.normalize();
      var nx = (cen.x - cx) / hx, ny = (cen.y - cy0) / hy, nz = (cen.z - cz) / hz;
      if (!pred(nx, ny, nz, tn)) continue;
      var ids = [ia, ib, ic];
      for (var k = 0; k < 3; k++) {
        var ii = ids[k];
        var px = pos.getX(ii), py = pos.getY(ii), pz = pos.getZ(ii);
        var pnx = nrm ? nrm.getX(ii) : tn.x, pny = nrm ? nrm.getY(ii) : tn.y, pnz = nrm ? nrm.getZ(ii) : tn.z;
        var ll = Math.sqrt(pnx * pnx + pny * pny + pnz * pnz) || 1;
        P.push(px + pnx / ll * off, py + pny / ll * off, pz + pnz / ll * off);
        N.push(pnx / ll, pny / ll, pnz / ll);
        /* 카본 트윌 UV: 0.8m 타일 기준으로 차체 좌표에서 직접 생성 */
        U.push((px + pz * 0.35) / 0.82, (pz - px * 0.18) / 0.82);
        va.set(0, 0, 0);
      }
    }
    if (!P.length) return null;
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.computeBoundingSphere();
    return g;
  }

  /* ── Shape→Extrude 측판(엔드플레이트 등) ─────────────────────────────── */
  function extrudeZY(THREE, pts, thickness) {
    var sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    var g = new THREE.ExtrudeGeometry(sh, { depth: thickness, bevelEnabled: false, steps: 1, curveSegments: 4 });
    g.rotateY(-Math.PI / 2);          /* shape X → 차량 Z, extrude Z → 차량 X */
    g.translate(thickness / 2, 0, 0);  /* X 중심 정렬 */
    g.computeVertexNormals();
    return g;
  }

  function box(THREE, w, h, d) { return new THREE.BoxGeometry(w, h, d); }
  function addMesh(THREE, parent, geo, mat, x, y, z, rx, ry, rz, owned) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = false;
    parent.add(m);
    if (owned) owned.push(geo);
    return m;
  }

  /* ── 이리데센트 클리어코트(레퍼런스 대표 프리셋) ─────────────────────── */
  function applyIridescent(THREE, mat, baseHex) {
    if (!mat) return;
    mat.color.set(baseHex || '#6a5cff');
    if ('iridescence' in mat) {
      mat.iridescence = 1.0;
      mat.iridescenceIOR = 1.85;
      if (mat.iridescenceThicknessRange) { mat.iridescenceThicknessRange[0] = 140; mat.iridescenceThicknessRange[1] = 520; }
    }
    mat.metalness = 0.82; mat.roughness = 0.25;
    mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.045;
    mat.envMapIntensity = 1.55;
    if ('sheen' in mat) { mat.sheen = 0.5; if (mat.sheenColor) mat.sheenColor.set(0x7fb8ff); mat.sheenRoughness = 0.45; }
    mat.needsUpdate = true;
  }

  /* ── 하이퍼 X 전용 에어로 키트 ───────────────────────────────────────── */
  function addHyperKit(THREE, car, def, style, opts) {
    var d = def.dims || {};
    var M = mats(THREE);
    var mt = car.metrics || { W: d.wid || 2.06, L: d.len || 4.72, H: d.hei || 1.10 };
    var W = mt.W, L = mt.L, H = mt.H;
    var hw = W / 2, hl = L / 2;
    var g = new THREE.Group(); g.name = 'jgr-kit';
    var owned = [];
    /* 1) 프론트 스플리터 + 오렌지 립 */
    addMesh(THREE, g, box(THREE, W * 0.94, 0.035, 0.44), M.carbon, 0, 0.082, hl - 0.14, 0, 0, 0, owned);
    addMesh(THREE, g, box(THREE, W * 0.90, 0.014, 0.022), M.orange, 0, 0.098, hl + 0.083, 0, 0, 0, owned);
    /* 2) 사이드 스커트 + 오렌지 핀스트라이프 */
    for (var s = -1; s <= 1; s += 2) {
      addMesh(THREE, g, box(THREE, 0.10, 0.055, L * 0.52), M.carbon, s * (hw - 0.02), 0.082, -0.04, 0, 0, 0, owned);
      addMesh(THREE, g, box(THREE, 0.022, 0.022, L * 0.50), M.orange, s * (hw + 0.032), 0.088, -0.04, 0, 0, 0, owned);
      /* 사이드 인테이크 카본 핀(2단) */
      addMesh(THREE, g, box(THREE, 0.035, 0.05, 0.48), M.carbon, s * (hw - 0.02), 0.42, -0.62, 0, 0, 0, owned);
      addMesh(THREE, g, box(THREE, 0.035, 0.04, 0.36), M.carbon, s * (hw - 0.03), 0.33, -0.58, 0, 0, 0, owned);
      /* 프론트 카나드(윙렛) */
      addMesh(THREE, g, box(THREE, 0.26, 0.018, 0.10), M.carbon, s * (hw - 0.16), 0.215, hl - 0.40, 0, 0, s * 0.16, owned);
    }
    /* 3) 리어 디퓨저 + 핀 + 오렌지 트림 */
    addMesh(THREE, g, box(THREE, W * 0.66, 0.10, 0.30), M.carbon, 0, 0.16, -hl + 0.10, 0, 0, 0, owned);
    for (var f = -2; f <= 2; f++) {
      addMesh(THREE, g, box(THREE, 0.022, 0.15, 0.36), M.carbon, f * 0.19, 0.135, -hl + 0.02, 0.18, 0, 0, owned);
    }
    addMesh(THREE, g, box(THREE, W * 0.62, 0.016, 0.022), M.orange, 0, 0.22, -hl + 0.235, 0, 0, 0, owned);
    /* 4) GT 윙 엔드플레이트(카본 + 오렌지 엣지) — 기존 윙 양 끝을 감싼다 */
    var epPts = [[-1.86, 0.95], [-2.22, 0.98], [-2.37, 1.08], [-2.36, 1.17], [-2.04, 1.17], [-1.85, 1.10]];
    var epGeo = extrudeZY(THREE, epPts, 0.034);
    for (var e = -1; e <= 1; e += 2) {
      addMesh(THREE, g, epGeo, M.carbon, e * (hw - 0.012), 0, 0, 0, 0, 0, owned);
      addMesh(THREE, g, box(THREE, 0.04, 0.026, 0.46), M.orange, e * (hw - 0.012), 1.166, -2.11, 0, 0, 0, owned);
    }
    /* 5) 프론트 LED 주간주행등 바(사선 슬래시) */
    for (var sd = -1; sd <= 1; sd += 2) {
      addMesh(THREE, g, box(THREE, 0.24, 0.026, 0.04), M.led, sd * 0.58, 0.455, hl - 0.26, 0, -sd * 0.30, -sd * 0.46, owned);
      addMesh(THREE, g, box(THREE, 0.17, 0.022, 0.035), M.ledBlue, sd * 0.80, 0.35, hl - 0.36, 0, -sd * 0.44, -sd * 1.0, owned);
      /* 사이드 미러 캡 카본 */
      addMesh(THREE, g, box(THREE, 0.14, 0.055, 0.10), M.carbon, sd * (hw + 0.05), 0.66, 0.32, 0, 0, 0, owned);
    }
    /* 6) 풀 LED 리어 라이트 바 + 브레이크 글로우 */
    var tailGlowMat = null;
    if (car.tailMat) {
      addMesh(THREE, g, box(THREE, W * 0.62, 0.045, 0.03), car.tailMat, 0, 0.615, -hl + 0.035, 0, 0, 0, owned);
      addMesh(THREE, g, box(THREE, W * 0.72, 0.016, 0.02), car.tailMat, 0, 0.565, -hl + 0.05, 0, 0, 0, owned);
      tailGlowMat = new THREE.MeshBasicMaterial({ map: tex(THREE, 'glow'), color: 0xff2a1a, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      tailGlowMat.__jgrhSkip = true; tailGlowMat.__fx = true;
      var tg = addMesh(THREE, g, new THREE.PlaneGeometry(W * 0.55, 0.32), tailGlowMat, 0, 0.59, -hl + 0.005, 0, Math.PI, 0, owned);
      tg.castShadow = false; tg.renderOrder = 2;
      car.kitTailGlow = tailGlowMat;
    }
    /* 7) (루프 트림 제거 — 차체 곡면과 맞지 않아 제외) */

    /* 8) 휠: 시안 네온 림링 + 브레이크 디스크 + 오렌지 캘리퍼 */
    var wheelKit = [];
    if (car.wheels && car.wheels.length) {
      var wR = car.wheelRadius || 0.386;
      var ringGeo = new THREE.TorusGeometry(wR * 0.76, 0.014, 8, 44);
      ringGeo.rotateY(Math.PI / 2);
      var glowGeo = new THREE.TorusGeometry(wR * 0.76, 0.034, 6, 32);
      glowGeo.rotateY(Math.PI / 2);
      var discGeo = new THREE.CylinderGeometry(wR * 0.60, wR * 0.60, 0.03, 24, 1);
      discGeo.rotateZ(Math.PI / 2);
      var calGeo = box(THREE, 0.045, 0.10, 0.13);
      var cyanGlow = (style === 'iridescent');
      var ringMat = M.cyan;
      var glowMat = new THREE.MeshBasicMaterial({ color: 0x2fe6ff, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      glowMat.__jgrhSkip = true; glowMat.__fx = true;
      for (var wi = 0; wi < car.wheels.length; wi++) {
        var wn = car.wheels[wi];
        var wnode = wn.wheel; if (!wnode) continue;
        var sign = wn.left ? 1 : -1;
        var faceX = sign * ((wn.halfW != null ? wn.halfW : 0.15) + 0.012);
        if (cyanGlow) {
          var ring = new THREE.Mesh(ringGeo, ringMat); ring.position.x = faceX; ring.castShadow = false; wnode.add(ring); wheelKit.push({ mesh: ring, geo: ringGeo, mat: null });
          var gl = new THREE.Mesh(glowGeo, glowMat); gl.position.x = faceX; gl.castShadow = false; wnode.add(gl); wheelKit.push({ mesh: gl, geo: glowGeo, mat: glowMat });
        }
        var disc = new THREE.Mesh(discGeo, M.disc); disc.castShadow = false; disc.position.set(sign * 0.085, 0, 0); wnode.add(disc); wheelKit.push({ mesh: disc, geo: discGeo, mat: null });
        /* 캘리퍼: 휠 부모(스티어 노드/루트)에 부착 → 조향은 따라가고 회전은 하지 않음 */
        var holder = wnode.parent;
        if (holder) {
          var cal = new THREE.Mesh(calGeo, M.caliper); cal.castShadow = false;
          var base = wnode.position;
          cal.position.set(base.x + sign * 0.085, base.y + 0.115, base.z + 0.035);
          holder.add(cal); wheelKit.push({ mesh: cal, geo: calGeo, mat: null, holder: holder });
        }
      }
    }
    car.group.add(g);
    /* 키트 소유 지오메트리(공유 캐시 제외) 목록 */
    var uniqueGeo = owned.filter(function (x, i) { return owned.indexOf(x) === i; });
    car.kit = {
      group: g, geos: uniqueGeo, wheelKit: wheelKit, ownedAll: owned,
      tailGlow: tailGlowMat, sharedGeos: [epGeo]
    };
    /* epGeo는 두 엔드플레이트가 공유 → dispose 시 한 번만 */
    return car.kit;
  }

  /* ── 메인 진입점: 모든 차량 빌더 마지막에 호출 ───────────────────────── */
  function enhanceCar(THREE, car, def, opts) {
    opts = opts || {};
    if (!car || !def) return car;
    var style = opts.style || null;
    var isHyper = def.id === 'hyper-x';
    if (style === 'iridescent') applyIridescent(THREE, car.bodyMat, opts.heroHex || (def.colors && def.colors[0]));
    if (!isHyper) return car;

    /* 카본 오버레이: GLB 차체의 실제 삼각형 영역(후드·사이드·윙 엔드플레이트) */
    if (car.glb && car.meshRoot) {
      var body = null;
      car.meshRoot.traverse(function (o) { if (!body && o.isMesh && o.material === car.bodyMat) body = o; });
      if (body && body.geometry) {
        var carbon = mats(THREE).carbon;
        var hood = extractRegion(THREE, body.geometry, function (nx, ny, nz, tn) {
          return nz > 0.36 && ny > 0.26 && ny < 0.90 && Math.abs(nx) < 0.54 && tn.y > 0.08;
        }, 0.006);
        var extraGeos = [];
        [hood].forEach(function (g) {
          if (!g) return;
          var m = new THREE.Mesh(g, carbon);
          m.castShadow = false; m.receiveShadow = false; m.name = 'jgr-carbon-panel';
          m.__kit = true; g.__ownerMesh = m;
          body.add(m); extraGeos.push(g);
        });
        car.kitCarbonGeos = extraGeos;
      }
    }
    try { addHyperKit(THREE, car, def, style, opts); } catch (eKit) { try { console.warn('[kit] hyper kit 실패', eKit && eKit.message); } catch (e2) { } }
    return car;
  }

  function disposeCarKit(THREE, car) {
    if (!car) return;
    try {
      if (car.kit) {
        var k = car.kit;
        if (k.group && k.group.parent) k.group.parent.remove(k.group);
        var done = [];
        function dg(g) { if (g && done.indexOf(g) < 0) { done.push(g); try { g.dispose(); } catch (e0) { } } }
        for (var i = 0; i < k.ownedAll.length; i++) dg(k.ownedAll[i]);
        for (var j = 0; j < k.sharedGeos.length; j++) dg(k.sharedGeos[j]);
        /* 휠 키트 제거 */
        for (var w = 0; w < k.wheelKit.length; w++) {
          var wk = k.wheelKit[w];
          if (wk.mesh && wk.mesh.parent) wk.mesh.parent.remove(wk.mesh);
          if (wk.mat) { try { wk.mat.dispose(); } catch (e1) { } }
          if (wk.geo && !(car.wheels && car.wheels.length)) dg(wk.geo);
        }
        /* 휠 링/디스크 지오는 키트 생성 시 1회 생성되어 휠들이 공유 → 여기서 해제 */
        if (car.wheels && car.wheels.length) {
          for (var q = 0; q < k.wheelKit.length; q++) dg(k.wheelKit[q].geo);
        }
        if (k.tailGlow) { try { k.tailGlow.dispose(); } catch (e2) { } }
        car.kit = null;
      }
      if (car.kitCarbonGeos) {
        for (var c = 0; c < car.kitCarbonGeos.length; c++) {
          var cg = car.kitCarbonGeos[c];
          try { if (cg.__ownerMesh && cg.__ownerMesh.parent) cg.__ownerMesh.parent.remove(cg.__ownerMesh); } catch (e3) { }
          try { cg.dispose(); } catch (e4) { }
        }
        car.kitCarbonGeos = null;
      }
      if (car.kitTailGlow) { try { car.kitTailGlow.dispose(); } catch (e5) { } car.kitTailGlow = null; }
    } catch (e) { }
  }

  root.JGRKit = {
    __jgrkit: true, version: VERSION,
    enhanceCar: enhanceCar, disposeCarKit: disposeCarKit,
    mats: mats, tex: tex, applyIridescent: applyIridescent,
    carbonMaterial: function (THREE) { return mats(THREE).carbon; }
  };
})(typeof window !== 'undefined' ? window : this);
